import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  SPEAKING_SCORES,
  answerHistorySummary,
  canCheckAnswer,
  captionsAllowedFor,
  estimatedLessonXp,
  feedbackTone,
  formatAudioTime,
  formatRecordingTime,
  offlineFeedback,
  speakingAnswer,
  transcriptToggleAllowedFor,
} from "../mobile/features/learning/player/lesson-player-state.ts";
import { translateCopy } from "../mobile/features/i18n/translations.ts";

test("self assessment uses approved scores and stores no transcript", () => {
  assert.deepEqual(SPEAKING_SCORES, [65, 85, 100]);
  assert.deepEqual(speakingAnswer(85), { kind: "speaking", transcript: "", score: 85 });
});

test("check requires an answer without submission or feedback", () => {
  assert.equal(canCheckAnswer({ hasProvidedAnswer: true, submitting: false, feedback: null }), true);
  assert.equal(canCheckAnswer({ hasProvidedAnswer: false, submitting: false, feedback: null }), false);
  assert.equal(canCheckAnswer({ hasProvidedAnswer: true, submitting: true, feedback: null }), false);
  assert.equal(canCheckAnswer({ hasProvidedAnswer: true, submitting: false, feedback: { isCorrect: true } }), false);
});

test("lesson intro XP estimate matches the completion reward formula", () => {
  assert.equal(estimatedLessonXp(5), 20);
  assert.equal(estimatedLessonXp(-1), 10);
});

test("offline feedback and result tones are explicit", () => {
  assert.equal(feedbackTone({ isCorrect: true, score: 100 }), "correct");
  assert.equal(feedbackTone({ isCorrect: false, score: 0 }), "incorrect");
  assert.equal(feedbackTone({ isCorrect: false, score: 0, offline: true }), "offline");
  assert.deepEqual(offlineFeedback("Offline"), { isCorrect: false, feedback: "Offline", score: 0, offline: true });
});

test("time formatting and speaking history avoid unverified transcript text", () => {
  assert.equal(formatAudioTime(65), "1:05");
  assert.equal(formatAudioTime(0), "0:00");
  assert.equal(formatRecordingTime(4200), "0:04");
  assert.equal(answerHistorySummary({ kind: "speaking", transcript: "", score: 85 }), "Self-rated 85/100; no transcript recorded.");
  assert.equal(answerHistorySummary({ kind: "speaking", transcript: "target", score: 85 }), "Self-rated 85/100; no transcript recorded.");
});

test("choice history shows the selected option label without exposing an unmatched id", () => {
  const options = [{ id: "option-hello", label: "Hello" }];
  assert.equal(answerHistorySummary({ kind: "choice", optionId: "option-hello" }, options), "Hello");
  assert.equal(answerHistorySummary({ kind: "choice", optionId: "unknown" }, options), "Choice answer recorded.");
});

test("dictation captions are suppressed while listening transcripts can be toggled", () => {
  assert.equal(captionsAllowedFor("dictation"), false);
  assert.equal(captionsAllowedFor("speaking"), false);
  assert.equal(captionsAllowedFor("listening_choice"), true);
  assert.equal(transcriptToggleAllowedFor("listening_choice"), true);
  assert.equal(transcriptToggleAllowedFor("dictation"), false);
});
test("choice answer result reveals correct option only after submission", async () => {
  const backend = await readFile(new URL("../backend/src/features/activity/activity.service.ts", import.meta.url), "utf8");
  const type = await readFile(new URL("../mobile/types/learning.ts", import.meta.url), "utf8");
  const choice = await readFile(new URL("../mobile/features/learning/player/components/ChoiceExercise.tsx", import.meta.url), "utf8");
  assert.match(backend, /correctOptionId/);
  assert.match(type, /correctOptionId\?: string/);
  assert.match(choice, /correctOptionId/);
});



