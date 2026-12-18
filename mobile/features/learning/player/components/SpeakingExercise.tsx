import { LearningText as Text } from "../../../../components/LearningText";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useImperativeHandle, useState, type Ref } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useSpeechPrompt } from "../../audio/useSpeechPrompt";
import { useAudioRecorderStudio } from "../../audio/useAudioRecorderStudio";
import { useStopOnInactive } from "../../audio/useStopOnInactive";
import { WaveformVisualizer } from "../../components/WaveformVisualizer";
import { LocalizedPressable as Pressable, translateCopy, useAppLanguage } from "../../../i18n/i18n";
import { formatAudioTime, formatRecordingTime } from "../lesson-player-state";
import { GardenButton } from "../../../shared/GardenButton";

export type SpeakingControl = { toggleRecording: () => Promise<void> };
export type SpeakingRecorderState = { recording: boolean; pending: boolean; ready: boolean };

type Props = {
  content: unknown;
  prompt: string;
  transcript: string;
  score: number;
  onChange: (data: { transcript: string; score: number }) => void;
  disabled?: boolean;
  requireRecording?: boolean;
  modelLanguage?: string;
  modelAudio?: Pick<ReturnType<typeof useSpeechPrompt>, "speak" | "stop" | "isSpeaking">;
  onRecordingReady?: (uri: string | null) => void;
  onRecordingBusy?: (busy: boolean) => void;
  variant?: "studio" | "lesson";
  actionRef?: Ref<SpeakingControl>;
  onRecorderStateChange?: (state: SpeakingRecorderState) => void;
};

function parseSuggestedPhrase(content: unknown): string {
  if (content && typeof content === "object" && "suggestedPhrase" in content) {
    const raw = (content as { suggestedPhrase: unknown }).suggestedPhrase;
    if (typeof raw === "string") return raw;
  }
  return "";
}

