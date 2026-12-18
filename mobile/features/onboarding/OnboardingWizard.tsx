import { COMPANIONS } from "../profile/companions";
import { ONBOARDING_LEVELS as STARTING_LEVELS } from "./onboarding-levels";
import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../auth/AuthContext";
import { translateCopy, useAppLanguage } from "../i18n/i18n";
import { getDeviceTimeZone } from "./onboarding.service";
import { loadOnboardingDraft, saveOnboardingDraft, type OnboardingStep as StepNumber } from "./onboarding.storage";
import type {
  OnboardingDraft,
  PlacementAttemptResult,
} from "./onboarding.types";
import { PlacementTestModal } from "./PlacementTestModal";
import { MotivationIllustration } from "./MotivationIllustration";
import { OriginalSvg } from "../../components/OriginalSvg";
import { GardenNavigation } from "../shared/garden-navigation";
import { LocalizedPressable as Pressable, LocalizedSwitch as Switch, LocalizedText as Text, LocalizedTextInput as TextInput } from "../i18n/i18n";

const TOTAL_STEPS = 8;

const COURSE_LANGUAGES = [
  { id: "en", label: "English" },
  { id: "ja", label: "Japanese" },
  { id: "ko", label: "Korean" },
  { id: "fr", label: "French" },
];

const MOTIVATIONS = [
  {
    id: "people" as const,
    label: "People",
    desc: "Everyday conversations",
  },
  {
    id: "career" as const,
    label: "Career",
    desc: "Study and work",
  },
  {
    id: "explore" as const,
    label: "Explore",
    desc: "Travel and discovery",
  },
  {
    id: "curiosity" as const,
    label: "Curiosity",
    desc: "A love of languages",
  },
];


const DAILY_GOALS = [
  { minutes: 5, label: "5 min" },
  { minutes: 10, label: "10 min" },
  { minutes: 15, label: "15 min" },
  { minutes: 20, label: "20 min" },
];

const STUDY_TIME_OPTIONS = [
  { label: "Morning", time: "08:00" },
  { label: "Lunch", time: "12:30" },
  { label: "Evening", time: "20:00" },
];

const REMINDER_TIME_PRESETS = ["07:30", "08:30", "12:30", "18:00", "20:00", "21:30"];

const DAYS_OF_WEEK = [
  { day: 0, label: "Sun" },
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
];

const PROMISE_PRESETS = [
  "I promise to spend a few minutes each day cultivating my skills.",
  "I commit to practicing consistently and embracing mistakes as learning moments.",
  "I will nurture my language garden one day at a time with patience.",
  "I pledge to make language learning an inspiring daily habit.",
];

const DEFAULT_DRAFT: OnboardingDraft = {
  appLanguage: "en",
  courseLanguage: "en",
  motivation: "people",
  startingLevel: "A1",
  placementAttempt: null,
  placementAnswers: null,
  dailyGoalMinutes: 10,
  dailyTimeBudgetMinutes: 10,
  reminderEnabled: true,
  reminderTime: "20:00",
  reminderDays: [0, 1, 2, 3, 4, 5, 6],
  timezone: getDeviceTimeZone(),
  learningPromise: "I promise to spend a few minutes each day cultivating my skills.",
  floCompanion: "flo-sprout",
};

export function OnboardingWizard() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <ActivityIndicator />;
  const owner = user?.id ?? null;
  return <WizardForLearner key={owner ?? "guest"} owner={owner} />;
}

