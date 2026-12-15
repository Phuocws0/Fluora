import { LearningText as Text } from "../../../components/LearningText";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { randomUUID } from "expo-crypto";
import { ActivityIndicator, AppState, BackHandler, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { font, garden } from "../../profile/garden-ui";
import { ContentState } from "../../../components/ContentState";
import { useAuth } from "../../auth/AuthContext";
import { getLesson } from "../learning.service";
import { completeLesson, submitExerciseAnswer } from "../activity.service";
import { useLearningResource } from "../useLearningResource";
import { ChoiceExercise } from "./components/ChoiceExercise";
import { canCheckAnswer, captionsAllowedFor, estimatedLessonXp, offlineFeedback } from "./lesson-player-state";
import { SentenceTilesExercise } from "./components/SentenceTilesExercise";
import { TranscriptGapExercise } from "./components/TranscriptGapExercise";
import { MatchingExercise } from "./components/MatchingExercise";
import { SpeakingExercise } from "./components/SpeakingExercise";
import { HintLadderModal } from "./components/HintLadderModal";
import { LessonCompletionModal } from "./components/LessonCompletionModal";
import { AnswerHistoryModal } from "./components/AnswerHistoryModal";
import { AudioOnlyPlayer } from "./components/AudioOnlyPlayer";
import { isConnectionError, offlineLesson } from "../../practice/downloads";
import { ApiError } from "../../../services/api";
import { LessonAudioPrompt, promptAudioText } from "./components/LessonAudioPrompt";
import type {
  ExerciseAnswerPayload,
  ExerciseAnswerResult,
  LessonCompletionResult,
} from "../../../types/learning";
import { LocalizedAlert as Alert, LocalizedPressable as Pressable, translateCopy, useAppLanguage } from "../../i18n/i18n";

export function LessonPlayerScreen() {
  const { language } = useAppLanguage();
  const { lessonId = "", offline, exerciseId } = useLocalSearchParams<{ lessonId: string; offline?: string; exerciseId?: string }>();
  const router = useRouter();
  const { isAuthenticated, user, settings } = useAuth();
  const focusMode = settings?.focusMode ?? false;
  const [preferOffline, setPreferOffline] = useState(offline === "1");
  const [offlinePractice, setOfflinePractice] = useState(false);
  const loadLesson = useCallback(async (id: string) => {
    if (exerciseId) { const lesson = await getLesson(id); setOfflinePractice(false); return lesson; }
    if (!preferOffline) try { const lesson = await getLesson(id); setOfflinePractice(false); return lesson; } catch (cause) { if (!isConnectionError(cause)) throw cause; }
    const cached = user ? await offlineLesson(user.id, id) : null;
    if (!cached) throw new Error("This lesson is not available on this device. Connect and download it first.");
    setOfflinePractice(true); return cached;
  }, [preferOffline, user?.id, exerciseId]);
  const { data: lesson, loading, error, refresh } = useLearningResource(lessonId, loadLesson);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showIntroduction, setShowIntroduction] = useState(true);

  // Exercise input state per exercise id
  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, string>>({});
  const [tileAnswers, setTileAnswers] = useState<Record<string, string[]>>({});
  const [gapAnswers, setGapAnswers] = useState<Record<string, string>>({});
  const [matchingAnswers, setMatchingAnswers] = useState<
    Record<string, Array<{ left: string; right: string }>>
  >({});
  const [speakingAnswers, setSpeakingAnswers] = useState<
    Record<string, { transcript: string; score: number }>
  >({});

  // Submission & feedback state
  const [submitting, setSubmitting] = useState(false);
  const actionLock = useRef(false);
  const activeRequestRef = useRef<AbortController | null>(null);
  const requestGenerationRef = useRef(0);
  const completionFinishLock = useRef(false);
  const attemptRef = useRef<{ exerciseId: string; payload: string; id: string } | null>(null);
  const [feedback, setFeedback] = useState<(ExerciseAnswerResult & { offline?: boolean }) | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Modals state
  const [hintModalVisible, setHintModalVisible] = useState(false);
  const [completionModalVisible, setCompletionModalVisible] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [completionResult, setCompletionResult] = useState<LessonCompletionResult | null>(null);
  const [audioOnlyMode, setAudioOnlyMode] = useState(false);

  const handleExit = useCallback(() => {
    Alert.alert(
      "Exit lesson?",
      "Your progress in this session will not be completed until all exercises are answered.",
      [
        { text: "Keep practicing", style: "cancel" },
        { text: "Exit", style: "destructive", onPress: () => {
          requestGenerationRef.current++;
          activeRequestRef.current?.abort();
          activeRequestRef.current = null;
          router.back();
        } },
      ],
    );
  }, [router]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      handleExit();
      return true;
    });
    return () => {
      subscription.remove();
      requestGenerationRef.current++;
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
      actionLock.current = false;
      setSubmitting(false);
    };
  }, [handleExit]));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") activeRequestRef.current?.abort();
    });
    return () => subscription.remove();
  }, []);

  if (loading) {
    return (
      <SafeAreaView edges={["top"]} style={styles.loadingContainer}>
        <ActivityIndicator color="#58cc02" size="large" />
        <Text style={styles.loadingText}>Loading lesson activities…</Text>
      </SafeAreaView>
    );
  }

  if (error || !lesson) {
    return (
      <SafeAreaView edges={["top"]} style={styles.errorContainer}>
        <ContentState
          title="Lesson is unavailable"
          message={error ?? "Could not find this lesson."}
          actionLabel="Try again"
          onAction={() => void refresh()}
        />
      </SafeAreaView>
    );
  }

  const exercises = exerciseId ? lesson.exercises.filter(item => item.id === exerciseId) : lesson.exercises;
  const currentExercise = exercises[currentIndex];

  if (!currentExercise) {
    return (
      <SafeAreaView edges={["top"]} style={styles.errorContainer}>
        <ContentState
          title="No exercises found"
          message={exerciseId ? "This exercise is no longer available in this lesson." : "This lesson does not currently contain any exercises."}
          actionLabel="Return"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const exType = currentExercise.type;
  const exId = currentExercise.id;
  const supportsAudioOnly = ["listening_choice", "transcript_gap", "dictation"].includes(exType);

  // Determine if user has provided an answer to enable "Check Answer"
  let hasProvidedAnswer = false;
  if (exType === "multiple_choice" || exType === "listening_choice") {
    hasProvidedAnswer = Boolean(choiceAnswers[exId]);
  } else if (exType === "sentence_tiles") {
    hasProvidedAnswer = (tileAnswers[exId] ?? []).length > 0;
  } else if (exType === "transcript_gap" || exType === "dictation") {
    hasProvidedAnswer = (gapAnswers[exId] ?? "").trim().length > 0;
  } else if (exType === "matching") {
    hasProvidedAnswer = (matchingAnswers[exId] ?? []).length > 0;
  } else if (exType === "speaking") {
    hasProvidedAnswer = (speakingAnswers[exId]?.score ?? 0) > 0;
  }

  const buildPayload = (): ExerciseAnswerPayload | null => {
    if (exType === "multiple_choice" || exType === "listening_choice") {
      const optionId = choiceAnswers[exId];
      return optionId ? { kind: "choice", optionId } : null;
    }
    if (exType === "sentence_tiles") {
      const tokens = tileAnswers[exId] ?? [];
      return { kind: "sentence_tiles", tokens };
    }
    if (exType === "transcript_gap") {
      return { kind: "transcript_gap", text: gapAnswers[exId] ?? "" };
    }
    if (exType === "dictation") {
      return { kind: "dictation", text: gapAnswers[exId] ?? "" };
    }
    if (exType === "matching") {
      return { kind: "matching", pairs: matchingAnswers[exId] ?? [] };
    }
    if (exType === "speaking") {
      const score = speakingAnswers[exId]?.score ?? 0;
      return score > 0 ? { kind: "speaking", transcript: "", score } : null;
    }
    return null;
  };

  const handleCheckAnswer = async () => {
    if (actionLock.current) return;
    if (!isAuthenticated) {
      Alert.alert(
        "Sign in required",
        "Sign in to submit your answer, track progress, and earn XP.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign in", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }

    const payload = buildPayload();
    if (!payload) return;
    if (offlinePractice) {
      setFeedback(offlineFeedback("Your offline answer hasn't been graded or submitted. Reconnect to submit answers and earn XP."));
      return;
    }
    const serializedPayload = JSON.stringify(payload);
    if (attemptRef.current?.exerciseId !== exId || attemptRef.current.payload !== serializedPayload) {
      attemptRef.current = { exerciseId: exId, payload: serializedPayload, id: randomUUID() };
    }
    const clientMutationId = attemptRef.current.id;
    actionLock.current = true;
    setSubmitting(true);
    setSubmitError(null);
    const request = new AbortController();
    const requestGeneration = ++requestGenerationRef.current;
    activeRequestRef.current = request;
    try {
      const result = await submitExerciseAnswer(exId, payload, clientMutationId, request.signal);
      if (requestGeneration === requestGenerationRef.current) setFeedback(result);
    } catch (cause) {
      if (requestGeneration === requestGenerationRef.current) {
        setSubmitError(isConnectionError(cause)
          ? "Could not confirm submission. Retry to check the saved result."
          : cause instanceof Error ? cause.message : "Could not submit your answer.");
      }
    } finally {
      if (requestGeneration === requestGenerationRef.current) {
        activeRequestRef.current = null;
        actionLock.current = false;
        setSubmitting(false);
      }
    }
  };

  const handleContinue = async () => {
    if (actionLock.current) return;
    setSubmitError(null);
    if (exerciseId) { router.back(); return; }
    if (currentIndex + 1 < exercises.length) {
      setFeedback(null);
      setCurrentIndex(currentIndex + 1);
    } else {
      if (offlinePractice) {
        Alert.alert("Offline practice finished", "No answers, XP or lesson completion were submitted. Reopen the lesson online to record your progress.", [{ text: "Done", onPress: () => router.back() }]);
        return;
      }
      // Trigger lesson completion
      actionLock.current = true;
      setSubmitting(true);
      const request = new AbortController();
      const requestGeneration = ++requestGenerationRef.current;
      activeRequestRef.current = request;
      try {
        const result = await completeLesson(lesson.id, request.signal);
        if (requestGeneration === requestGenerationRef.current) {
          setCompletionResult(result);
          setCompletionModalVisible(true);
        }
      } catch (cause) {
        if (requestGeneration === requestGenerationRef.current) {
          setSubmitError(cause instanceof ApiError && cause.code === "REQUEST_ABORTED"
            ? "Could not confirm completion. Tap Complete Lesson to retry."
            : cause instanceof Error ? cause.message : "Could not save completion. Tap Complete Lesson to retry.");
        }
      } finally {
        if (requestGeneration === requestGenerationRef.current) {
          activeRequestRef.current = null;
          actionLock.current = false;
          setSubmitting(false);
        }
      }
    }
  };

  const handleTryAgain = () => {
    attemptRef.current = null;
    setFeedback(null);
    setSubmitError(null);
  };

  const handleCompletionFinish = () => {
    if (completionFinishLock.current) return;
    completionFinishLock.current = true;
    setCompletionModalVisible(false);
    router.back();
  };

  const progressPercent = Math.round(((currentIndex + 1) / exercises.length) * 100);
  const introUnitLabel = lesson.unit.order
    ? `UNIT ${String(lesson.unit.order).padStart(2, "0")}`
    : lesson.unit.title.toUpperCase();

  if (showIntroduction) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
        <View style={styles.introScreen}>
          <View style={styles.introTop}>
            <Pressable accessibilityRole="button" accessibilityLabel="Exit lesson" onPress={handleExit} style={styles.introBack}>
              <Ionicons name="chevron-back" size={24} color={garden.forest} />
            </Pressable>
            <Text style={styles.introEyebrow}>LEARN EVERY DAY</Text>
          </View>
          <View style={styles.introContent}>
            <Image source={require("../../../assets/fluora-flo-sprout.png")} style={styles.introMascot} resizeMode="contain" accessible={false} />
            <Text style={styles.introTitle} translate={false}>{lesson.title}</Text>
            <Text style={styles.introUnit}>LESSON {String(lesson.order).padStart(2, "0")} · {introUnitLabel}</Text>
            <Text style={styles.introMeta}>{lesson.durationMinutes} minutes · {estimatedLessonXp(exercises.length)} XP</Text>
            {lesson.description ? <Text style={styles.introDescription} translate={false}>{lesson.description}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" onPress={() => setShowIntroduction(false)} style={styles.introStartButton}>
            <Text style={styles.introStartText}>Start lesson</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardContainer}
      >
        {/* Top Header */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Exit lesson"
            onPress={handleExit}
            style={styles.exitButton}
          >
            <Ionicons name="close" size={24} color="#65766c" />
          </Pressable>

          <View style={styles.progressBarWrapper}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>
          <View accessibilityLabel={translateCopy(`Exercise ${currentIndex + 1} of ${exercises.length}`, language)} style={styles.exerciseCounter}>
            <Ionicons name="book-outline" size={15} color={garden.forest} />
            <Text style={styles.exerciseCounterText}>{currentIndex + 1}/{exercises.length}</Text>
          </View>
        </View>

        {audioOnlyMode ? (
          <AudioOnlyPlayer
            promptText={promptAudioText(currentExercise.content, currentExercise.prompt)}
            captionsAllowed={captionsAllowedFor(exType)}
            onExitAudioOnly={() => setAudioOnlyMode(false)}
          />
        ) : (
          <>
            {/* Content Scroll View */}
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
          <Text style={styles.prompt} translate={false}>{currentExercise.prompt}</Text>
          {currentExercise.instruction ? (
            <Text style={styles.instruction}>{currentExercise.instruction}</Text>
          ) : null}
          <View style={styles.exerciseTools}>
            {!focusMode && supportsAudioOnly && <Pressable accessibilityRole="button" accessibilityLabel="Toggle audio-only mode" onPress={() => setAudioOnlyMode((previous) => !previous)} style={styles.utilityButton}>
              <Ionicons name={audioOnlyMode ? "headset" : "headset-outline"} size={17} color={garden.forest} />
            </Pressable>}
            <Pressable accessibilityRole="button" onPress={() => setHintModalVisible(true)} style={styles.utilityButton}>
              <Ionicons name="bulb-outline" size={17} color={garden.forest} />
              <Text style={styles.utilityLabel}>Hint</Text>
            </Pressable>
            <Text style={styles.stepBadge}>{focusMode ? "FOCUS MODE" : `${currentIndex + 1} / ${exercises.length}`}</Text>
          </View>
          {offlinePractice && <View style={[styles.errorBanner, styles.offlineErrorBanner]}><Text style={[styles.errorText, styles.offlineErrorText]}>OFFLINE PRACTICE · Answers aren't graded or submitted. XP isn't earned.</Text><Pressable accessibilityRole="button" style={styles.offlineReconnect} onPress={() => { setFeedback(null); if (preferOffline) setPreferOffline(false); else void refresh(); }}><Text style={styles.hintButtonText}>Reconnect to submit answers and earn XP.</Text></Pressable></View>}

          {/* Exercise Mode Renderers */}
          {["listening_choice", "transcript_gap", "dictation"].includes(exType) && <LessonAudioPrompt key={currentExercise.id} content={currentExercise.content} prompt={currentExercise.prompt} exerciseType={exType} />}
          {(exType === "multiple_choice" || exType === "listening_choice") && (
            <ChoiceExercise
              options={currentExercise.options}
              selectedOptionId={choiceAnswers[exId] ?? null}
              onSelect={(optionId) =>
                setChoiceAnswers((prev) => ({ ...prev, [exId]: optionId }))
              }
              result={feedback && !feedback.offline ? {
                isCorrect: feedback.isCorrect,
                selectedOptionId: choiceAnswers[exId] ?? "",
                correctOptionId: feedback.correctOptionId,
              } : null}
              disabled={Boolean(feedback) || submitting}
            />
          )}

          {exType === "sentence_tiles" && (
            <SentenceTilesExercise
              content={currentExercise.content}
              tokens={tileAnswers[exId] ?? []}
              result={feedback && !feedback.offline ? { isCorrect: feedback.isCorrect } : null}
              onChange={(tokens) => setTileAnswers((prev) => ({ ...prev, [exId]: tokens }))}
              disabled={Boolean(feedback) || submitting}
            />
          )}

          {(exType === "transcript_gap" || exType === "dictation") && (
            <TranscriptGapExercise
              content={currentExercise.content}
              mode={exType}
              text={gapAnswers[exId] ?? ""}
              result={feedback && !feedback.offline ? { isCorrect: feedback.isCorrect } : null}
              onChange={(text) => setGapAnswers((prev) => ({ ...prev, [exId]: text }))}
              disabled={Boolean(feedback) || submitting}
            />
          )}

          {exType === "matching" && (
            <MatchingExercise
              key={exId}
              content={currentExercise.content}
              pairs={matchingAnswers[exId] ?? []}
              result={feedback && !feedback.offline ? { isCorrect: feedback.isCorrect } : null}
              onChange={(pairs) => setMatchingAnswers((prev) => ({ ...prev, [exId]: pairs }))}
              disabled={Boolean(feedback) || submitting}
            />
          )}

          {exType === "speaking" && (
            <SpeakingExercise
              key={exId}
              content={currentExercise.content}
              prompt={currentExercise.prompt}
              transcript={speakingAnswers[exId]?.transcript ?? ""}
              score={speakingAnswers[exId]?.score ?? 0}
              onChange={(data) => setSpeakingAnswers((prev) => ({ ...prev, [exId]: data }))}
              disabled={Boolean(feedback) || submitting}
            />
          )}

          {submitError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color="#a82c20" />
              <Text style={styles.errorText}>{submitError}</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom Feedback / Action Bar */}
        <View style={styles.bottomBar}>
          {feedback ? (
            <View
              style={[
                styles.feedbackSheet,
                feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackIncorrect,
                feedback.offline && { backgroundColor: "#EAF4FF" },
              ]}
            >
              <View style={styles.feedbackHeader}>
                <Ionicons
                  name={feedback.isCorrect ? "checkmark-circle" : "close-circle"}
                  size={24}
                  color={feedback.isCorrect ? "#236c19" : "#c62828"}
                />
                <Text
                  style={[
                    styles.feedbackTitle,
                    feedback.isCorrect
                      ? styles.feedbackTitleCorrect
                      : styles.feedbackTitleIncorrect,
                  ]}
                >
                  {feedback.offline ? "Offline practice" : feedback.isCorrect ? "Good work!" : "Not quite"}
                </Text>
              </View>

              {feedback.offline && <Text style={styles.feedbackExplanation} translate={false}>{feedback.feedback}</Text>}

              {feedback.explanation ? (
                <Text style={styles.feedbackExplanation}>{feedback.explanation}</Text>
              ) : null}

              <View style={styles.feedbackButtons}>
                {!feedback.isCorrect && !feedback.offline ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleTryAgain}
                    disabled={submitting}
                    style={styles.tryAgainButton}
                  >
                    <Text style={styles.tryAgainText}>Try again</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleContinue()}
                  disabled={submitting}
                  style={[
                    styles.continueButton,
                    feedback.isCorrect
                      ? styles.continueButtonCorrect
                      : styles.continueButtonNeutral,
                  ]}
                >
                  <Text style={feedback.isCorrect ? styles.continueButtonText : styles.continueButtonTextNeutral}>
                    {submitting ? "Saving…" : exerciseId ? "Back to reading" : currentIndex + 1 < exercises.length ? "Continue" : "Complete Lesson"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canCheckAnswer({ hasProvidedAnswer, submitting, feedback }) }}
              disabled={!canCheckAnswer({ hasProvidedAnswer, submitting, feedback })}
              onPress={() => void handleCheckAnswer()}
              style={[
                styles.checkButton,
                !canCheckAnswer({ hasProvidedAnswer, submitting, feedback }) && styles.checkButtonDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.checkButtonText}>Check answer</Text>
              )}
            </Pressable>
          )}
        </View>
        </>
        )}

        {isAuthenticated && !offlinePractice && !feedback && <Pressable accessibilityRole="button" style={styles.tryAgainButton}
          onPress={() => router.push({ pathname: "/tutor-help", params: { exerciseId: exId } })}>
          <Text style={styles.tryAgainText}>Ask Flo about this exercise</Text></Pressable>}
        {/* Modals */}
        <HintLadderModal
          visible={hintModalVisible}
          exerciseId={exId}
          onClose={() => setHintModalVisible(false)}
        />

        <LessonCompletionModal
          visible={completionModalVisible}
          lessonTitle={lesson.title}
          completionResult={completionResult}
          onReviewAnswers={() => setHistoryModalVisible(true)}
          onFinish={handleCompletionFinish}
        />

        <AnswerHistoryModal
          onExplain={isAuthenticated && !offlinePractice ? answerId => {
            setHistoryModalVisible(false);
            router.push({ pathname: "/tutor-help", params: { answerId } });
          } : undefined}
          visible={historyModalVisible}
          lessonId={lesson.id}
          exercises={lesson.exercises}
          onClose={() => setHistoryModalVisible(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#ffffff" },
  keyboardContainer: { flex: 1 },
  introScreen: { flex: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16 },
  introTop: { alignItems: "center", flexDirection: "row", gap: 8, height: 32 },
  introBack: { alignItems: "center", justifyContent: "center", width: 28 },
  introEyebrow: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  introContent: { alignItems: "center", flex: 1, gap: 10, paddingTop: 16 },
  introMascot: { height: 162, marginBottom: 2, width: 170 },
  introTitle: { color: garden.ink, fontFamily: font.heavy, fontSize: 32, fontWeight: "800", lineHeight: 40, textAlign: "center" },
  introUnit: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24, textAlign: "center" },
  introMeta: { color: garden.forest, fontFamily: font.body, fontSize: 16, lineHeight: 24, textAlign: "center" },
  introDescription: { color: garden.forest, fontFamily: font.body, fontSize: 16, lineHeight: 24, textAlign: "center" },
  introStartButton: { alignItems: "center", backgroundColor: garden.green, borderRadius: 16, elevation: 2, height: 56, justifyContent: "center" },
  introStartText: { color: garden.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 24 },
  loadingContainer: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  loadingText: { color: garden.muted, fontFamily: font.body, fontSize: 14, marginTop: 12 },
  errorContainer: {
    backgroundColor: "#ffffff",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  exitButton: { padding: 2 },
  progressBarWrapper: {
    backgroundColor: garden.line,
    borderRadius: 8,
    flex: 1,
    height: 10,
    overflow: "hidden",
  },
  progressBarFill: {
    backgroundColor: garden.green,
    borderRadius: 8,
    height: "100%",
  },
  exerciseTools: { alignItems: "center", flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 2 },
  utilityButton: {
    alignItems: "center",
    backgroundColor: garden.mint,
    borderRadius: 14,
    flexDirection: "row",
    gap: 4,
    height: 32,
    justifyContent: "center",
    minWidth: 34,
    paddingHorizontal: 8,
  },
  utilityLabel: { color: garden.forest, fontFamily: font.bold, fontSize: 11, lineHeight: 16 },
  hintButtonText: {
    color: garden.forest,
    fontFamily: font.bold,
    fontSize: 11,
    fontWeight: "700",
  },
  audioButton: {
    alignItems: "center",
    backgroundColor: garden.mint,
    borderRadius: 12,
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  audioButtonActive: {
    backgroundColor: "#236c19",
  },
  stepBadge: { color: garden.muted, fontFamily: font.bold, fontSize: 11, lineHeight: 16, marginLeft: "auto" },
  exerciseCounter: { alignItems: "center", flexDirection: "row", gap: 3 },
  exerciseCounterText: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 20,
  },
  prompt: {
    color: garden.ink,
    fontFamily: font.heavy,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 32,
    marginTop: 8,
  },
  instruction: {
    color: garden.muted,
    fontFamily: font.body,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,
  },
  errorBanner: {
    alignItems: "center",
    backgroundColor: "#FFF0EF",
    borderRadius: 16,
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    padding: 12,
  },
  offlineErrorBanner: { alignItems: "flex-start", flexDirection: "column" },
  offlineErrorText: { alignSelf: "stretch", flex: 0 },
  offlineReconnect: { alignSelf: "stretch", justifyContent: "center", minHeight: 44, paddingVertical: 8 },
  errorText: {
    color: "#A82C20",
    fontFamily: font.bold,
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
  },
  bottomBar: {
    backgroundColor: "#ffffff",
    borderTopColor: garden.line,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  checkButton: {
    alignItems: "center",
    backgroundColor: garden.green,
    borderRadius: 16,
    justifyContent: "center",
    height: 56,
    paddingHorizontal: 20,
  },
  checkButtonDisabled: {
    backgroundColor: garden.line,
  },
  checkButtonText: {
    color: garden.ink,
    fontFamily: font.bold,
    fontSize: 16,
    fontWeight: "700",
  },
  feedbackSheet: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
  },
  feedbackCorrect: {
    backgroundColor: garden.mint,
    borderColor: garden.line,
  },
  feedbackIncorrect: {
    backgroundColor: "#fff0ed",
    borderColor: "#c62828",
  },
  feedbackHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  feedbackTitle: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 17,
    fontWeight: "900",
  },
  feedbackTitleCorrect: {
    color: "#236c19",
  },
  feedbackTitleIncorrect: {
    color: "#c62828",
  },
  feedbackExplanation: {
    fontFamily: "Nunito_400Regular",
    color: "#20352b",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  feedbackButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  tryAgainButton: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 12,
  },
  tryAgainText: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#20352b",
    fontSize: 14,
    fontWeight: "800",
  },
  continueButton: {
    alignItems: "center",
    borderRadius: 14,
    flex: 2,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 16,
  },
  continueButtonCorrect: {
    backgroundColor: garden.green,
  },
  continueButtonNeutral: {
    backgroundColor: "#20352b",
  },
  continueButtonText: {
    color: garden.ink,
    fontFamily: font.bold,
    fontSize: 14,
    fontWeight: "700",
  },
  continueButtonTextNeutral: {
    color: "#ffffff",
    fontFamily: font.bold,
    fontSize: 14,
    fontWeight: "700",
  },
});
