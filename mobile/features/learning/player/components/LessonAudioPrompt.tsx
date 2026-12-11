import { LearningText as Text } from "../../../../components/LearningText";
import { PreferenceModal as Modal } from "../../../../components/PreferenceModal";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useStopOnInactive } from "../../audio/useStopOnInactive";
import { useSpeechPrompt } from "../../audio/useSpeechPrompt";
import { WaveformVisualizer } from "../../components/WaveformVisualizer";
import { Button, s } from "../../../practice/practice-ui";
import { LocalizedPressable as Pressable } from "../../../i18n/i18n";
import { lessonAudioSource } from "../../../profile/learning-preferences";
import { useAuth } from "../../../auth/AuthContext";
import { captionsAllowedFor, formatAudioTime } from "../lesson-player-state";
function contentObject(value: unknown): Record<string, unknown> { return value && typeof value === "object" ? value as Record<string, unknown> : {}; }
export function promptAudioText(content: unknown, fallback: string) {
  const data = contentObject(content);
  return typeof data.transcript === "string" ? data.transcript.replace(/_+/g, "…") : typeof data.suggestedPhrase === "string" ? data.suggestedPhrase : fallback;
}
export function LessonAudioPrompt({ content, prompt, exerciseType }: { content: unknown; prompt: string; exerciseType: string }) {
  const { settings } = useAuth();
  const [transcriptVisible, setTranscriptVisible] = useState(false);
  const [progressWidth, setProgressWidth] = useState(0);
  const data = contentObject(content);
  const transcript = typeof data.transcript === "string" && data.transcript.trim() ? data.transcript.replace(/_+/g, "…") : null;
  const canShowTranscript = exerciseType === "listening_choice" && transcript !== null;
  const source = typeof data.audioUrl === "string" ? data.audioUrl : null;
  const [requested, setRequested] = useState<string | null>(null);
  const playable = lessonAudioSource(source, settings?.lowBandwidth, requested);
  const deferred = Boolean(source && !playable);
  const player = useAudioPlayer(playable), status = useAudioPlayerStatus(player);
  const duration = Number.isFinite(status.duration) ? status.duration : 0;
  const progress = duration > 0 ? Math.min(1, Math.max(0, status.currentTime / duration)) : 0;
  const { speak, stop, isSpeaking } = useSpeechPrompt();
  const stopPlayback = useCallback(() => {
    stop();
    if (source) player.pause();
  }, [player, source, stop]);
  useStopOnInactive(stopPlayback);
  return <View style={{ marginVertical: 10 }}>
    {deferred ? <Button label="Load lesson audio" onPress={() => setRequested(source)} /> : <Button label={status.playing || isSpeaking ? "Pause audio" : "Listen to prompt"} onPress={() => {
      if (source) { if (status.playing) player.pause(); else { if (status.didJustFinish) void player.seekTo(0); player.play(); } }
      else if (isSpeaking) stop(); else speak(promptAudioText(content, prompt));
    }} />}
    <View style={styles.waveform}>
      <WaveformVisualizer active={status.playing || isSpeaking} meteringLevel={status.playing ? 0.75 : 0.15} barCount={20} height={48} />
    </View>
    {source && !deferred && <View style={styles.progressArea}>
      <Text style={s.caption}>{formatAudioTime(status.currentTime)} / {formatAudioTime(duration)}</Text>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Audio progress"
        accessibilityValue={{ min: 0, max: duration, now: status.currentTime }}
        onLayout={(event) => setProgressWidth(event.nativeEvent.layout.width)}
        onPress={(event) => {
          if (duration > 0 && progressWidth > 0) {
            const nextTime = Math.min(1, Math.max(0, event.nativeEvent.locationX / progressWidth)) * duration;
            void player.seekTo(nextTime);
          }
        }}
        style={styles.progressTrack}
      >
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </Pressable>
    </View>}
    {!source && <Text style={s.caption}>This lesson provides a text prompt. Playback uses your installed device voice.</Text>}
    {(settings?.captions || deferred) && captionsAllowedFor(exerciseType) && <Text accessibilityLabel="Audio captions" style={s.body}>Captions: {promptAudioText(content, prompt)}</Text>}
    {canShowTranscript && <Button label="View transcript" accessibilityLabel="View transcript" onPress={() => setTranscriptVisible(true)} />}
    <Modal animationType="fade" transparent visible={transcriptVisible} onRequestClose={() => setTranscriptVisible(false)}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text style={styles.title}>Demo transcript</Text>
          <Text accessibilityLabel="Transcript text" style={styles.transcript} translate={false}>{transcript}</Text>
          <Pressable accessibilityRole="button" onPress={() => setTranscriptVisible(false)} style={styles.returnButton}>
            <Text style={styles.returnButtonText}>Back to question</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: "center",
    backgroundColor: "rgba(21, 37, 29, 0.88)",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  waveform: { marginVertical: 4 },
  progressArea: { gap: 4, marginBottom: 6 },
  progressTrack: { justifyContent: "center", minHeight: 28 },
  progressFill: { backgroundColor: "#58cc02", borderRadius: 8, height: 8 },
  dialog: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    gap: 16,
    maxWidth: 420,
    padding: 24,
    width: "100%",
  },
  title: {
    color: "#20352b",
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 20,
    fontWeight: "800",
    textAlign: "left",
  },
  transcript: {
    color: "#20352b",
    fontFamily: "Nunito_700Bold",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "left",
  },
  returnButton: {
    alignItems: "center",
    backgroundColor: "#eaf8de",
    borderRadius: 16,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  returnButtonText: {
    color: "#236c19",
    fontFamily: "Nunito_700Bold",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
});