function WizardForLearner({ owner }: { owner: string | null }) {
  const insets = useSafeAreaInsets();
  const headerTopPadding = Math.max(0, 28 - Math.max(0, insets.top - 24));
  const router = useRouter();
  const params = useLocalSearchParams<{ start?: string | string[] }>();
  const startParam = Array.isArray(params.start) ? params.start[0] : params.start;
  const { isAuthenticated, completeOnboarding } = useAuth();
  const { language, ready: languageReady, setLanguage } = useAppLanguage();

  const [step, setStep] = useState<StepNumber>(1);
  const [draft, setDraft] = useState<OnboardingDraft>(DEFAULT_DRAFT);
  const [isPlacementModalOpen, setIsPlacementModalOpen] = useState(false);
  const [unavailableLanguage, setUnavailableLanguage] = useState<string | null>(null);
  const [customTimeInput, setCustomTimeInput] = useState("20:00");
  const [reminderSettingsOpen, setReminderSettingsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const languageRef = useRef(language);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const [loaded, setLoaded] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const [readFailed, setReadFailed] = useState(false);
  const dirty = useRef(false);
  const placementStartApplied = useRef(false);
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!languageReady) return;
    let active = true;
    setReadFailed(false);
    loadOnboardingDraft(owner).then((saved) => {
      if (!active) return;
      const restored = saved?.draft ?? { ...DEFAULT_DRAFT, appLanguage: languageRef.current };
      setDraft(restored);
      const shouldStartPlacement = startParam === "placement" && !placementStartApplied.current;
      setStep(shouldStartPlacement ? 3 : saved?.step ?? 1);
      if (shouldStartPlacement) {
        placementStartApplied.current = true;
        dirty.current = true;
        setIsPlacementModalOpen(true);
      }
      setCustomTimeInput(restored.reminderTime ?? "20:00");
      if (saved && restored.appLanguage !== languageRef.current) setLanguage(restored.appLanguage);
      setLoaded(true);
    }).catch(() => {
      if (active) setReadFailed(true);
    });
    return () => { active = false; };
  }, [owner, languageReady, readAttempt, setLanguage, startParam]);

  useEffect(() => {
    if (!loaded || !dirty.current) return;
    let active = true;
    void saveOnboardingDraft(owner, { step, draft }).catch(() => {
      if (active) setError("Could not save your setup on this device. Please try again.");
    });
    return () => { active = false; };
  }, [loaded, owner, step, draft]);

  useEffect(() => {
    scrollView.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  function updateDraft(updater: (prev: OnboardingDraft) => OnboardingDraft) {
    dirty.current = true;
    setDraft(updater);
  }

  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (isSubmitting) return true;
      if (!loaded || step === 1 || isPlacementModalOpen || draft.placementCheckpoint?.open || unavailableLanguage) return false;
      dirty.current = true;
      setError(null);
      setStep((prev) => (prev - 1) as StepNumber);
      return true;
    });
    return () => listener.remove();
  }, [step, loaded, isSubmitting, isPlacementModalOpen, draft.placementCheckpoint?.open, unavailableLanguage]));

  function handleBack() {
    dirty.current = true;
    setError(null);
    if (step > 1) {
      setStep((prev) => (prev - 1) as StepNumber);
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(auth)/welcome");
      }
    }
  }

  function handleNext() {
    setError(null);
    if (step === 6) {
      // Validate time format before proceeding
      const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
      const effectiveTime = customTimeInput;
      if (draft.reminderEnabled && !timeRegex.test(effectiveTime)) {
        setError("Please enter a valid reminder time in HH:MM format (e.g. 20:00).");
        return;
      }
    }

    if (step < TOTAL_STEPS) {
      dirty.current = true;
      Keyboard.dismiss();
      setStep((prev) => (prev + 1) as StepNumber);
    }
  }

  function handlePlacementAccepted(
    level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
    attemptResult: PlacementAttemptResult,
    answers: Array<{ questionId: string; optionId: string }>,
    submissionId: string,
    questionSetVersion: number,
  ) {
    updateDraft((prev) => ({
      ...prev,
      startingLevel: level,
      placementAttempt: attemptResult,
      placementAnswers: answers.length > 0 ? answers : null,
      placementSubmissionId: submissionId,
      placementQuestionSetVersion: questionSetVersion,
      placementCheckpoint: prev.placementCheckpoint && { ...prev.placementCheckpoint, open: false },
    }));
    setIsPlacementModalOpen(false);
    dirty.current = true;
    setStep(4);
  }

  async function handleCompleteAuthenticated() {
    setIsSubmitting(true);
    setError(null);
    try {
      await completeOnboarding(draft);
      router.replace("/(tabs)/learn");
    } catch {
      setError("Could not complete onboarding. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function finishGuest(destination: "home" | "register") {
    setIsSubmitting(true);
    setError(null);
    try {
      await saveOnboardingDraft(owner, { step, draft, destination });
      if (destination === "home") router.replace("/(tabs)/learn");
      else router.push({ pathname: "/(auth)/register", params: { onboarding: "1" } });
    } catch {
      setError("Could not save your setup on this device. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const promiseText = PROMISE_PRESETS.includes(draft.learningPromise) ? translateCopy(draft.learningPromise, language) : draft.learningPromise;

  if (!loaded) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {readFailed ? (
          <Pressable accessibilityRole="button" onPress={() => setReadAttempt((attempt) => attempt + 1)}>
            <Text>Could not read your saved setup. Tap to retry.</Text>
          </Pressable>
        ) : <ActivityIndicator />}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      {/* Top Header */}
      <View style={[styles.header, { height: 32 + headerTopPadding, paddingTop: headerTopPadding }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          disabled={isSubmitting}
          onPress={handleBack}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
        >
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={[styles.headerEyebrow, step === 5 && styles.budgetEyebrow]}>{step === 5 ? "DIAGNOSTIC" : "YOUR PERSONAL SETUP"}</Text>
      </View>

      {/* Main Step Container */}
      <ScrollView
        ref={scrollView}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, (step === 2 || step === 3 || step === 4) && styles.motivationScrollContent, step === 5 && styles.budgetScrollContent]}
        showsVerticalScrollIndicator={false}
      >
        {/* STEP 1: LANGUAGES */}
        {step === 1 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>What would you like to{ "\n" }learn?</Text>
            <Text style={styles.stepSubtitle}>
              Choose your first course. You can change it anytime.
            </Text>
            <View style={styles.courseOptions}>
              {COURSE_LANGUAGES.map((item) => {
                const isSelected = draft.courseLanguage === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Learn ${item.label}`}
                    onPress={() => {
                      if (item.id !== "en") {
                        setUnavailableLanguage(item.label);
                        return;
                      }
                      updateDraft((prev) => ({ ...prev, courseLanguage: item.id }));
                    }}
                    style={({ pressed }) => [
                      styles.courseOption,
                      isSelected && styles.courseOptionSelected,
                      pressed && styles.selectionCardPressed,
                    ]}
                  >
                    <Text style={[styles.courseOptionText, isSelected && styles.courseOptionTextSelected]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.appLanguageNote}>App language</Text>
            <View style={styles.appLanguageChoices}>
              {([
                { value: "en", label: "English" },
                { value: "vi", label: "Tiếng Việt" },
              ] as const).map((option) => {
                const selected = draft.appLanguage === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.value === "en" ? "English interface" : "Vietnamese interface"}
                    onPress={() => {
                      updateDraft((previous) => ({ ...previous, appLanguage: option.value }));
                      setLanguage(option.value);
                    }}
                    style={[styles.appLanguageOption, selected && styles.appLanguageOptionSelected]}
                  >
                    <Text style={[styles.appLanguageOptionText, selected && styles.appLanguageOptionTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* STEP 2: MOTIVATION */}
        {step === 2 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.stepTitle, styles.motivationStepTitle]}>What brings you here?</Text>
            <Text style={[styles.stepSubtitle, styles.motivationStepSubtitle]}>
              We'll shape your learning around what matters to you.
            </Text>

            <View style={styles.motivationGrid}>
              {MOTIVATIONS.map((item) => {
                const isSelected = draft.motivation === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={item.label}
                    onPress={() =>
                      updateDraft((prev) => ({
                        ...prev,
                        motivation: item.id,
                      }))
                    }
                    style={({ pressed }) => [
                      styles.motivationCard,
                      { backgroundColor: isSelected ? "#eaf8de" : "#f7faf6" },
                      pressed && styles.selectionCardPressed,
                    ]}
                  >
                    <MotivationIllustration kind={item.id} />
                    <Text style={styles.motivationTitle}>{item.label}</Text>
                    <Text style={styles.motivationDescription}>{item.desc}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.motivationHint}>
              Choose what you want to do with {COURSE_LANGUAGES.find((language) => language.id === draft.courseLanguage)?.label ?? "English"}.
            </Text>
          </View>
        )}

        {/* STEP 3: STARTING LEVEL & PLACEMENT TEST */}
        {step === 3 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.stepTitle, styles.motivationStepTitle]}>What's your starting point?</Text>
            <Text style={[styles.stepSubtitle, styles.motivationStepSubtitle]}>
              No experience needed. We'll take it one step at a time.
            </Text>

            <View style={styles.levelTask}>
              <Text style={styles.levelRampLabel}>YOUR FIRST CEFR STEP</Text>
              <ScrollView horizontal style={styles.levelRampScroll} contentContainerStyle={styles.levelRamp} showsHorizontalScrollIndicator={false}>
                {STARTING_LEVELS.map((level, index) => {
                  const isSelected = draft.startingLevel === level.id;
                return (
                  <Pressable
                    key={level.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Level ${level.label}, ${level.desc}`}
                    onPress={() =>
                      updateDraft((prev) => ({
                        ...prev,
                        startingLevel: level.id,
                      }))
                    }
                    style={({ pressed }) => [
                      styles.levelStep,
                      { height: 110 + 48 * Math.min(index, 3) },
                      isSelected && styles.levelStepSelected,
                      pressed && styles.selectionCardPressed,
                    ]}
                  >
                    <Text style={styles.levelStepTitle}>{level.label}</Text>
                    <Text style={styles.levelStepCopy}>{level.caption}</Text>
                  </Pressable>
                );
                })}
              </ScrollView>
              <View style={styles.levelReassurance}>
                <Text style={styles.levelReassuranceTitle}>No test pressure</Text>
                <Text style={styles.levelReassuranceCopy}>Choose the highest step you feel comfortable with.</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={() => setIsPlacementModalOpen(true)} style={styles.placementTestLink}>
              <Text style={styles.placementTestLinkText}>{draft.placementAttempt ? "Review placement test" : "Take a 5-minute placement test"}</Text>
            </Pressable>
          </View>
        )}

        {/* STEP 4: DAILY GOAL */}
        {step === 4 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.stepTitle, styles.motivationStepTitle]}>A little, every day</Text>
            <Text style={[styles.stepSubtitle, styles.motivationStepSubtitle]}>Choose a daily goal that fits your schedule.</Text>

            <View style={styles.minuteRing} accessibilityLabel={translateCopy(`${draft.dailyGoalMinutes} minutes per day`, language)}>
              <View style={StyleSheet.absoluteFill} accessible={false}><OriginalSvg source={require("../../assets/onboarding/goal-ring-outer.svg")} /></View>
              <View style={styles.minuteRingInset} accessible={false}><OriginalSvg source={require("../../assets/onboarding/goal-ring-inner.svg")} /></View>
              <View style={styles.minuteRingInner}>
                <Text style={styles.minuteRingValue}>{draft.dailyGoalMinutes}</Text>
                <Text style={styles.minuteRingCaption}>minutes / day</Text>
              </View>
            </View>

            <Text style={styles.minuteMotto}>A steady little habit</Text>
            <View style={styles.minutesOptionsRow}>
              {DAILY_GOALS.map((goal) => {
                const selected = draft.dailyGoalMinutes === goal.minutes;
                return (
                  <Pressable
                    key={goal.minutes}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${goal.minutes} minutes per day`}
                    onPress={() => updateDraft((prev) => ({ ...prev, dailyGoalMinutes: goal.minutes }))}
                    style={[styles.minuteOption, selected && styles.minuteOptionSelected]}
                  >
                    <Text style={[styles.minuteOptionText, selected && styles.minuteOptionTextSelected]}>{goal.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.weekPreviewTitle}>YOUR WEEK AT THIS PACE</Text>
            <View style={styles.weekPreview}>
              {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
                <View key={`${day}-${index}`} style={styles.weekPreviewDay}>
                  <View style={styles.weekPreviewTrack}>
                    <View style={[styles.weekPreviewBar, { height: 50 - (index % 3) * 8 }]} />
                  </View>
                  <Text style={styles.weekPreviewLabel}>{day}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* STEP 5: DAILY TIME BUDGET */}
        {step === 5 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.stepTitle, styles.budgetTitle]}>Daily time budget</Text>
            <Text style={[styles.stepSubtitle, styles.budgetSubtitle]}>Choose a rhythm you can keep.</Text>
            <Text style={styles.dailyRhythmEyebrow}>FIND A DAILY RHYTHM</Text>

            <View style={styles.budgetRing} accessibilityLabel={translateCopy(`${draft.dailyTimeBudgetMinutes} minutes daily time budget`, language)}>
              <View style={StyleSheet.absoluteFill} accessible={false}><OriginalSvg source={require("../../assets/onboarding/budget-wheel-outer.svg")} /></View>
              <View style={styles.budgetWheelInset} accessible={false}><OriginalSvg source={require("../../assets/onboarding/budget-wheel-inner.svg")} /></View>
              <View style={styles.budgetRingInner}>
                <Text style={styles.budgetRingValue}>{draft.dailyTimeBudgetMinutes}</Text>
                <Text style={styles.budgetRingCaption}>minutes / day</Text>
              </View>
            </View>

            <View style={styles.timeOfDayChoices}>
              {STUDY_TIME_OPTIONS.map((option) => {
                const selected = draft.reminderTime === option.time;
                return (
                  <Pressable
                    key={option.label}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${option.label}, ${option.time}`}
                    onPress={() => {
                      setCustomTimeInput(option.time);
                      updateDraft((prev) => ({ ...prev, reminderTime: option.time }));
                    }}
                    style={({ pressed }) => [styles.timeOfDayCard, selected && styles.timeOfDaySelected, pressed && styles.selectionCardPressed]}
                  >
                    <View style={styles.cardTextContainer}>
                      <Text style={styles.timeOfDayTitle}>{option.label}</Text>
                      <Text style={styles.timeOfDayCopy}>{selected ? "Selected for you" : "Tap to choose"}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* STEP 6: STUDY REMINDER */}
        {step === 6 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.stepTitle, { marginBottom: 16 }]}>{language === "vi" ? `Hẹn bạn lúc ${draft.reminderTime ?? "20:00"}` : `See you at ${draft.reminderTime ?? "20:00"}`}</Text>
            <Text style={styles.stepSubtitle}>A friendly reminder can help a habit take root.</Text>

            <Pressable accessibilityRole="button" accessibilityLabel="Change reminder settings" accessibilityState={{ expanded: reminderSettingsOpen }} onPress={() => setReminderSettingsOpen(value => !value)} style={styles.reminderTimePreview}>
              <Text translate={false} style={styles.reminderTimeValue}>{(draft.reminderTime ?? "20:00").replace(":", " : ")}</Text>
              <Text style={styles.reminderTimeCaption}>{!draft.reminderEnabled ? "Reminders off" : draft.reminderDays.length === 7 ? "Every day" : language === "vi" ? `${draft.reminderDays.length} ngày/tuần` : `${draft.reminderDays.length} days/week`}</Text>
            </Pressable>
            <View style={styles.reminderWeekPreview}>
              {[1, 2, 3, 4, 5, 6, 0].map((day, index) => (
                <Pressable key={day} accessibilityRole="checkbox" accessibilityLabel={`Practice on ${DAYS_OF_WEEK.find(item => item.day === day)!.label}`} accessibilityState={{ checked: draft.reminderDays.includes(day) }} hitSlop={10} onPress={() => updateDraft(prev => ({ ...prev, reminderDays: prev.reminderDays.includes(day) ? prev.reminderDays.filter(value => value !== day) : [...prev.reminderDays, day].sort() }))}>
                  <Text translate={false} style={[styles.reminderWeekLetter, !draft.reminderDays.includes(day) && styles.reminderDayOff]}>{language === "vi" ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"][index] : ["M", "T", "W", "T", "F", "S", "S"][index]}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.reminderSettingsHint}>You can change this in Settings.</Text>

            {reminderSettingsOpen && <View style={styles.reminderSettingsPanel}>
            {/* Toggle Card */}
            <View style={styles.reminderToggleCard}>
              <View style={styles.reminderToggleInfo}>
                <Ionicons
                  name={
                    draft.reminderEnabled
                      ? "notifications"
                      : "notifications-off-outline"
                  }
                  size={24}
                  color={draft.reminderEnabled ? "#236c19" : "#65766c"}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.reminderToggleTitle}>Daily Reminders</Text>
                  <Text style={styles.reminderToggleDesc}>
                    Receive a friendly nudge when it is time to practice
                  </Text>
                </View>
              </View>
              <Switch
                accessibilityLabel={translateCopy("Daily Reminders", language)}
                value={draft.reminderEnabled}
                onValueChange={(val) =>
                  updateDraft((prev) => ({
                    ...prev,
                    reminderEnabled: val,
                  }))
                }
                trackColor={{ false: "#d8dfda", true: "#b1dca5" }}
                thumbColor={draft.reminderEnabled ? "#236c19" : "#f4f6f4"}
              />
            </View>

            {draft.reminderEnabled && (
              <>
                {/* Reminder Time Selection */}
                <Text style={[styles.sectionLabel, { marginTop: 24 }]}>
                  Preferred Reminder Time
                </Text>
                <View style={styles.timePresetsGrid}>
                  {REMINDER_TIME_PRESETS.map((preset) => {
                    const isSelected = draft.reminderTime === preset;
                    return (
                      <Pressable
                        key={preset}
                        accessibilityRole="button"
                        accessibilityLabel={`Set reminder for ${preset}`}
                        onPress={() => {
                          setCustomTimeInput(preset);
                          updateDraft((prev) => ({
                            ...prev,
                            reminderTime: preset,
                          }));
                        }}
                        style={({ pressed }) => [
                          styles.timeChip,
                          isSelected && styles.timeChipSelected,
                          pressed && styles.selectionCardPressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.timeChipText,
                            isSelected && styles.timeChipTextSelected,
                          ]}
                        >
                          {preset}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Custom Time Input */}
                <View style={styles.customTimeRow}>
                  <Text style={styles.customTimeLabel}>Or set custom time:</Text>
                  <TextInput
                    value={customTimeInput}
                    placeholder="20:00"
                    placeholderTextColor="#95a49c"
                    maxLength={5}
                    onChangeText={(val) => {
                      setCustomTimeInput(val);
                      if (/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) {
                        updateDraft((prev) => ({
                          ...prev,
                          reminderTime: val,
                        }));
                      }
                    }}
                    style={styles.timeInput}
                  />
                </View>

                {/* Reminder Days */}
                <Text style={[styles.sectionLabel, { marginTop: 24 }]}>
                  Active Practice Days
                </Text>
                <View style={styles.daysRow}>
                  {DAYS_OF_WEEK.map((item) => {
                    const isChecked = draft.reminderDays.includes(item.day);
                    return (
                      <Pressable
                        key={item.day}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isChecked }}
                        accessibilityLabel={`Practice on ${item.label}`}
                        onPress={() =>
                          updateDraft((prev) => {
                            const newDays = isChecked
                              ? prev.reminderDays.filter((d) => d !== item.day)
                              : [...prev.reminderDays, item.day].sort();
                            return { ...prev, reminderDays: newDays };
                          })
                        }
                        style={({ pressed }) => [
                          styles.dayChip,
                          isChecked && styles.dayChipChecked,
                          pressed && styles.selectionCardPressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayChipText,
                            isChecked && styles.dayChipTextChecked,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            </View>}
          </View>
        )}

        {/* STEP 7: LEARNING PROMISE & FLO COMPANION */}
        {step === 7 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Learning Promise & Companion</Text>
            <Text style={styles.stepSubtitle}>
              Pledge your commitment and choose a Flo companion to guide your pathway.
            </Text>

            {/* Learning Promise */}
            <Text style={styles.sectionLabel}>Your Learning Promise</Text>
            <View style={styles.promiseInputCard}>
              <TextInput
                value={promiseText}
                multiline
                numberOfLines={3}
                placeholder="Write your personal commitment..."
                placeholderTextColor="#95a49c"
                maxLength={200}
                onChangeText={(val) =>
                  updateDraft((prev) => ({
                    ...prev,
                    learningPromise: val,
                  }))
                }
                style={styles.promiseTextInput}
              />
              <Text style={styles.promiseCharCount}>
                {promiseText.length}/200
              </Text>
            </View>

            {/* Promise suggestions */}
            <Text style={styles.promisePresetsLabel}>Inspiring suggestions:</Text>
            <View style={styles.promisePresetsList}>
              {PROMISE_PRESETS.map((preset) => (
                <Pressable
                  key={preset}
                  accessibilityRole="button"
                  accessibilityLabel="Use this promise preset"
                  onPress={() =>
                    updateDraft((prev) => ({
                      ...prev,
                      learningPromise: preset,
                    }))
                  }
                  style={({ pressed }) => [
                    styles.promisePresetChip,
                    draft.learningPromise === preset &&
                      styles.promisePresetChipSelected,
                    pressed && styles.selectionCardPressed,
                  ]}
                >
                  <Ionicons
                    name="sparkles-outline"
                    size={14}
                    color={
                      draft.learningPromise === preset ? "#236c19" : "#65766c"
                    }
                  />
                  <Text
                    style={[
                      styles.promisePresetText,
                      draft.learningPromise === preset &&
                        styles.promisePresetTextSelected,
                    ]}
                  >
                    "{preset}"
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Flo Companion Selection */}
            <Text style={[styles.sectionLabel, { marginTop: 28 }]}>
              Choose Your Flo Companion
            </Text>
            <View style={styles.cardsColumn}>
              {COMPANIONS.map((companion) => {
                const isSelected = draft.floCompanion === companion.id;
                return (
                  <Pressable
                    key={companion.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={companion.name}
                    onPress={() =>
                      updateDraft((prev) => ({
                        ...prev,
                        floCompanion: companion.id,
                      }))
                    }
                    style={({ pressed }) => [
                      styles.selectionCard,
                      isSelected && styles.selectionCardSelected,
                      pressed && styles.selectionCardPressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.companionIconCircle,
                        { backgroundColor: companion.bgColor },
                      ]}
                    >
                      <Ionicons
                        name={companion.icon}
                        size={22}
                        color={companion.color}
                      />
                    </View>
                    <View style={styles.cardTextContainer}>
                      <View style={styles.companionTitleRow}>
                        <Text
                          style={[
                            styles.cardTitle,
                            isSelected && styles.cardTitleSelected,
                          ]}
                        >
                          {companion.name}
                        </Text>
                        <Text style={styles.companionRoleBadge}>
                          {companion.role}
                        </Text>
                      </View>
                      <Text style={styles.cardDesc}>{companion.desc}</Text>
                    </View>
                    <Ionicons
                      name={
                        isSelected
                          ? "checkmark-circle"
                          : "ellipse-outline"
                      }
                      size={22}
                      color={isSelected ? "#236c19" : "#a1b1a7"}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* STEP 8: REVIEW & COMPLETION */}
        {step === 8 && (
          <View style={styles.stepContainer}>
            <View style={styles.reviewHeaderBadge}>
              <Ionicons name="sparkles" size={28} color="#236c19" />
            </View>
            <Text style={styles.stepTitle}>You're All Set!</Text>
            <Text style={styles.stepSubtitle}>
              Review your customized learning plan before taking your first step.
            </Text>

            {/* Plan Summary Card */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Your Personalized Plan</Text>

              <View style={styles.summaryItem}>
                <Ionicons name="language" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Target Language:</Text>
                <Text style={styles.summaryValue}>
                  {COURSE_LANGUAGES.find((language) => language.id === draft.courseLanguage)?.label ?? "English"}
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Ionicons name="speedometer-outline" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Starting Level:</Text>
                <Text style={styles.summaryValue}>
                  {draft.startingLevel ?? "A1"}
                  {draft.placementAttempt && draft.placementAttempt.level === draft.startingLevel ? " (Placement Verified)" : ""}
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Ionicons name="compass-outline" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Primary Goal:</Text>
                <Text style={styles.summaryValue}>
                  {MOTIVATIONS.find((m) => m.id === draft.motivation)?.label ??
                    draft.motivation}
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Ionicons name="time-outline" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Daily Goal:</Text>
                <Text style={styles.summaryValue}>
                  {draft.dailyGoalMinutes} minutes / day
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Ionicons name="hourglass-outline" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Time Budget:</Text>
                <Text style={styles.summaryValue}>{draft.dailyTimeBudgetMinutes} minutes / day</Text>
              </View>

              <View style={styles.summaryItem}>
                <Ionicons name="notifications-outline" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Study Reminder:</Text>
                <Text style={styles.summaryValue}>
                  {draft.reminderEnabled
                    ? `${draft.reminderTime ?? "20:00"} (${
                        draft.reminderDays.length === 7
                          ? translateCopy("Every day", language)
                          : (language === "vi" ? `${draft.reminderDays.length} ngày/tuần` : `${draft.reminderDays.length} days/week`)
                      })`
                    : "Off"}
                </Text>
              </View>

              <View style={styles.summaryItem}>
                <Ionicons name="flower-outline" size={18} color="#236c19" />
                <Text style={styles.summaryLabel}>Companion:</Text>
                <Text style={styles.summaryValue}>
                  {COMPANIONS.find((c) => c.id === draft.floCompanion)?.name ??
                    "Sprout Flo"}
                </Text>
              </View>

              <View style={styles.summaryPromiseBox}>
                <Text style={styles.summaryPromiseLabel}>Pledge:</Text>
                <Text translate={false} style={styles.summaryPromiseText}>
                  "{promiseText}"
                </Text>
              </View>
            </View>

            {/* Error Message */}
            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#b42318" />
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            )}

            {/* Completion Actions */}
            {isAuthenticated ? (
              <View style={styles.completionActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Complete onboarding and start learning"
                  disabled={isSubmitting}
                  onPress={handleCompleteAuthenticated}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    isSubmitting && styles.disabledButton,
                    pressed && styles.primaryButtonPressed,
                  ]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      Start Learning Now
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.completionActions}>
                <View style={styles.guestNoticeCard}>
                  <Ionicons name="person-add-outline" size={20} color="#236c19" />
                  <Text style={styles.guestNoticeText}>
                    Create a free account to save your streak and progress across devices.
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Create account to save progress"
                  disabled={isSubmitting}
                  onPress={() => void finishGuest("register")}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    isSubmitting && styles.disabledButton,
                    pressed && styles.primaryButtonPressed,
                  ]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      Create Account to Save Progress
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Continue as guest"
                  disabled={isSubmitting}
                  onPress={() => void finishGuest("home")}
                  style={({ pressed }) => [
                    styles.outlineButton,
                    isSubmitting && styles.disabledButton,
                    pressed && styles.outlineButtonPressed,
                  ]}
                >
                  <Text style={styles.outlineButtonText}>
                    Continue as Guest
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Footer Navigation Bar for Steps 1 through 6 */}
      {step < TOTAL_STEPS && (
        <View style={styles.footerNav}>
          {error && <Text accessibilityRole="alert" style={styles.errorBannerText}>{error}</Text>}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue to next step"
            onPress={handleNext}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.primaryButtonPressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>{step === 4 ? "Set my goal" : step === 5 ? "Choose a time" : step === 6 && draft.reminderEnabled ? "Enable reminders" : "Continue"}</Text>
          </Pressable>
          {step !== 5 && <Text style={styles.footerBrand}>FLUORA · GROW AT YOUR OWN PACE</Text>}
          {step === 5 && <GardenNavigation active="learn" embedded onPress={tab => {
            void saveOnboardingDraft(owner, { step, draft }).then(() => router.push(tab.href)).catch(() => setError("Could not save your setup on this device. Please try again."));
          }} />}
        </View>
      )}

      {/* Placement Test Modal Runner */}
      {step === 3 && (isPlacementModalOpen || draft.placementCheckpoint?.open) && (
        <PlacementTestModal
          checkpoint={draft.placementCheckpoint}
          onCheckpoint={(placementCheckpoint) => updateDraft(prev => ({ ...prev, placementCheckpoint }))}
          onClose={() => {
            setIsPlacementModalOpen(false);
            updateDraft(prev => ({
              ...prev,
              placementCheckpoint: prev.placementCheckpoint && { ...prev.placementCheckpoint, open: false },
            }));
          }}
          onAcceptLevel={handlePlacementAccepted}
        />
      )}
      <Modal
        visible={unavailableLanguage !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setUnavailableLanguage(null)}
      >
        <View style={styles.courseUnavailableBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss course preview dialog"
            onPress={() => setUnavailableLanguage(null)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.courseUnavailableDialog}>
            <Text style={styles.courseUnavailableTitle}>{unavailableLanguage} preview</Text>
            <Text style={styles.courseUnavailableMessage}>
              This demo includes English lessons. {unavailableLanguage} lessons are not available in this demo.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setUnavailableLanguage(null)}
              style={styles.courseUnavailableButton}
            >
              <Text style={styles.courseUnavailableButtonText}>Back to courses</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 24,
  },
  backButton: {
    width: 28,
    height: 32,
    justifyContent: "center",
  },
  backButtonPressed: {
    opacity: 0.65,
  },
  backChevron: {
    color: "#236c19",
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 28,
    lineHeight: 32,
  },
  headerEyebrow: {
    color: "#65766c",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 7,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  motivationScrollContent: {
    paddingTop: 12,
  },
  stepContainer: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 24,
    fontWeight: "800",
    color: "#20352b",
    lineHeight: 32,
    marginBottom: 15,
  },
  budgetEyebrow: { fontSize: 11, lineHeight: 13, marginTop: 10 },
  budgetScrollContent: { paddingTop: 14 },
  budgetTitle: { fontSize: 25, lineHeight: 29, marginBottom: 25 },
  budgetSubtitle: { fontSize: 14, lineHeight: 17, minHeight: 30, marginBottom: 30 },
  dailyRhythmEyebrow: { color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 14, minHeight: 30 },
  motivationStepTitle: {
    marginBottom: 12,
  },
  stepSubtitle: {
    fontFamily: "Nunito_400Regular",
    fontSize: 16,
    color: "#65766c",
    lineHeight: 24,
    marginBottom: 16,
  },
  motivationStepSubtitle: {
    marginBottom: 12,
  },
  courseOptions: {
    gap: 16,
  },
  courseOption: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  courseOptionSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  courseOptionText: {
    color: "#20352b",
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    lineHeight: 24,
  },
  courseOptionTextSelected: {
    color: "#236c19",
  },
  appLanguageNote: {
    color: "#65766c",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
  },
  appLanguageChoices: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  appLanguageOption: {
    flex: 1,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dee8d9",
    backgroundColor: "#ffffff",
  },
  appLanguageOptionSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  appLanguageOptionText: {
    color: "#20352b",
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
  appLanguageOptionTextSelected: {
    color: "#236c19",
  },
  sectionLabel: {
    fontFamily: "Nunito_700Bold",
    fontSize: 15,
    fontWeight: "700",
    color: "#20352b",
    marginBottom: 12,
  },
  cardsColumn: {
    gap: 12,
  },
  selectionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  selectionCardSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  selectionCardPressed: {
    opacity: 0.85,
  },
  flagEmoji: {
    fontFamily: "Nunito_400Regular",
    fontSize: 28,
  },
  cardTextContainer: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    fontWeight: "700",
    color: "#20352b",
    marginBottom: 2,
  },
  cardTitleSelected: {
    color: "#1a5113",
  },
  cardDesc: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#65766c",
    lineHeight: 18,
  },
  minuteRing: {
    alignSelf: "center",
    width: 200,
    height: 200,
    marginTop: 0,
  },
  minuteRingInset: { position: "absolute", top: 18, left: 18 },
  minuteRingInner: {
    position: "absolute",
    top: 51,
    width: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  minuteRingValue: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800",
  },
  minuteRingCaption: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    marginTop: 5,
  },
  minuteMotto: {
    fontFamily: "Nunito_700Bold",
    marginLeft: 44,
    color: "#236c19",
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "700",
    marginTop: 15,
    marginBottom: 14,
  },
  minutesOptionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 9,
    paddingRight: 3,
  },
  minuteOption: {
    flex: 1,
    alignItems: "flex-start",
    justifyContent: "center",
    minHeight: 34,
    padding: 8,
    borderRadius: 16,
    backgroundColor: "#f7faf6",
  },
  minuteOptionSelected: {
    backgroundColor: "#eaf8de",
  },
  minuteOptionText: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  minuteOptionTextSelected: {
    color: "#236c19",
    fontWeight: "700",
  },
  weekPreviewTitle: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    marginTop: 28,
    marginBottom: 28,
  },
  weekPreview: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingRight: 16,
    alignItems: "flex-end",
  },
  weekPreviewDay: {
    alignItems: "center",
    gap: 8,
  },
  weekPreviewTrack: { width: 32, height: 50, borderRadius: 8, backgroundColor: "#eaf8de", justifyContent: "flex-end" },
  weekPreviewBar: {
    width: 32,
    borderRadius: 8,
    backgroundColor: "#58cc02",
  },
  weekPreviewLabel: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  timeOfDayCard: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    borderColor: "#dee8d9",
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  timeOfDayChoices: { gap: 6 },
  timeOfDaySelected: { backgroundColor: "#eaf8de" },
  timeOfDayTitle: { fontFamily: "Nunito_800ExtraBold", fontSize: 15, lineHeight: 18, color: "#20352b" },
  timeOfDayCopy: { fontFamily: "Nunito_400Regular", fontSize: 12, lineHeight: 14, marginTop: 2, color: "#65766c" },
  budgetRing: {
    alignSelf: "center",
    width: 208,
    height: 208,
    marginTop: 32,
    marginBottom: 35,
  },
  budgetWheelInset: { position: "absolute", top: 36, left: 36 },
  budgetRingInner: {
    position: "absolute",
    top: 73,
    width: 208,
    alignItems: "center",
    justifyContent: "center",
  },
  budgetRingValue: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 54,
    lineHeight: 62,
    fontWeight: "800",
  },
  budgetRingCaption: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 14,
    lineHeight: 17,
    fontWeight: "700",
    marginTop: 7,
  },
  languagesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  langChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#dee8d9",
  },
  langChipSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  langChipLabel: {
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    fontWeight: "600",
    color: "#20352b",
  },
  langChipLabelSelected: {
    color: "#236c19",
    fontWeight: "700",
  },
  motivationGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  motivationCard: {
    width: "48.25%",
    height: 146,
    borderRadius: 16,
    padding: 14,
    justifyContent: "flex-start",
  },
  motivationTitle: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
    marginTop: 2,
  },
  motivationDescription: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 6,
  },
  motivationHint: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
    marginTop: 34,
  },
  levelTask: {
    width: "100%",
  },
  levelRampLabel: {
    color: "#236c19",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    lineHeight: 18,
  },
  levelRampScroll: {
    height: 254,
    marginTop: 58,
  },
  levelRamp: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 9,
  },
  levelStep: {
    width: 78,
    flexShrink: 0,
    borderRadius: 16,
    padding: 14,
    backgroundColor: "#f7faf6",
    alignItems: "flex-start",
  },
  levelStepSelected: {
    backgroundColor: "#eaf8de",
  },
  levelStepTitle: {
    color: "#236c19",
    fontFamily: "Nunito_700Bold",
    fontSize: 15,
    lineHeight: 22,
  },
  levelStepCopy: {
    color: "#65766c",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  levelReassurance: {
    marginTop: 28,
    width: "100%",
    minHeight: 84,
    borderRadius: 16,
    backgroundColor: "#eaf8de",
    padding: 14,
    justifyContent: "flex-start",
  },
  levelReassuranceTitle: {
    color: "#236c19",
    fontFamily: "Nunito_700Bold",
    fontSize: 15,
    lineHeight: 22,
  },
  levelReassuranceCopy: {
    color: "#65766c",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  placementTestLink: {
    alignSelf: "center",
    height: 32,
    justifyContent: "center",
    marginTop: 12,
  },
  placementTestLinkText: {
    color: "#236c19",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    lineHeight: 18,
  },
  placementCalloutCard: {
    backgroundColor: "#f2faee",
    borderColor: "#c5e6b7",
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  placementCalloutHeader: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  sparkleCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  placementCalloutTitle: {
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    fontWeight: "700",
    color: "#20352b",
    marginBottom: 2,
  },
  placementCalloutDesc: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#65766c",
    lineHeight: 18,
  },
  placementResultBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  placementResultText: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#236c19",
  },
  placementTestButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    borderColor: "#236c19",
    borderWidth: 1.5,
    borderRadius: 12,
    height: 44,
  },
  placementTestButtonPressed: {
    backgroundColor: "#eaf8de",
  },
  placementTestButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 14,
    fontWeight: "700",
  },
  levelPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#edf2ee",
    alignItems: "center",
    justifyContent: "center",
  },
  levelPillSelected: {
    backgroundColor: "#236c19",
  },
  levelPillText: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 14,
    fontWeight: "800",
    color: "#47594e",
  },
  levelPillTextSelected: {
    color: "#ffffff",
  },
  goalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  goalTimeBadge: {
    fontFamily: "Nunito_700Bold",
    fontSize: 13,
    fontWeight: "700",
    color: "#236c19",
  },
  reminderTimePreview: { minHeight: 170, borderRadius: 24, backgroundColor: "#eaf8de", alignItems: "center", justifyContent: "center", padding: 16, gap: 8 },
  reminderTimeValue: { fontFamily: "Nunito_800ExtraBold", fontSize: 32, lineHeight: 40, color: "#236c19", textAlign: "center" },
  reminderTimeCaption: { fontFamily: "Nunito_700Bold", fontSize: 15, lineHeight: 22, color: "#236c19", textAlign: "center" },
  reminderWeekPreview: { flexDirection: "row", justifyContent: "space-between", width: 190, maxWidth: "100%", marginTop: 16 },
  reminderWeekLetter: { fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24, color: "#65766c" },
  reminderDayOff: { textDecorationLine: "line-through", opacity: 0.5 },
  reminderSettingsHint: { fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24, color: "#65766c", marginTop: 16 },
  reminderSettingsPanel: { marginTop: 16 },
  reminderToggleCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f7f9f6",
    borderColor: "#dee8d9",
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  reminderToggleInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  reminderToggleTitle: {
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    fontWeight: "700",
    color: "#20352b",
    marginBottom: 2,
  },
  reminderToggleDesc: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#65766c",
  },
  timePresetsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  timeChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#dee8d9",
  },
  timeChipSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  timeChipText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    fontWeight: "600",
    color: "#20352b",
  },
  timeChipTextSelected: {
    color: "#236c19",
    fontWeight: "700",
  },
  customTimeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  customTimeLabel: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#65766c",
  },
  timeInput: {
    fontFamily: "Nunito_700Bold",
    width: 80,
    height: 38,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#dee8d9",
    backgroundColor: "#ffffff",
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: "#20352b",
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dayChip: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#dee8d9",
    alignItems: "center",
    justifyContent: "center",
  },
  dayChipChecked: {
    backgroundColor: "#236c19",
    borderColor: "#236c19",
  },
  dayChipText: {
    fontFamily: "Nunito_700Bold",
    fontSize: 13,
    fontWeight: "700",
    color: "#47594e",
  },
  dayChipTextChecked: {
    color: "#ffffff",
  },
  promiseInputCard: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  promiseTextInput: {
    fontFamily: "Nunito_400Regular",
    fontSize: 15,
    color: "#20352b",
    lineHeight: 22,
    minHeight: 64,
  },
  promiseCharCount: {
    fontFamily: "Nunito_400Regular",
    textAlign: "right",
    fontSize: 12,
    color: "#8a9a90",
    marginTop: 4,
  },
  promisePresetsLabel: {
    fontFamily: "Nunito_700Bold",
    fontSize: 13,
    fontWeight: "600",
    color: "#65766c",
    marginBottom: 8,
  },
  promisePresetsList: {
    gap: 8,
  },
  promisePresetChip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#f7f9f6",
    borderColor: "#e3ece0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  promisePresetChipSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  promisePresetText: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#47594e",
    lineHeight: 18,
    flex: 1,
  },
  promisePresetTextSelected: {
    color: "#184b11",
    fontWeight: "600",
  },
  companionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  companionTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 2,
    marginBottom: 2,
  },
  companionRoleBadge: {
    flexShrink: 1,
    fontFamily: "Nunito_700Bold",
    fontSize: 11,
    fontWeight: "700",
    color: "#65766c",
    textTransform: "uppercase",
  },
  reviewHeaderBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#eaf8de",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  summaryCard: {
    backgroundColor: "#f5f8f4",
    borderColor: "#d8dfda",
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    gap: 12,
  },
  summaryTitle: {
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 16,
    fontWeight: "800",
    color: "#20352b",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  summaryItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  summaryLabel: {
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    fontWeight: "600",
    color: "#65766c",
    width: 140,
  },
  summaryValue: {
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    fontWeight: "700",
    color: "#20352b",
    flex: 1,
  },
  summaryPromiseBox: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#e1e8e3",
  },
  summaryPromiseLabel: {
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    fontWeight: "700",
    color: "#65766c",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  summaryPromiseText: {
    fontFamily: "Nunito_400Regular",
    fontSize: 13,
    color: "#20352b",
    fontStyle: "italic",
    lineHeight: 18,
  },
  guestNoticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#eaf8de",
    borderRadius: 12,
    padding: 12,
  },
  guestNoticeText: {
    fontFamily: "Nunito_700Bold",
    flex: 1,
    fontSize: 13,
    color: "#236c19",
    fontWeight: "600",
    lineHeight: 18,
  },
  completionActions: {
    gap: 12,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef3f2",
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  errorBannerText: {
    fontFamily: "Nunito_400Regular",
    color: "#b42318",
    fontSize: 13,
    flex: 1,
  },
  footerNav: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
    backgroundColor: "#ffffff",
    gap: 12,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#58cc02",
    borderRadius: 16,
    height: 56,
    paddingHorizontal: 20,
    boxShadow: "0px 4px 0px rgba(35, 108, 25, 0.16)",
  },
  primaryButtonPressed: {
    backgroundColor: "#51b902",
  },
  primaryButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 24,
  },
  footerBrand: {
    color: "#65766c",
    fontFamily: "Nunito_700Bold",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginBottom: 0,
  },
  courseUnavailableBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(32,53,43,0.28)",
    paddingHorizontal: 24,
  },
  courseUnavailableDialog: {
    width: "100%",
    maxWidth: 342,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 24,
    gap: 16,
  },
  courseUnavailableTitle: {
    color: "#20352b",
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 24,
    lineHeight: 32,
  },
  courseUnavailableMessage: {
    color: "#20352b",
    fontFamily: "Nunito_400Regular",
    fontSize: 16,
    lineHeight: 24,
  },
  courseUnavailableButton: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eaf8de",
    borderColor: "#dee8d9",
    borderWidth: 1,
    borderRadius: 16,
  },
  courseUnavailableButtonText: {
    color: "#236c19",
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    lineHeight: 24,
  },
  outlineButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderWidth: 1.5,
    borderRadius: 14,
    minHeight: 52,
    paddingHorizontal: 20,
  },
  outlineButtonPressed: {
    backgroundColor: "#f5f8f4",
  },
  outlineButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 15,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.55,
  },
});
