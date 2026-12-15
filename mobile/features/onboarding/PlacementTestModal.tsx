import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../auth/AuthContext";
import { applyFeedback, getPlacementVersionForCheckpoint, restorePlacement, type PlacementCheckpoint } from "./placement-checkpoint";
import {
  checkPlacementAnswer,
  getPlacementQuestions,
  submitPlacementAttempt,
} from "./onboarding.service";
import type {
  PlacementAttemptResult,
  PlacementQuestion,
  SkillScore,
} from "./onboarding.types";
import { LocalizedPressable as Pressable, LocalizedText as Text, translateCopy, useAppLanguage } from "../i18n/i18n";

export type PlacementTestModalProps = {
  checkpoint?: PlacementCheckpoint;
  onCheckpoint: (checkpoint: PlacementCheckpoint) => void;
  onClose: () => void;
  onAcceptLevel: (
    level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
    result: PlacementAttemptResult,
    answers: Array<{ questionId: string; optionId: string }>,
    submissionId: string,
    questionSetVersion: number,
  ) => void;
};

const SKILL_CONFIG: Record<
  string,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    badgeBg: string;
    badgeText: string;
    borderColor: string;
  }
> = {
  vocabulary: {
    label: "Vocabulary",
    icon: "book-outline",
    badgeBg: "#eaf8de",
    badgeText: "#236c19",
    borderColor: "#c4e6b1",
  },
  grammar: {
    label: "Grammar",
    icon: "construct-outline",
    badgeBg: "#e8f1fc",
    badgeText: "#185fb8",
    borderColor: "#b6d4f8",
  },
  reading: {
    label: "Reading",
    icon: "document-text-outline",
    badgeBg: "#fef3e2",
    badgeText: "#a15c00",
    borderColor: "#f8d7a6",
  },
  listening: {
    label: "Listening",
    icon: "headset-outline",
    badgeBg: "#f4ecfb",
    badgeText: "#6929c4",
    borderColor: "#dab8f6",
  },
};

const LEVEL_DESCRIPTIONS: Record<string, { title: string; subtitle: string }> = {
  A1: { title: "Beginner", subtitle: "Basic vocabulary and everyday greetings" },
  A2: { title: "Elementary", subtitle: "Simple expressions and routine communication" },
  B1: { title: "Intermediate", subtitle: "Familiar topics, work, and travel conversations" },
  B2: { title: "Upper Intermediate", subtitle: "Complex discussions and spontaneous expression" },
  C1: { title: "Advanced", subtitle: "Professional and academic fluency" },
  C2: { title: "Mastery", subtitle: "Effortless, native-like command of language" },
};

