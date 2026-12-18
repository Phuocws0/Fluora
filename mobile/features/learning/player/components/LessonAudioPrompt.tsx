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
import { OriginalSvg } from "../../../../components/OriginalSvg";
import { GardenButton } from "../../../shared/GardenButton";
import { useSafeAreaInsets } from "react-native-safe-area-context";
function contentObject(value: unknown): Record<string, unknown> { return value && typeof value === "object" ? value as Record<string, unknown> : {}; }
export function promptAudioText(content: unknown, fallback: string) {
  const data = contentObject(content);
  return typeof data.transcript === "string" ? data.transcript.replace(/_+/g, "…") : typeof data.suggestedPhrase === "string" ? data.suggestedPhrase : fallback;
}
export function LessonAudioPrompt({ content, prompt, exerciseType }: { content: unknown; prompt: string; exerciseType: string }) {
  const insets = useSafeAreaInsets();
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
  const { speak, stop, isSpeaking, error: speechError } = useSpeechPrompt();
  const stopPlayback = useCallback(() => {
    stop();
    if (source) player.pause();
  }, [player, source, stop]);
  useStopOnInactive(stopPlayback);
  const togglePlayback = () => {
    if (source) {
      if (status.playing) player.pause();
      else {
        if (status.error && playable) player.replace(playable);
        else if (status.didJustFinish) void player.seekTo(0);
        player.play();
      }
    } else if (isSpeaking) stop();
    else speak(promptAudioText(content, prompt));
  };
  return <View style={styles.container}>
    <View style={styles.playerCard}>
      {deferred ? <Button label="Load lesson audio" onPress={() => setRequested(source)} /> : <Pressable accessibilityRole="button" accessibilityLabel={status.playing || isSpeaking ? "Pause audio" : "Listen to prompt"} onPress={togglePlayback} style={styles.playerRow}>
        <View style={styles.headphones} accessible={false}><OriginalSvg source={require("../../../../assets/lesson/headphones.svg")} /></View>
        <View style={styles.playerCopy}>
          <Text style={styles.playerTitle}>Listening clip</Text>
          <WaveformVisualizer active={status.playing || isSpeaking} height={24} variant="inline" />
          <Text style={styles.playerCaption}>{status.playing || isSpeaking ? "Pause audio" : source ? "Clear speech" : "Device voice"}<Text translate={false}>{` · ${source && Number.isFinite(status.playbackRate) ? status.playbackRate : 0.9}×`}</Text></Text>
        </View>
      </Pressable>}
      {canShowTranscript && <Pressable accessibilityRole="button" accessibilityLabel="View transcript" hitSlop={6} onPress={() => setTranscriptVisible(true)} style={styles.transcriptToggle}>
        <Text style={styles.transcriptToggleText}>View transcript</Text>
        <View accessible={false}><OriginalSvg source={require("../../../../assets/lesson/transcript-chevron.svg")} /></View>
      </Pressable>}
    </View>
    {(source && status.error) || speechError ? <Text accessibilityRole="alert" style={s.error}>{speechError || "Could not play lesson audio. Try again."}</Text> : null}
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
    {(settings?.captions || deferred) && captionsAllowedFor(exerciseType) && <Text accessibilityLabel="Audio captions" style={s.body}>Captions: {promptAudioText(content, prompt)}</Text>}
    <Modal animationType="fade" transparent statusBarTranslucent navigationBarTranslucent visible={transcriptVisible} onRequestClose={() => setTranscriptVisible(false)}>
      <View style={[styles.overlay, { paddingBottom: 24 + insets.bottom }]}><Pressable accessibilityRole="button" accessibilityLabel="Dismiss transcript" onPress={() => setTranscriptVisible(false)} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text style={styles.title}>Demo transcript</Text>
          <Text accessibilityLabel="Transcript text" style={styles.transcript} translate={false}>{transcript}</Text>
          <GardenButton label="Back to question" variant="secondary" onPress={() => setTranscriptVisible(false)} />
        </View>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  container: { marginTop: 16 },
  playerCard: { minHeight: 140, borderRadius: 20, backgroundColor: "#eaf8de", padding: 16, gap: 12 },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64 },
  headphones: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  playerCopy: { flex: 1 },
  playerTitle: { color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 15, lineHeight: 22 },
  playerCaption: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18 },
  transcriptToggle: { backgroundColor: "#ffffff", borderRadius: 12, minHeight: 32, paddingHorizontal: 12, paddingVertical: 7, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  transcriptToggleText: { color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 14, lineHeight: 18, flex: 1 },
  overlay: {
    alignItems: "center",
    backgroundColor: "rgba(32,53,43,0.28)",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  progressArea: { gap: 4, marginBottom: 6 },
  progressTrack: { justifyContent: "center", minHeight: 28 },
  progressFill: { backgroundColor: "#58cc02", borderRadius: 8, height: 8 },
  dialog: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    gap: 16,
    maxWidth: 342,
    padding: 24,
    width: "100%",
  },
  title: {
    color: "#20352b",
    fontFamily: "Nunito_800ExtraBold",
    fontSize: 24,
    lineHeight: 32,
    marginBottom: -8,
    fontWeight: "800",
    textAlign: "left",
  },
  transcript: {
    color: "#20352b",
    fontFamily: "Nunito_400Regular",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "left",
  },
});