export function SpeakingExercise({
  content,
  prompt,
  transcript,
  score,
  onChange,
  disabled = false,
  requireRecording = false,
  modelLanguage = "en",
  modelAudio,
  onRecordingReady,
  onRecordingBusy,
  variant = "studio",
  actionRef,
  onRecorderStateChange,
}: Props) {
  const suggestedPhrase = parseSuggestedPhrase(content);
  const targetPhrase = suggestedPhrase || prompt;
  const { language } = useAppLanguage();

  const deviceSpeech = useSpeechPrompt();
  const { speak, stop: stopSpeech, isSpeaking } = modelAudio ?? deviceSpeech;
  const {
    isRecording,
    recordingUri,
    meteringLevel,
    durationMillis,
    lastDurationMillis,
    phase,
    error: recordingError,
    permissionCanAskAgain,
    startRecording,
    stopRecording,
  } = useAudioRecorderStudio();

  const [hasRecorded, setHasRecorded] = useState(false);
  const [togglingRecording, setTogglingRecording] = useState(false);
  const player = useAudioPlayer(recordingUri);
  const playbackStatus = useAudioPlayerStatus(player);
  const stopPlayback = useCallback(() => {
    stopSpeech();
    player.pause();
  }, [player, stopSpeech]);
  useStopOnInactive(stopPlayback);
  useEffect(() => onRecordingReady?.(recordingUri), [onRecordingReady, recordingUri]);
  useEffect(() => onRecordingBusy?.(isRecording || togglingRecording), [isRecording, onRecordingBusy, togglingRecording]);
  useEffect(() => onRecorderStateChange?.({ recording: isRecording, pending: togglingRecording, ready: !!recordingUri && hasRecorded }), [isRecording, togglingRecording, recordingUri, hasRecorded, onRecorderStateChange]);

  const handleListenPrompt = () => {
    if (isSpeaking) {
      stopSpeech();
    } else {
      speak(targetPhrase, { language: modelLanguage });
    }
  };

  const handleToggleRecord = async () => {
    if (disabled || togglingRecording) return;
    setTogglingRecording(true);
    try {
      if (isRecording) {
        const uri = await stopRecording();
        setHasRecorded(Boolean(uri));
        // Pronunciation is self-assessed in this local demo, not inferred from audio.
        onChange({ transcript: "", score: 0 });
      } else {
        onChange({ transcript: "", score: 0 });
        setHasRecorded(false);
        await startRecording();
      }
    } catch {
      setHasRecorded(false);
    } finally {
      setTogglingRecording(false);
    }
  };

  const handleSelectScore = (newScore: number) => {
    if (disabled || isRecording || togglingRecording || !hasRecorded || (requireRecording && !recordingUri) || !recordingUri) return;
    onChange({ transcript: "", score: newScore });
  };

  const handlePlayRecording = async () => {
    if (!player || !recordingUri) return;
    if (playbackStatus.playing) {
      player.pause();
      return;
    }
    try {
      // Recording leaves the session in record-only mode; switch back to playback before playing.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      await player.seekTo(0);
      player.play();
    } catch {
      // Playback failure is non-fatal; the recording stays available for another attempt.
    }
  };

  useImperativeHandle(actionRef, () => ({ toggleRecording: handleToggleRecord }));

  if (variant === "lesson") return <View style={styles.lessonContainer}>
    <Pressable accessibilityRole="button" accessibilityLabel={isRecording ? "Stop recording" : "Record your voice"} disabled={disabled || togglingRecording} onPress={() => void handleToggleRecord()} style={[styles.lessonRecorder, isRecording && styles.lessonRecording]}>
      {isRecording ? <WaveformVisualizer active meteringLevel={meteringLevel} height={48} /> : <Text style={styles.lessonDot}>●</Text>}
      <Text style={styles.lessonStatus}>{isRecording ? `${translateCopy("Recording", language)} ${formatRecordingTime(durationMillis ?? 0)}` : recordingUri && hasRecorded ? "Recording ready" : "READY TO RECORD"}</Text>
    </Pressable>
    <Text style={styles.lessonBody}>Tap the microphone and read the sentence.</Text>
    <Text style={styles.lessonBody}>Your recording stays on your device.</Text>
    {recordingError ? <Text accessibilityRole="alert" style={styles.recordingError}>{recordingError}</Text> : null}
    {phase === "denied" && <GardenButton label={permissionCanAskAgain ? "Try again" : "Open Settings"} variant="secondary" onPress={() => { if (permissionCanAskAgain) void handleToggleRecord(); else void Linking.openSettings(); }} />}
    <Pressable accessibilityRole="button" accessibilityLabel="Listen to pronunciation" onPress={handleListenPrompt} style={styles.lessonListen}><Text style={styles.lessonListenCopy}>{isSpeaking ? "Pause audio" : "Listen"}</Text></Pressable>
    {recordingUri && hasRecorded && !isRecording && <>
      <GardenButton label={playbackStatus.playing ? "Pause my recording" : "Play back my recording"} variant="secondary" onPress={() => void handlePlayRecording()} />
      <Text style={styles.playbackTime}>{formatAudioTime(playbackStatus.currentTime)} / {formatAudioTime(playbackStatus.duration > 0 ? playbackStatus.duration : lastDurationMillis / 1000)}</Text>
      <Text style={styles.lessonReviewTitle}>Speaking Scorecard</Text>
      <Text style={styles.lessonBody}>Self-assessment: listen back and rate your practice. No automatic score or transcript is produced.</Text>
      <View style={styles.lessonScores}>
        {[
          { label: "Needs Practice", value: 65 },
          { label: "Good Accent", value: 85 },
          { label: "Confident", value: 100 },
        ].map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: score === item.value, disabled }} disabled={disabled || togglingRecording} onPress={() => handleSelectScore(item.value)} style={styles.lessonScore}>
          <Text style={styles.lessonScoreLabel}>{item.label}</Text>
          <View style={styles.lessonScoreTrack}><View style={[styles.lessonScoreFill, { width: `${score === item.value ? item.value : 0}%` }]} /></View>
        </Pressable>)}
      </View>
      {score > 0 && <Text style={styles.lessonBody}>Self-rating: {score}/100</Text>}
    </>}
  </View>;

  return (
    <View style={styles.container}>
      {/* Target Phrase Box */}
      <View style={styles.phraseCard}>
        <View style={styles.phraseHeader}>
          <Text style={styles.eyebrow}>TARGET PHRASE</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Listen to pronunciation"
            onPress={handleListenPrompt}
            style={[styles.speakerButton, isSpeaking && styles.speakerButtonActive]}
          >
            <Ionicons
              name={isSpeaking ? "volume-high" : "volume-medium-outline"}
              size={18}
              color={isSpeaking ? "#ffffff" : "#236c19"}
            />
            <Text style={[styles.speakerText, isSpeaking && styles.speakerTextActive]}>
              {isSpeaking ? "Speaking…" : "Listen"}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.phraseText} translate={false}>{targetPhrase}</Text>
        <Text style={styles.deviceNotice}>
          🔒 On-device recording. Your voice sample never leaves your phone.
        </Text>
      </View>

      {/* Recording Studio Area */}
      <View style={styles.studioCard}>
        <Text style={styles.studioTitle}>Recording Studio</Text>

        <WaveformVisualizer active={isRecording} meteringLevel={meteringLevel} />
        <Text style={styles.recordingStatus}>{isRecording ? `${translateCopy("Recording", language)} ${formatRecordingTime(durationMillis ?? 0)}` : recordingUri ? `${translateCopy("Recording", language)} ${formatAudioTime(playbackStatus.duration > 0 ? playbackStatus.duration : lastDurationMillis / 1000)}` : "No recording yet"}</Text>
        {recordingError ? <Text accessibilityRole="alert" style={styles.recordingError}>{recordingError}</Text> : null}
        {phase === "denied" ? (
          permissionCanAskAgain ? (
            <Pressable accessibilityRole="button" onPress={() => void startRecording()} style={styles.permissionAction}>
              <Text style={styles.permissionActionText}>Try again</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.permissionAction}>
              <Text style={styles.permissionActionText}>Open Settings</Text>
            </Pressable>
          )
        ) : null}

        <View style={styles.recordControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isRecording ? "Stop recording" : "Record your voice"}
            disabled={disabled || togglingRecording}
            onPress={() => void handleToggleRecord()}
            style={[
              styles.micButton,
              isRecording ? styles.micButtonRecording : styles.micButtonIdle,
              disabled && styles.disabled,
            ]}
          >
            <Ionicons
              name={isRecording ? "stop" : "mic"}
              size={28}
              color="#ffffff"
            />
          </Pressable>
          <Text style={styles.micLabel}>
            {isRecording ? "Tap to stop recording" : "Tap microphone to speak"}
          </Text>

          {recordingUri && !isRecording ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={playbackStatus.playing ? "Pause my recording" : "Play back my recording"}
              onPress={() => void handlePlayRecording()}
              style={styles.playbackButton}
            >
              <Ionicons name={playbackStatus.playing ? "pause-outline" : "play-outline"} size={16} color="#236c19" />
              <Text style={styles.playbackText}>{playbackStatus.playing ? "Pause my recording" : "Play back my recording"}</Text>
            </Pressable>
          ) : null}
          {recordingUri ? <Text style={styles.playbackTime}>{formatAudioTime(playbackStatus.currentTime)} / {formatAudioTime(playbackStatus.duration)}</Text> : null}
        </View>

        {/* Speaking Scorecard */}
        <View style={styles.scorecardContainer}>
          <Text style={styles.scorecardHeading}>Speaking Scorecard</Text>
          <Text style={styles.scorecardSubtitle}>
            Self-assessment: listen back and rate your practice. No automatic score or transcript is produced.
          </Text>

          <View style={styles.scoreRow}>
            {[
              { label: "Needs Practice", val: 65, emoji: "🌱" },
              { label: "Good Accent", val: 85, emoji: "🌿" },
              { label: "Confident", val: 100, emoji: "✨" },
            ].map((item) => {
              const isSelected = hasRecorded && score === item.val;
              return (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  disabled={disabled || !hasRecorded || !recordingUri}
                  onPress={() => handleSelectScore(item.val)}
                  style={[
                    styles.scoreButton,
                    isSelected && styles.scoreButtonSelected,
                    disabled && styles.disabled,
                  ]}
                >
                  <Text style={styles.scoreEmoji}>{item.emoji}</Text>
                  <Text style={[styles.scoreText, isSelected && styles.scoreTextSelected]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.scorePercent, isSelected && styles.scorePercentSelected]}>
                    {item.val}%
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {hasRecorded ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultTranscript}>
                Target phrase (not transcribed): “{targetPhrase}”
              </Text>
              {score > 0 ? <Text style={styles.resultScore}>Self-rating: {score}/100</Text> : null}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lessonContainer: { marginTop: 16, gap: 16 },
  lessonRecorder: { minHeight: 180, borderRadius: 24, backgroundColor: "#eaf8de", alignItems: "center", justifyContent: "center", gap: 8, padding: 20 },
  lessonRecording: { backgroundColor: "#fff0ef" },
  lessonDot: { color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 32, lineHeight: 40 },
  lessonStatus: { color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18, textAlign: "center" },
  lessonBody: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24 },
  lessonListen: { alignSelf: "flex-start", minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: 16, backgroundColor: "#eaf8de" },
  lessonListenCopy: { color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 14, lineHeight: 20 },
  lessonReviewTitle: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 32 },
  lessonScores: { gap: 16 },
  lessonScore: { minHeight: 58, justifyContent: "center", gap: 12 },
  lessonScoreLabel: { color: "#20352b", fontFamily: "Nunito_700Bold", fontSize: 14, lineHeight: 20 },
  lessonScoreTrack: { backgroundColor: "#eaf8de", height: 10, borderRadius: 5, overflow: "hidden" },
  lessonScoreFill: { backgroundColor: "#58cc02", height: 10, borderRadius: 5 },
  container: { marginVertical: 14, gap: 14 },
  phraseCard: {
    backgroundColor: "#f5f8f4",
    borderColor: "#dee8d9",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  phraseHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  eyebrow: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  speakerButton: {
    alignItems: "center",
    backgroundColor: "#eaf8de",
    borderRadius: 10,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  speakerButtonActive: {
    backgroundColor: "#236c19",
  },
  speakerText: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 11,
    fontWeight: "800",
  },
  speakerTextActive: {
    color: "#ffffff",
  },
  phraseText: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#20352b",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 30,
  },
  deviceNotice: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 11,
    marginTop: 10,
  },
  studioCard: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 14,
  },
  studioTitle: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  recordControls: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  micButton: {
    alignItems: "center",
    borderRadius: 34,
    elevation: 3,
    height: 68,
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    width: 68,
  },
  micButtonIdle: {
    backgroundColor: "#236c19",
  },
  micButtonRecording: {
    backgroundColor: "#d32f2f",
  },
  micLabel: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    fontWeight: "700",
  },
  playbackButton: {
    alignItems: "center",
    backgroundColor: "#eaf8de",
    borderRadius: 10,
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  playbackText: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 12,
    fontWeight: "800",
  },
  playbackTime: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
  },
  scorecardContainer: {
    borderTopColor: "#f0f4ee",
    borderTopWidth: 1,
    paddingTop: 12,
  },
  scorecardHeading: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#20352b",
    fontSize: 13,
    fontWeight: "800",
  },
  scorecardSubtitle: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  recordingStatus: { color: "#65766c", fontSize: 12, textAlign: "center", marginTop: 8 },
  recordingError: { color: "#a82c20", fontSize: 13, textAlign: "center", marginTop: 8 },
  permissionAction: { alignSelf: "center", justifyContent: "center", marginTop: 6, minHeight: 44, paddingHorizontal: 12 },
  permissionActionText: { color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 13, fontWeight: "800" },
  scoreRow: {
    flexDirection: "row",
    gap: 8,
  },
  scoreButton: {
    alignItems: "center",
    backgroundColor: "#f5f8f4",
    borderColor: "#dee8d9",
    borderRadius: 14,
    borderWidth: 1.5,
    flex: 1,
    paddingVertical: 10,
  },
  scoreButtonSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  scoreEmoji: { fontFamily: "Nunito_400Regular", fontSize: 18, marginBottom: 2 },
  scoreText: { fontFamily: "Nunito_700Bold", color: "#20352b", fontSize: 11, fontWeight: "700" },
  scoreTextSelected: { color: "#236c19", fontWeight: "800" },
  scorePercent: { fontFamily: "Nunito_700Bold", color: "#65766c", fontSize: 10, fontWeight: "700", marginTop: 2 },
  scorePercentSelected: { color: "#236c19", fontWeight: "800" },
  resultBox: {
    backgroundColor: "#eaf8de",
    borderRadius: 12,
    marginTop: 10,
    padding: 10,
  },
  resultTranscript: { fontFamily: "Nunito_400Regular", color: "#20352b", fontSize: 12, lineHeight: 17 },
  resultScore: { fontFamily: "Nunito_800ExtraBold", color: "#236c19", fontSize: 11, fontWeight: "800", marginTop: 4 },
  disabled: { opacity: 0.6 },
});