export function PlacementTestModal({
  checkpoint, onCheckpoint, onClose, onAcceptLevel,
}: PlacementTestModalProps) {
  const { language } = useAppLanguage();
  const { token } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const initial = useRef(checkpoint);
  const request = useRef(0);
  const busy = useRef(false);
  const retryFrom = useRef(checkpoint);

  useEffect(() => {
    void loadQuestions(initial.current);
    return () => { request.current++; };
  }, []);

  async function loadQuestions(saved?: PlacementCheckpoint) {
    const generation = ++request.current;
    retryFrom.current = saved;
    setIsLoading(true);
    setError(null);
    setQuestions([]);
    try {
      const bank = await getPlacementQuestions(getPlacementVersionForCheckpoint(saved));
      if (generation !== request.current) return;
      if (!bank.questions.length) throw new Error();
      onCheckpoint(restorePlacement(bank, saved));
      setQuestions(bank.questions);
    } catch {
      if (generation === request.current) setError("Could not load the questions. Check your connection and try again.");
    } finally {
      if (generation === request.current) setIsLoading(false);
    }
  }

  const currentIndex = questions.findIndex(q => q.id === checkpoint?.questionId);
  const currentQuestion = questions[currentIndex];
  const selectedOptionId = currentQuestion && checkpoint?.choices[currentQuestion.id];
  const result = checkpoint?.phase === "result" ? checkpoint.result : null;
  const feedback = checkpoint?.feedback;
  const isLastQuestion = currentIndex >= 0 && currentIndex === questions.length - 1;
  const progressPercent = questions.length ? ((currentIndex + 1) / questions.length) * 100 : 0;

  function handleSelectOption(optionId: string) {
    if (!checkpoint || busy.current || feedback) return;
    onCheckpoint({ ...checkpoint, choices: { ...checkpoint.choices, [checkpoint.questionId]: optionId } });
    setError(null);
  }

  async function checkAnswer() {
    if (!checkpoint || !selectedOptionId || busy.current) return;
    busy.current = true;
    setIsSubmitting(true);
    setError(null);
    const generation = request.current;
    try {
      const checked = await checkPlacementAnswer(checkpoint.questionId, selectedOptionId);
      if (generation === request.current) onCheckpoint(applyFeedback(checkpoint, checked));
    } catch {
      if (generation === request.current) setError("Could not check your answer. Try again.");
    } finally {
      if (generation === request.current) { busy.current = false; setIsSubmitting(false); }
    }
  }

  function handlePrevious() {
    if (!checkpoint || busy.current) return;
    setError(null);
    onCheckpoint({ ...checkpoint, questionId: questions[currentIndex - 1].id, feedback: null });
  }

  async function continueFeedback() {
    if (!checkpoint || !feedback || busy.current) return;
    setError(null);
    if (!feedback.correct) {
      onCheckpoint({ ...checkpoint, feedback: null });
    } else if (!isLastQuestion) {
      onCheckpoint({ ...checkpoint, feedback: null, questionId: questions[currentIndex + 1].id });
    } else {
      busy.current = true;
      setIsSubmitting(true);
      const generation = request.current;
      try {
        const answers = Object.entries(checkpoint.firstAnswers).map(([questionId, optionId]) => ({ questionId, optionId }));
        const scored = await submitPlacementAttempt(answers, checkpoint.submissionId, token, checkpoint.version);
        if (generation === request.current) onCheckpoint({ ...checkpoint, phase: "result", result: scored, feedback: null });
      } catch {
        if (generation === request.current) setError("Could not score the test. Your answers are saved. Try again.");
      } finally {
        if (generation === request.current) { busy.current = false; setIsSubmitting(false); }
      }
    }
  }

  function handleAccept() {
    if (!result || !checkpoint) return;
    const answers = Object.entries(checkpoint.firstAnswers).map(([questionId, optionId]) => ({ questionId, optionId }));
    onAcceptLevel(result.level, result, answers, checkpoint.submissionId, checkpoint.version);
  }

  function handleClose() {
    if (feedback && !feedback.correct && checkpoint) {
      onCheckpoint({ ...checkpoint, feedback: null });
      return;
    }
    request.current++;
    onClose();
  }

  const currentSkillConfig = currentQuestion
    ? SKILL_CONFIG[currentQuestion.skill] ?? SKILL_CONFIG.vocabulary
    : SKILL_CONFIG.vocabulary;

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.safeArea}>
        {/* Header Bar */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={checkpoint?.version === 2 && checkpoint.phase === "result" ? "Back to personal setup" : "Close placement test"}
            onPress={handleClose}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.iconButtonPressed,
            ]}
          >
            <Ionicons name={checkpoint?.version === 2 && checkpoint.phase === "result" ? "chevron-back" : "close"} size={22} color="#20352b" />
          </Pressable>

          {checkpoint?.version === 2 && checkpoint.phase === "questions" ? (
            <View style={[styles.progressRow, styles.progressBarFlex]}>
              <View style={[styles.progressBarTrack, styles.progressBarFlex]}>
                <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
              </View>
              <View style={styles.hearts} accessibilityLabel={translateCopy(`${questions.length} questions`, language)}>
                <Ionicons name="heart" size={16} color="#e84b4b" />
                <Text style={styles.heartCount}>{questions.length}</Text>
              </View>
            </View>
          ) : (
            <>
              <View style={[styles.headerTitleContainer, checkpoint?.version === 2 && checkpoint.phase === "result" && styles.resultsHeaderTitleContainer]}>
                {checkpoint?.version === 2 && checkpoint.phase === "result"
                  ? <Text style={[styles.headerTitle, styles.resultsHeaderTitle]}>YOUR PERSONAL SETUP</Text>
                  : checkpoint?.version !== 2 && <Text style={styles.headerTitle}>Placement Test</Text>}
                {checkpoint?.version !== 2 && checkpoint?.phase === "questions" && questions.length > 0 && (
                  <Text style={styles.headerSubtitle}>
                    Question {currentIndex + 1} / {questions.length}
                  </Text>
                )}
              </View>

              <View style={styles.headerRightPlaceholder} />
            </>
          )}
        </View>

        {/* Top Progress Bar (during quiz) */}
        {checkpoint?.version !== 2 && checkpoint?.phase === "questions" && questions.length > 0 && !isLoading && (
          <View style={styles.progressRow}>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
            </View>
          </View>
        )}

        {/* Body Content */}
        {isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color="#236c19" />
            <Text style={styles.loadingText}>Loading placement questions...</Text>
          </View>
        ) : error && questions.length === 0 ? (
          <View style={styles.centered}>
            <Ionicons name="alert-circle-outline" size={44} color="#b42318" />
            <Text style={styles.errorTitle}>Could not load test</Text>
            <Text style={styles.errorMessage}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading questions"
              onPress={() => void loadQuestions(retryFrom.current)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : checkpoint?.phase === "intro" ? (
          <ScrollView contentContainerStyle={styles.resultsContainer}>
            <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} resizeMode="contain" style={{ width: 132, height: 132, alignSelf: "center" }} />
            <Text style={styles.resultsTitle}>Find your starting level</Text>
            <Text style={styles.resultsSubtitle}>Answer a few English questions. Your first answer to each question determines your suggested level.</Text>
            <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => onCheckpoint({ ...checkpoint, phase: "questions" })}>
              <Text style={styles.primaryButtonText}>Start placement test</Text>
            </Pressable>
          </ScrollView>
        ) : result ? (
          /* Results View */
          <ScrollView
            contentContainerStyle={styles.resultsContainer}
            showsVerticalScrollIndicator={false}
          >
            <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} resizeMode="contain" style={[{ width: 132, height: 132, alignSelf: "center" }, checkpoint?.version === 2 && styles.resultsMascot]} />

            <Text style={[styles.resultsTitle, checkpoint?.version === 2 && styles.resultsTitleFigma]}>{checkpoint?.version === 2 ? "You’re off to a great start!" : "Placement Complete!"}</Text>
            <Text style={styles.resultsSubtitle}>{checkpoint?.version === 2
              ? `${result.level} is a good starting point. Let’s try some simple conversations.`
              : "Based on your answers, here is your CEFR baseline recommendation."}</Text>

            {/* Suggested Level Card */}
            <View style={[styles.levelCard, checkpoint?.version === 2 && styles.levelCardFigma]}>
              {checkpoint?.version !== 2 && <Text style={styles.levelCardHeader}>Suggested Starting Level</Text>}
              {checkpoint?.version !== 2 && <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>{result.level}</Text>
              </View>}
              <Text style={[styles.levelName, checkpoint?.version === 2 && styles.levelNameFigma]}>
                {checkpoint?.version === 2
                  ? `${result.level} · ${LEVEL_DESCRIPTIONS[result.level]?.title ?? "Beginner"}`
                  : LEVEL_DESCRIPTIONS[result.level]?.title ?? result.level}
              </Text>
              {checkpoint?.version !== 2 && <Text style={styles.levelExplanation}>
                {LEVEL_DESCRIPTIONS[result.level]?.subtitle ??
                  "Recommended baseline for your personalized learning plan."}
              </Text>}
            </View>
            {checkpoint?.version === 2 && <Text style={styles.pathReady}>Your personal learning path is ready</Text>}

            {/* Skill Baseline Breakdown Scorecards */}
            {checkpoint?.version !== 2 && <View style={styles.breakdownSection}>
              <Text style={styles.breakdownHeader}>Skill Breakdown</Text>
              <Text style={styles.breakdownSubheader}>
                Performance across core language proficiencies
              </Text>

              <View style={styles.scorecardsGrid}>
                {result.skillBaseline.map((item: SkillScore) => {
                  const config =
                    SKILL_CONFIG[item.skill] ?? SKILL_CONFIG.vocabulary;
                  return (
                    <View key={item.skill} style={styles.scorecard}>
                      <View style={styles.scorecardTopRow}>
                        <View
                          style={[
                            styles.scorecardIconCircle,
                            { backgroundColor: config.badgeBg },
                          ]}
                        >
                          <Ionicons
                            name={config.icon}
                            size={18}
                            color={config.badgeText}
                          />
                        </View>
                        <Text style={styles.scorecardSkillName}>
                          {config.label}
                        </Text>
                        <Text style={styles.scorecardPercent}>
                          {item.score}%
                        </Text>
                      </View>

                      <View style={styles.scorecardBarTrack}>
                        <View
                          style={[
                            styles.scorecardBarFill,
                            {
                              width: `${item.score}%`,
                              backgroundColor: config.badgeText,
                            },
                          ]}
                        />
                      </View>

                      <Text style={styles.scorecardCount}>
                        {item.correct} of {item.total} correct
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>}

            {/* Action Buttons */}
            <View style={styles.resultsActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Accept suggested level ${result.level}`}
                onPress={handleAccept}
                style={({ pressed }) => [
                  styles.primaryButton,
                  checkpoint?.version === 2 && styles.resultButton,
                  pressed && styles.primaryButtonPressed,
                ]}
              >
                <Text style={[styles.primaryButtonText, checkpoint?.version === 2 && styles.resultButtonLabel]}>
                  {checkpoint?.version === 2 ? "Start my journey" : `Accept Suggested Level (${result.level})`}
                </Text>
              </Pressable>

              {checkpoint?.version !== 2 && <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retake placement test"
                onPress={() => void loadQuestions()}
                style={({ pressed }) => [
                  styles.outlineButton,
                  pressed && styles.outlineButtonPressed,
                ]}
              >
                <Text style={styles.outlineButtonText}>Retake Test</Text>
              </Pressable>}
            </View>
          </ScrollView>
        ) : checkpoint && currentQuestion ? (
          /* Question Runner View */
          <ScrollView
            importantForAccessibility={feedback ? "no-hide-descendants" : "auto"}
            accessibilityElementsHidden={!!feedback}
            contentContainerStyle={styles.questionContainer}
            showsVerticalScrollIndicator={false}
          >
            {/* Skill Badge */}
            {checkpoint.version !== 2 && <View style={styles.skillBadgeRow}>
              <View
                style={[
                  styles.skillBadge,
                  {
                    backgroundColor: currentSkillConfig.badgeBg,
                    borderColor: currentSkillConfig.borderColor,
                  },
                ]}
              >
                <Ionicons
                  name={currentSkillConfig.icon}
                  size={14}
                  color={currentSkillConfig.badgeText}
                />
                <Text
                  style={[
                    styles.skillBadgeText,
                    { color: currentSkillConfig.badgeText },
                  ]}
                >
                  {currentSkillConfig.label}
                </Text>
              </View>
            </View>}

            {checkpoint.version === 2 && <Text accessibilityRole="header" style={styles.questionHeading}>Choose the correct answer</Text>}
            <Text style={[styles.questionInstruction, checkpoint.version === 2 && styles.questionInstructionFigma]}>{checkpoint.version === 2
              ? `Question ${currentIndex + 1} / ${questions.length} · Complete the sentence:`
              : currentQuestion.prompt}</Text>
            {checkpoint.version === 2
              ? <Text style={styles.figmaPrompt} translate={false}>{currentQuestion.prompt.replace(/^Complete the sentence:\s*/i, "")}</Text>
              : <View style={styles.promptCard}><Text style={styles.promptText} translate={false}>{currentQuestion.prompt}</Text></View>}
            {checkpoint.version === 2 && <View style={styles.questionProgressTrack}><View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} /></View>}

            {/* Options */}
            <View style={styles.optionsList}>
              {currentQuestion.options.map((option, index) => {
                const isSelected = selectedOptionId === option.id;
                const optionLetter = String.fromCharCode(65 + index); // A, B, C, D

                return (
                  <Pressable
                    key={option.id}
                    disabled={isSubmitting || !!feedback}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Option ${optionLetter}: ${option.label}`}
                    onPress={() => handleSelectOption(option.id)}
                    style={({ pressed }) => [
                      styles.optionCard,
                      checkpoint.version === 2 && styles.figmaOptionCard,
                      isSelected && styles.optionCardSelected,
                      pressed && styles.optionCardPressed,
                    ]}
                  >
                    {checkpoint.version !== 2 && <View
                      style={[
                        styles.optionLetterBadge,
                        isSelected && styles.optionLetterBadgeSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionLetterText,
                          isSelected && styles.optionLetterTextSelected,
                        ]}
                      >
                        {optionLetter}
                      </Text>
                    </View>}

                    <Text
                      style={[
                        styles.optionLabel,
                        checkpoint.version === 2 && styles.figmaOptionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}
                     translate={false}>
                      {option.label}
                    </Text>

                    {checkpoint.version !== 2 && <Ionicons
                      name={
                        isSelected
                          ? "checkmark-circle"
                          : "ellipse-outline"
                      }
                      size={20}
                      color={isSelected ? "#236c19" : "#a1b1a7"}
                    />}
                  </Pressable>
                );
              })}
            </View>

            {error && (
              <View style={styles.errorInline}>
                <Ionicons name="alert-circle" size={16} color="#b42318" />
                <Text style={styles.errorInlineText}>{error}</Text>
              </View>
            )}

            {/* Bottom Navigation */}
            <View style={styles.quizFooter}>
              {checkpoint.version !== 2 && currentIndex > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Previous question"
                  disabled={isSubmitting}
                  onPress={handlePrevious}
                  style={({ pressed }) => [
                    styles.backNavButton,
                    pressed && styles.outlineButtonPressed,
                  ]}
                >
                  <Ionicons name="arrow-back" size={18} color="#20352b" />
                  <Text style={styles.backNavText}>Back</Text>
                </Pressable>
              ) : checkpoint.version !== 2 ? (
                <View style={styles.footerSpacing} />
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={checkpoint.version === 2 ? "See my results" : "Check answer"}
                disabled={!selectedOptionId || isSubmitting}
                onPress={checkAnswer}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.nextButtonFlex,
                  (!selectedOptionId || isSubmitting) && styles.disabledButton,
                  pressed && styles.primaryButtonPressed,
                ]}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Text style={styles.primaryButtonText}>
                      {checkpoint.version === 2 ? "See my results" : "Check answer"}
                    </Text>
                    <Ionicons
                      name={isLastQuestion ? "checkmark-done" : "arrow-forward"}
                      size={18}
                      color="#ffffff"
                    />
                  </>
                )}
              </Pressable>
            </View>
          </ScrollView>
        ) : null}
        {checkpoint && feedback && !isLoading && questions.length > 0 && (
          <View style={styles.feedbackOverlay} accessibilityViewIsModal>
            <Pressable accessibilityRole="button" accessibilityLabel="Try again" accessible={!feedback.correct}
              disabled={feedback.correct || isSubmitting} onPress={continueFeedback} style={StyleSheet.absoluteFill} />
            <ScrollView style={styles.feedbackPanel} contentContainerStyle={styles.feedbackContent} bounces={false}>
              <Text accessibilityRole="header" style={styles.feedbackTitle}>{feedback.correct ? "That’s correct!" : "Try once more"}</Text>
              <Text translate={!feedback.correct} style={styles.feedbackBody}>{feedback.correct ? feedback.explanation : "That answer is not correct. Choose another answer and check again."}</Text>
              {error && <Text accessibilityRole="alert" style={styles.errorInlineText}>{error}</Text>}
              <Pressable accessibilityRole="button" disabled={isSubmitting} onPress={continueFeedback}
                style={[styles.feedbackButton, !feedback.correct && styles.feedbackRetry]}>
                {isSubmitting ? <ActivityIndicator color="#fff" /> : (
                  <Text style={[styles.feedbackButtonLabel, !feedback.correct && styles.feedbackRetryLabel]}>{feedback.correct ? (isLastQuestion ? "View results" : "Continue") : "Try again"}</Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  feedbackOverlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(32,53,43,0.28)" },
  feedbackPanel: { flexGrow: 0, width: "100%", maxWidth: 342, maxHeight: "90%", backgroundColor: "white", borderRadius: 24 },
  feedbackContent: { padding: 24, gap: 16 },
  feedbackTitle: { fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 32, color: "#20352b" },
  feedbackBody: { fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24, color: "#20352b" },
  feedbackButton: { justifyContent: "center", alignItems: "center", minHeight: 56, borderRadius: 16, padding: 8, backgroundColor: "#58cc02" },
  feedbackButtonLabel: { fontFamily: "Nunito_700Bold", fontSize: 16, lineHeight: 24, color: "#20352b" },
  feedbackRetry: { backgroundColor: "#eaf8de" },
  feedbackRetryLabel: { color: "#236c19" },
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f4f1",
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f8f4",
  },
  iconButtonPressed: {
    backgroundColor: "#e8efe6",
  },
  headerTitleContainer: {
    alignItems: "center",
  },
  resultsHeaderTitleContainer: { flex: 1, alignItems: "flex-start", marginLeft: 12 },
  headerTitle: {
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    fontWeight: "700",
    color: "#20352b",
  },
  headerSubtitle: {
    fontFamily: "Nunito_400Regular",
    fontSize: 12,
    color: "#65766c",
    marginTop: 2,
  },
  headerRightPlaceholder: {
    width: 36,
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: "#eaf1ea",
    width: "100%",
  },
  progressRow: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20 },
  progressBarFlex: { flex: 1, width: undefined },
  hearts: { flexDirection: "row", gap: 4 },
  heartCount: { color: "#e84b4b", fontFamily: "Nunito_700Bold", fontSize: 12 },
  progressBarFill: {
    height: 4,
    backgroundColor: "#236c19",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  loadingText: {
    fontFamily: "Nunito_400Regular",
    marginTop: 14,
    fontSize: 15,
    color: "#65766c",
  },
  errorTitle: {
    fontFamily: "Nunito_700Bold",
    fontSize: 18,
    fontWeight: "700",
    color: "#20352b",
    marginTop: 12,
  },
  errorMessage: {
    fontFamily: "Nunito_400Regular",
    fontSize: 14,
    color: "#65766c",
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: "#236c19",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 15,
  },
  questionContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  questionInstruction: { marginTop: 24, color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 14, lineHeight: 21, textAlign: "center" },
  questionInstructionFigma: { marginTop: 18, textAlign: "left", fontFamily: "Nunito_400Regular" },
  questionHeading: { marginTop: 0, color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 31, textAlign: "left" },
  figmaPrompt: { marginTop: 2, marginBottom: 16, color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 15, lineHeight: 23, textAlign: "left" },
  questionProgressTrack: { height: 10, borderRadius: 5, backgroundColor: "#dfe8da", overflow: "hidden", marginBottom: 16 },
  pathReady: { marginTop: 20, color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 15, lineHeight: 22, textAlign: "center" },
  figmaOptionCard: { minHeight: 56, borderRadius: 16, justifyContent: "center", paddingVertical: 12 },
  figmaOptionLabel: { flex: 0, textAlign: "center" },
  skillBadgeRow: {
    flexDirection: "row",
    marginBottom: 16,
  },
  skillBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  skillBadgeText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    fontWeight: "700",
  },
  promptCard: {
    backgroundColor: "#f7f9f6",
    borderColor: "#e3ece0",
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  promptText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "600",
    color: "#20352b",
  },
  optionsList: {
    gap: 12,
    marginBottom: 20,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#dce6db",
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 14,
  },
  optionCardSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  optionCardPressed: {
    opacity: 0.85,
  },
  optionLetterBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#edf2ee",
    alignItems: "center",
    justifyContent: "center",
  },
  optionLetterBadgeSelected: {
    backgroundColor: "#236c19",
  },
  optionLetterText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 13,
    fontWeight: "700",
    color: "#526759",
  },
  optionLetterTextSelected: {
    color: "#ffffff",
  },
  optionLabel: {
    fontFamily: "Nunito_700Bold",
    flex: 1,
    fontSize: 15,
    color: "#20352b",
    fontWeight: "500",
  },
  optionLabelSelected: {
    color: "#184b11",
    fontWeight: "700",
  },
  errorInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef3f2",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  errorInlineText: {
    fontFamily: "Nunito_400Regular",
    color: "#b42318",
    fontSize: 13,
    flex: 1,
  },
  quizFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: "auto",
  },
  backNavButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 52,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: "#f5f8f4",
    borderWidth: 1,
    borderColor: "#d8dfda",
  },
  backNavText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontWeight: "600",
    fontSize: 15,
  },
  footerSpacing: {
    width: 0,
  },
  nextButtonFlex: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButton: {
    backgroundColor: "#236c19",
    borderRadius: 14,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  primaryButtonPressed: {
    backgroundColor: "#1c5714",
  },
  primaryButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  outlineButton: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderWidth: 1.5,
    borderRadius: 14,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  outlineButtonPressed: {
    backgroundColor: "#f5f8f4",
  },
  outlineButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 15,
    fontWeight: "600",
  },
  disabledButton: {
    opacity: 0.5,
  },
  resultsContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 48,
    alignItems: "center",
  },
  trophyCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#eaf8de",
    borderWidth: 2,
    borderColor: "#c2e6b0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  resultsTitle: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 24,
    fontWeight: "800",
    color: "#20352b",
    textAlign: "center",
  },
  resultsTitleFigma: { marginTop: 28 },
  resultsMascot: { marginTop: 0 },
  resultsSubtitle: {
    fontFamily: "Nunito_400Regular",
    fontSize: 14,
    color: "#65766c",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
    paddingHorizontal: 16,
    lineHeight: 20,
  },
  levelCard: {
    width: "100%",
    backgroundColor: "#f5f8f4",
    borderColor: "#d8dfda",
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
    marginBottom: 24,
  },
  levelCardFigma: { backgroundColor: "transparent", borderWidth: 0, padding: 0, marginBottom: 10 },
  levelCardHeader: {
    fontFamily: "Nunito_700Bold",
    fontSize: 13,
    fontWeight: "600",
    color: "#65766c",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  levelBadge: {
    backgroundColor: "#236c19",
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 8,
    marginVertical: 12,
  },
  levelBadgeText: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#ffffff",
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 1,
  },
  levelName: {
    fontFamily: "Nunito_700Bold",
    fontSize: 18,
    fontWeight: "700",
    color: "#20352b",
    marginBottom: 4,
  },
  levelNameFigma: { color: "#236c19", fontSize: 15, marginTop: 4, marginBottom: 0 },
  levelExplanation: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#65766c",
    textAlign: "center",
    lineHeight: 18,
  },
  breakdownSection: {
    width: "100%",
    marginBottom: 28,
  },
  breakdownHeader: {
    fontFamily: "Nunito_700Bold",
    fontSize: 17,
    fontWeight: "700",
    color: "#20352b",
    marginBottom: 4,
  },
  breakdownSubheader: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#65766c",
    marginBottom: 16,
  },
  scorecardsGrid: {
    gap: 12,
  },
  scorecard: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderWidth: 1.2,
    borderRadius: 14,
    padding: 14,
  },
  scorecardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  scorecardIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  scorecardSkillName: {
    fontFamily: "Nunito_700Bold",
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#20352b",
  },
  scorecardPercent: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 14,
    fontWeight: "800",
    color: "#20352b",
  },
  scorecardBarTrack: {
    height: 6,
    backgroundColor: "#eff3ee",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 8,
  },
  scorecardBarFill: {
    height: 6,
    borderRadius: 3,
  },
  scorecardCount: {
    fontFamily: "Nunito_400Regular",
    fontSize: 12,
    color: "#65766c",
  },
  resultButton: { backgroundColor: "#58cc02", borderRadius: 16, minHeight: 56 },
  resultButtonLabel: { color: "#20352b" },
  resultsActions: {
    width: "100%",
    gap: 12,
    marginTop: "auto",
  },
  resultsHeaderTitle: { fontSize: 12, lineHeight: 18, color: "#65766c" },
});