test("lesson player passes submitted choice result to the choice exercise", async () => {
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  assert.match(player, /result=\{feedback && !feedback\.offline/);
  assert.match(player, /correctOptionId: feedback\.correctOptionId/);
});

test("lesson introduction starts the first exercise on the same route", async () => {
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  assert.match(player, /showIntroduction/);
  assert.match(player, /Start lesson/);
  assert.match(player, /setShowIntroduction\(false\)/);
  assert.match(player, /lesson\.durationMinutes/);
  assert.match(player, /lesson\.description/);
});

test("tile and text exercises render correct and retry feedback states", async () => {
  const tiles = await readFile(new URL("../mobile/features/learning/player/components/SentenceTilesExercise.tsx", import.meta.url), "utf8");
  const textInput = await readFile(new URL("../mobile/features/learning/player/components/TranscriptGapExercise.tsx", import.meta.url), "utf8");
  assert.match(tiles, /result\?: \{ isCorrect: boolean \}/);
  assert.match(tiles, /arrangedAreaCorrect|arrangedAreaIncorrect/);
  assert.match(textInput, /result\?: \{ isCorrect: boolean \}/);
  assert.match(textInput, /inputCorrect|inputIncorrect/);
});

test("matching exercise receives submitted feedback and marks paired answers", async () => {
  const matching = await readFile(new URL("../mobile/features/learning/player/components/MatchingExercise.tsx", import.meta.url), "utf8");
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  assert.match(matching, /result\?: \{ isCorrect: boolean \}/);
  assert.match(matching, /cardCorrect|cardIncorrect/);
  assert.match(player, /<MatchingExercise[\s\S]*?result=\{feedback && !feedback\.offline/);
});

test("audio surfaces honor the exercise caption policy", async () => {
  const prompt = await readFile(new URL("../mobile/features/learning/player/components/LessonAudioPrompt.tsx", import.meta.url), "utf8");
  const audioOnly = await readFile(new URL("../mobile/features/learning/player/components/AudioOnlyPlayer.tsx", import.meta.url), "utf8");
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  assert.match(player, /supportsAudioOnly/);
  assert.match(player, /listening_choice.*transcript_gap.*dictation/);
  assert.match(prompt, /captionsAllowedFor\(exerciseType\)/);
  assert.match(audioOnly, /settings\?\.captions && captionsAllowed/);
  assert.match(player, /captionsAllowed=\{captionsAllowedFor\(exType\)\}/);
});

test("transcript opens in a modal only for listening choices with source transcript", async () => {
  const prompt = await readFile(new URL("../mobile/features/learning/player/components/LessonAudioPrompt.tsx", import.meta.url), "utf8");
  assert.match(prompt, /exerciseType === "listening_choice"/);
  assert.match(prompt, /typeof data\.transcript === "string"/);
  assert.match(prompt, /View transcript/);
  assert.match(prompt, /accessibilityViewIsModal/);
  assert.match(prompt, /Back to question/);
  assert.match(prompt, /backgroundColor: "#eaf8de"/);
  assert.match(prompt, /textAlign: "left"/);
  assert.match(prompt, /alignItems: "center"/);
  assert.match(prompt, /WaveformVisualizer active=/);
  assert.match(prompt, /WaveformVisualizer active=[^>]*height=\{48\}/);
  assert.match(prompt, /player\.seekTo\(/);
  assert.equal(translateCopy("View transcript", "vi"), "Xem bản chép lời");
  assert.equal(translateCopy("Demo transcript", "vi"), "Bản chép lời mẫu");
  assert.equal(translateCopy("Back to question", "vi"), "Quay lại câu hỏi");
});

test("answer and completion requests abort when the app leaves the foreground", async () => {
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  assert.match(player, /AppState\.addEventListener\("change"/);
  assert.match(player, /state !== "active"[\s\S]{0,140}activeRequestRef\.current\?\.abort\(\)/);
  assert.match(player, /REQUEST_ABORTED|Could not confirm submission/);
});

test("audio-only controls and playback state have Vietnamese UI copy", () => {
  assert.equal(translateCopy("Play audio prompt", "vi"), "Phát hướng dẫn âm thanh");
  assert.equal(translateCopy("Paused · Tap to listen to prompt", "vi"), "Đã tạm dừng · Chạm để nghe câu hỏi");
  assert.equal(translateCopy("Playing… · Tap to pause", "vi"), "Đang phát… · Chạm để tạm dừng");
  assert.equal(translateCopy("Answer in standard mode", "vi"), "Trả lời ở chế độ thường");
});

test("audio-only player uses the Garden light card and waveform treatment", async () => {
  const audioOnly = await readFile(new URL("../mobile/features/learning/player/components/AudioOnlyPlayer.tsx", import.meta.url), "utf8");
  const waveform = await readFile(new URL("../mobile/features/learning/components/WaveformVisualizer.tsx", import.meta.url), "utf8");
  assert.match(audioOnly, /backgroundColor: "#eaf8de"/);
  assert.match(audioOnly, /WaveformVisualizer active=\{isSpeaking\}[^>]*variant="light"/);
  assert.match(waveform, /variant\?: "light" \| "dark"/);
});

test("speaking never stores the target phrase and requires a recorded take to rate", async () => {
  const speaking = await readFile(new URL("../mobile/features/learning/player/components/SpeakingExercise.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(speaking, /onChange\(\{ transcript: targetPhrase/);
  assert.match(speaking, /hasRecorded/);
  assert.match(speaking, /Self-assessment/i);
  assert.match(speaking, /disabled=\{disabled \|\| !hasRecorded/);
});

test("recorder exposes duration and permission interruption recovery states", async () => {
  const recorder = await readFile(new URL("../mobile/features/learning/audio/useAudioRecorderStudio.ts", import.meta.url), "utf8");
  const speaking = await readFile(new URL("../mobile/features/learning/player/components/SpeakingExercise.tsx", import.meta.url), "utf8");
  assert.match(recorder, /AppState/);
  assert.match(recorder, /durationMillis/);
  assert.match(recorder, /interrupted/);
  assert.match(recorder, /denied/);
  assert.match(recorder, /resetRecording/);
  assert.match(recorder, /recorderStateRef\.current\.isRecording/);
  assert.doesNotMatch(recorder, /if \(operation\.current \|\| !state\.isRecording\)/);
  assert.match(recorder, /permission\.canAskAgain/);
  assert.match(speaking, /Open Settings/);
  assert.match(speaking, /Try again/);
});

test("Android permission prompt lifecycle does not replace denial with interruption", async () => {
  const recorder = await readFile(new URL("../mobile/features/learning/audio/useAudioRecorderStudio.ts", import.meta.url), "utf8");
  assert.match(recorder, /phaseRef\.current === "preparing"/);
  assert.doesNotMatch(recorder, /phaseRef\.current === "requesting" \|\| phaseRef\.current === "preparing"/);
});

test("completion, answer history, and story challenge keep their verified routes and sources", async () => {
  const completion = await readFile(new URL("../mobile/features/learning/player/components/LessonCompletionModal.tsx", import.meta.url), "utf8");
  const history = await readFile(new URL("../mobile/features/learning/player/components/AnswerHistoryModal.tsx", import.meta.url), "utf8");
  const story = await readFile(new URL("../mobile/features/practice/StoryScreens.tsx", import.meta.url), "utf8");
  assert.match(completion, /alreadyCompleted/);
  assert.match(completion, /accessibilityViewIsModal/);
  assert.match(history, /answerHistorySummary/);
  assert.match(story, /pathname: "\/lesson\/\[lessonId\]"/);
  assert.match(story, /resource\.data\.offline \? "Connect to open the graded challenge"/);
  assert.match(story, /accessibilityLabel/);
});

test("answer history translates known feedback while preserving unmapped lesson content", async () => {
  const history = await readFile(new URL("../mobile/features/learning/player/components/AnswerHistoryModal.tsx", import.meta.url), "utf8");
  const translations = await readFile(new URL("../mobile/features/i18n/translations.ts", import.meta.url), "utf8");
  assert.match(translations, /"Good work!": "Làm tốt lắm!"/);
  assert.doesNotMatch(history, /<Text style=\{styles\.feedbackText\} translate=\{false\}>\{item\.feedback\}<\/Text>/);
});

test("speaking instructions, interruption, and recording states have Vietnamese UI copy", async () => {
  const translations = await readFile(new URL("../mobile/features/i18n/translations.ts", import.meta.url), "utf8");
  const speaking = await readFile(new URL("../mobile/features/learning/player/components/SpeakingExercise.tsx", import.meta.url), "utf8");
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  assert.match(translations, /"Take your time and use the hint if needed\.": "Hãy thong thả và dùng gợi ý nếu cần\."/);
  assert.match(translations, /"You can replay the audio\. Punctuation at the end is optional\.": "Bạn có thể phát lại âm thanh\. Dấu câu ở cuối câu là tùy chọn\."/);
  assert.match(translations, /"Self-assessment: listen back and rate your practice\. No automatic score or transcript is produced\."/);
  assert.match(translations, /Target phrase \\\(not transcribed\\\): “\(\.\+\)”/);
  assert.equal(translateCopy("Self-rating: 85/100", "vi"), "Tự chấm điểm: 85/100");
  assert.equal(
    translateCopy("Listen, record your attempt, and assess it yourself. No automatic pronunciation score is claimed.", "vi"),
    "Hãy nghe, ghi âm phần luyện tập rồi tự đánh giá. Ứng dụng không tự động chấm phát âm.",
  );
  assert.match(translations, /"Recording was interrupted\. Record again to continue\.": "Bản ghi bị gián đoạn\. Hãy ghi âm lại để tiếp tục\."/);
  assert.match(translations, /"No recording yet": "Chưa có bản ghi âm"/);
  assert.match(translations, /"Listen to prompt": "Nghe hướng dẫn bài tập"/);
  assert.match(translations, /LESSON \(\\d\+\) · UNIT \(\\d\+\)/);
  assert.doesNotMatch(player, /<Text style=\{styles\.instruction\} translate=\{false\}>\{currentExercise\.instruction\}/);
  assert.doesNotMatch(player, /<Text style=\{styles\.feedbackExplanation\} translate=\{false\}>\{feedback\.explanation\}/);
  assert.match(speaking, /translateCopy\("Recording", language\)/);
});

test("lesson audio stops on inactive routes and exposes playback state and duration", async () => {
  const lifecycle = await readFile(new URL("../mobile/features/learning/audio/useStopOnInactive.ts", import.meta.url), "utf8");
  const speech = await readFile(new URL("../mobile/features/learning/audio/useSpeechPrompt.ts", import.meta.url), "utf8");
  const prompt = await readFile(new URL("../mobile/features/learning/player/components/LessonAudioPrompt.tsx", import.meta.url), "utf8");
  const audioOnly = await readFile(new URL("../mobile/features/learning/player/components/AudioOnlyPlayer.tsx", import.meta.url), "utf8");
  const speaking = await readFile(new URL("../mobile/features/learning/player/components/SpeakingExercise.tsx", import.meta.url), "utf8");
  const waveform = await readFile(new URL("../mobile/features/learning/components/WaveformVisualizer.tsx", import.meta.url), "utf8");
  assert.match(lifecycle, /AppState\.addEventListener/);
  assert.match(lifecycle, /useFocusEffect/);
  assert.match(speech, /AppState\.addEventListener/);
  assert.match(prompt, /useStopOnInactive/);
  assert.match(prompt, /formatAudioTime\(status\.currentTime\)/);
  assert.match(prompt, /formatAudioTime\(duration\)/);
  assert.match(audioOnly, /useStopOnInactive/);
  assert.match(speaking, /useStopOnInactive/);
  assert.match(speaking, /useAudioPlayerStatus/);
  assert.match(speaking, /formatAudioTime\(playbackStatus\.duration > 0 \? playbackStatus\.duration : lastDurationMillis \/ 1000\)/);
  assert.match(waveform, /accessibilityRole="image"/);
  assert.match(waveform, /accessibilityLabel=\{active \?/);
});

test("speaking result and history identify self assessment", async () => {
  const service = await readFile(new URL("../backend/src/features/activity/activity.service.ts", import.meta.url), "utf8");
  const types = await readFile(new URL("../mobile/types/learning.ts", import.meta.url), "utf8");
  const history = await readFile(new URL("../mobile/features/learning/player/components/AnswerHistoryModal.tsx", import.meta.url), "utf8");
  assert.match(service, /source: "self_assessment"/);
  assert.match(service, /assessmentSource/);
  assert.match(types, /assessmentSource\?: "self_assessment"/);
  assert.match(history, /assessmentSource/);
  assert.match(history, /answerHistorySummary/);
});

test("answer API accepts an optional stable attempt ID and persists its response", async () => {
  const api = await readFile(new URL("../mobile/services/api.ts", import.meta.url), "utf8");
  const activity = await readFile(new URL("../mobile/features/learning/activity.service.ts", import.meta.url), "utf8");
  const player = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
  const controller = await readFile(new URL("../backend/src/features/activity/activity.controller.ts", import.meta.url), "utf8");
  const service = await readFile(new URL("../backend/src/features/activity/activity.service.ts", import.meta.url), "utf8");
  const schema = await readFile(new URL("../backend/prisma/schema.prisma", import.meta.url), "utf8");
  assert.match(controller, /clientMutationId/);
  assert.match(service, /clientMutationId/);
  assert.match(schema, /responseSnapshot Json\?/);
  assert.match(schema, /\[userId, clientMutationId\]/);
  assert.match(api, /externalSignal/);
  assert.match(activity, /signal\?: AbortSignal/);
  assert.match(player, /completionFinishLock/);
});
