import { LearningText as Text } from "../../../../components/LearningText";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useSpeechPrompt } from "../../audio/useSpeechPrompt";
import { useAudioRecorderStudio } from "../../audio/useAudioRecorderStudio";
import { WaveformVisualizer } from "../../components/WaveformVisualizer";
import {
  LocalizedAlert as Alert,
  LocalizedPressable as Pressable,
} from "../../../i18n/i18n";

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
}: Props) {
  const suggestedPhrase = parseSuggestedPhrase(content);
  const targetPhrase = suggestedPhrase || prompt;

  const deviceSpeech = useSpeechPrompt();
  const { speak, stop: stopSpeech, isSpeaking } = modelAudio ?? deviceSpeech;
  const {
    isRecording,
    recordingUri,
    meteringLevel,
    startRecording,
    stopRecording,
    durationMillis,
  } = useAudioRecorderStudio();

  const [hasRecorded, setHasRecorded] = useState(Boolean(transcript));
  const [togglingRecording, setTogglingRecording] = useState(false);
  const recordingLock = useRef(false);
  const player = useAudioPlayer(recordingUri);
  const playback = useAudioPlayerStatus(player);
  useEffect(() => {
    if (disabled) {
      player.pause();
      stopSpeech();
    }
  }, [disabled, player, stopSpeech]);
  useEffect(() => {
    onRecordingReady?.(recordingUri);
  }, [recordingUri, onRecordingReady]);
  useEffect(() => {
    onRecordingBusy?.(isRecording || togglingRecording);
  }, [isRecording, togglingRecording, onRecordingBusy]);
  useFocusEffect(
    useCallback(
      () => () => {
        try {
          player.pause();
        } catch {
          /* Native player may be released. */
        }
      },
      [player],
    ),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (value) => {
      if (value !== "active") player.pause();
    });
    return () => subscription.remove();
  }, [player]);

  const handleListenPrompt = () => {
    if (isRecording || togglingRecording) return;
    if (isSpeaking) {
      stopSpeech();
    } else {
      speak(targetPhrase, { language: modelLanguage });
    }
  };

  const handleToggleRecord = async () => {
    if (disabled || recordingLock.current) return;
    recordingLock.current = true;
    setTogglingRecording(true);
    try {
      if (isRecording) {
        const uri = await stopRecording();
        if (!uri)
          throw new Error("No recording was captured. Please record again.");
        setHasRecorded(true);
        // Pronunciation is self-assessed in this local demo, not inferred from audio.
        onChange({ transcript: targetPhrase, score: 0 });
      } else {
        stopSpeech();
        player.pause();
        onChange({ transcript: "", score: 0 });
        setHasRecorded(false);
        await startRecording();
      }
    } catch (cause) {
      Alert.alert(
        "Microphone Required",
        cause instanceof Error ? cause.message : "Could not record audio.",
      );
    } finally {
      recordingLock.current = false;
      setTogglingRecording(false);
    }
  };

  const handleSelectScore = (newScore: number) => {
    if (
      disabled ||
      isRecording ||
      togglingRecording ||
      (requireRecording && !recordingUri)
    )
      return;
    onChange({ transcript: targetPhrase, score: newScore });
    setHasRecorded(true);
  };

  const handlePlayRecording = async () => {
    if (player && recordingUri) {
      try {
        stopSpeech();
        await player.seekTo(0);
        player.play();
      } catch {
        Alert.alert(
          "Playback unavailable",
          "Could not play this recording. Try recording again.",
        );
      }
    }
  };

  return (
    <View style={styles.container}>
      {/* Target Phrase Box */}
      <View style={styles.phraseCard}>
        <View style={styles.phraseHeader}>
          <Text style={styles.eyebrow}>TARGET PHRASE</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Listen to pronunciation"
            disabled={isRecording || togglingRecording}
            onPress={handleListenPrompt}
            style={[
              styles.speakerButton,
              isSpeaking && styles.speakerButtonActive,
            ]}
          >
            <Ionicons
              name={isSpeaking ? "volume-high" : "volume-medium-outline"}
              size={18}
              color={isSpeaking ? "#ffffff" : "#236c19"}
            />
            <Text
              style={[
                styles.speakerText,
                isSpeaking && styles.speakerTextActive,
              ]}
            >
              {isSpeaking ? "Speaking…" : "Listen"}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.phraseText} translate={false}>
          {targetPhrase}
        </Text>
        <Text style={styles.deviceNotice}>
          🔒 On-device recording. Your voice sample never leaves your phone.
        </Text>
      </View>

      {/* Recording Studio Area */}
      <View style={styles.studioCard}>
        <Text style={styles.studioTitle}>Recording Studio</Text>

        <WaveformVisualizer
          active={isRecording}
          meteringLevel={meteringLevel}
        />
        <Text style={styles.scorecardSubtitle}>
          Live microphone level · {Math.floor(durationMillis / 1000)} seconds
          recorded. This is not a phoneme accuracy measurement.
        </Text>

        <View style={styles.recordControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isRecording ? "Stop recording" : "Record your voice"
            }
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
              onPress={() => void handlePlayRecording()}
              style={styles.playbackButton}
            >
              <Ionicons name="play-outline" size={16} color="#236c19" />
              <Text style={styles.playbackText}>Play back my recording</Text>
            </Pressable>
          ) : null}
          {recordingUri && !isRecording && (
            <>
              <Text style={styles.scorecardSubtitle}>
                {playback.isLoaded
                  ? `${playback.currentTime.toFixed(1)} / ${playback.duration.toFixed(1)} seconds`
                  : "Loading your recording…"}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => player.pause()}
                  style={styles.playbackButton}
                >
                  <Text style={styles.playbackText}>Pause</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!playback.isLoaded || !playback.duration}
                  onPress={() =>
                    void player
                      .seekTo(Math.max(0, playback.currentTime - 5))
                      .catch(() =>
                        Alert.alert(
                          "Seek unavailable",
                          "Try replaying the recording.",
                        ),
                      )
                  }
                  style={styles.playbackButton}
                >
                  <Text style={styles.playbackText}>Back 5 seconds</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!playback.isLoaded || !playback.duration}
                  onPress={() =>
                    void player
                      .seekTo(
                        Math.min(playback.duration, playback.currentTime + 5),
                      )
                      .catch(() =>
                        Alert.alert(
                          "Seek unavailable",
                          "Try replaying the recording.",
                        ),
                      )
                  }
                  style={styles.playbackButton}
                >
                  <Text style={styles.playbackText}>Forward 5 seconds</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        {/* Speaking Scorecard */}
        <View style={styles.scorecardContainer}>
          <Text style={styles.scorecardHeading}>Speaking Scorecard</Text>
          <Text style={styles.scorecardSubtitle}>
            Demo self-assessment: listen back and rate your practice. Audio is
            not automatically scored.
          </Text>

          <View style={styles.scoreRow}>
            {[
              { label: "Needs Practice", val: 65, emoji: "🌱" },
              { label: "Getting There", val: 85, emoji: "🌿" },
              { label: "Confident", val: 100, emoji: "✨" },
            ].map((item) => {
              const isSelected = hasRecorded && score === item.val;
              return (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  disabled={
                    disabled ||
                    isRecording ||
                    togglingRecording ||
                    (requireRecording && !recordingUri)
                  }
                  onPress={() => handleSelectScore(item.val)}
                  style={[
                    styles.scoreButton,
                    isSelected && styles.scoreButtonSelected,
                    disabled && styles.disabled,
                  ]}
                >
                  <Text style={styles.scoreEmoji}>{item.emoji}</Text>
                  <Text
                    style={[
                      styles.scoreText,
                      isSelected && styles.scoreTextSelected,
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.scorePercent,
                      isSelected && styles.scorePercentSelected,
                    ]}
                  >
                    Self-rating {item.val}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {hasRecorded ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultTranscript}>
                Practice phrase (not transcribed): “{transcript || targetPhrase}
                ”
              </Text>
              <Text style={styles.resultScore}>
                {score
                  ? `Self-assessed rating: ${score}/100`
                  : "Listen back, then choose a self-rating."}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  scoreEmoji: {
    fontFamily: "Nunito_400Regular",
    fontSize: 18,
    marginBottom: 2,
  },
  scoreText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 11,
    fontWeight: "700",
  },
  scoreTextSelected: { color: "#236c19", fontWeight: "800" },
  scorePercent: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
  },
  scorePercentSelected: { color: "#236c19", fontWeight: "800" },
  resultBox: {
    backgroundColor: "#eaf8de",
    borderRadius: 12,
    marginTop: 10,
    padding: 10,
  },
  resultTranscript: {
    fontFamily: "Nunito_400Regular",
    color: "#20352b",
    fontSize: 12,
    lineHeight: 17,
  },
  resultScore: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 4,
  },
  disabled: { opacity: 0.6 },
});
