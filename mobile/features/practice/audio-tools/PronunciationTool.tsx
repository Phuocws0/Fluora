import { useCallback, useEffect, useState } from "react";
import { AppState, Image, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useAuth } from "../../auth/AuthContext";
import { useReferenceAudio } from "./useReferenceAudio";
import { SpeakingExercise } from "../../learning/player/components/SpeakingExercise";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  translateCopy,
  useAppLanguage,
} from "../../i18n/i18n";
import {
  ActionState,
  Button,
  Choice,
  GardenSubtitle,
  PracticePage,
  Section,
  garden,
  s,
  useAction,
} from "../practice-ui";
import { practiceApi } from "../practice.service";
import type { Tool } from "../practice.types";
import type { PronunciationContent } from "./audio-content";

const modes = [
  { id: "studio", label: "Record and reflect" },
  { id: "feedback", label: "Pronunciation feedback" },
  { id: "sounds", label: "Phoneme heatmap" },
  { id: "mouth", label: "Mouth guide" },
  { id: "rhythm", label: "Rhythm timeline" },
];
const groups = [
  {
    letters: "TH",
    sound: "/θ/",
    guide: "Place your tongue between your teeth and release air gently.",
  },
  {
    letters: "OU",
    sound: "/ɔː/",
    guide:
      "Round your lips for the middle vowel in the guided English reference word.",
  },
  {
    letters: "GH",
    sound: "silent",
    guide: "GH is a spelling group here, not a separate spoken phoneme.",
  },
  { letters: "T", sound: "/t/", guide: "Finish with the final consonant." },
];
const ratings = [
  { id: "65", label: "Needs practice" },
  { id: "85", label: "Getting there" },
  { id: "100", label: "Confident" },
];

export function PronunciationTool({
  tool,
  content,
  initialMode,
  reload,
}: {
  tool: Tool;
  content: PronunciationContent;
  initialMode?: string;
  reload: () => void;
}) {
  const { language } = useAppLanguage();
  const { token } = useAuth();
  const [mode, setMode] = useState(
      modes.some((mode) => mode.id === initialMode) ? initialMode! : "studio",
    ),
    [menu, setMenu] = useState(false);
  const [reflection, setReflection] = useState({ transcript: "", score: 0 });
  const [recordingUri, setRecordingUri] = useState<string | null>(null),
    [recordingBusy, setRecordingBusy] = useState(false);
  const [selected, setSelected] = useState("TH"),
    [confidence, setConfidence] = useState<Record<string, string>>({});
  const [guideOpen, setGuideOpen] = useState(false),
    [rate, setRate] = useState("1"),
    [saved, setSaved] = useState("");
  const speech = useReferenceAudio(),
    action = useAction();
  const change = (value: string) => {
    speech.stop();
    action.reset();
    setMode(value);
    setMenu(false);
    setGuideOpen(false);
  };
  const saveReflection = (score: number, text: string, serverMode: string) =>
    void action.run(async () => {
      if (!token || !tool.contentVersion)
        throw new Error("Sign in and reload this tool before saving.");
      const response = await practiceApi.saveToolSession(
        tool.id,
        tool.contentVersion,
        { mode: serverMode, score, text },
        token,
      );
      setSaved(response.session.id);
    }, "Self-assessment saved to your account. Audio stays on this device.");
  const guide = groups.find((group) => group.letters === selected)!;
  const primary =
    mode === "sounds"
      ? { label: "Open /θ/ mouth guide", onPress: () => change("mouth") }
      : mode === "mouth"
        ? { label: "Try the rhythm", onPress: () => change("rhythm") }
        : mode === "rhythm"
          ? { label: "Review speaking", onPress: () => change("studio") }
          : mode === "studio"
            ? {
                label: "Review my reflection",
                onPress: () => change("feedback"),
                disabled: !reflection.score,
              }
            : {
                label: "Practice the highlighted sound",
                onPress: () => change("sounds"),
              };
  return (
    <PracticePage
      title={modes.find((item) => item.id === mode)!.label}
      action={{
        ...primary,
        disabled: primary.disabled || recordingBusy || action.busy,
      }}
    >
      <GardenSubtitle>
        {mode === "studio"
          ? "Record, listen back and choose your own rating."
          : mode === "sounds"
            ? "Choose the exact sound to practice. Ratings are your own reflection."
            : mode === "mouth"
              ? "See how a tricky sound is formed."
              : mode === "rhythm"
                ? "Practice natural stress and pacing."
                : "Reflect on your own recording. No automatic speech scorer is connected."}
      </GardenSubtitle>
      <Button
        label="Choose speaking mode"
        disabled={action.busy || recordingBusy}
        onPress={() => setMenu(!menu)}
      />
      {menu && (
        <Choice
          value={mode}
          options={modes}
          onChange={change}
          disabled={action.busy || recordingBusy}
        />
      )}
      <View style={{ display: mode === "studio" ? "flex" : "none" }}>
        <SpeakingExercise
          requireRecording
          modelLanguage={content.audio.language}
          modelAudio={speech}
          disabled={mode !== "studio" || action.busy}
          onRecordingReady={setRecordingUri}
          onRecordingBusy={setRecordingBusy}
          content={{ suggestedPhrase: content.phrase }}
          prompt="Practice aloud"
          transcript={reflection.transcript}
          score={reflection.score}
          onChange={(value) => {
            setReflection(value);
            setSaved("");
          }}
        />
        <Button
          label="Save my self-assessment"
          disabled={!reflection.score || action.busy || Boolean(saved)}
          onPress={() =>
            saveReflection(reflection.score, reflection.transcript, "studio")
          }
        />
      </View>
      {mode === "feedback" && (
        <>
          <Section>YOUR VOICE & MODEL</Section>
          <View
            style={{
              backgroundColor: garden.mint,
              borderRadius: 20,
              padding: 20,
              minHeight: 150,
            }}
          >
            <Text style={[s.cardTitle, { fontSize: 32, lineHeight: 40 }]}>
              {reflection.score ? `${reflection.score} / 100` : "Not assessed"}
            </Text>
            <Text style={s.label}>Your selected self-rating</Text>
            <Text style={s.body} translate={false}>
              {reflection.transcript || content.phrase}
            </Text>
            <Text style={s.caption}>
              No clarity score, audio transcription or waveform comparison is
              inferred from your voice.
            </Text>
          </View>
          {!reflection.score && (
            <Button
              label="Record a phrase first"
              onPress={() => change("studio")}
            />
          )}
          {recordingUri && (
            <RecordingComparison
              uri={recordingUri}
              phrase={content.phrase}
              language={content.audio.language}
            />
          )}
          <Section>SOUND-BY-SOUND GUIDANCE</Section>
          <Button
            label={guideOpen ? "Hide guided examples" : "Open guided examples"}
            onPress={() => setGuideOpen(!guideOpen)}
          />
          {guideOpen && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {content.phonemes.map((phoneme) => (
                <View
                  key={phoneme.sound}
                  style={{
                    minWidth: 130,
                    flex: 1,
                    borderRadius: 18,
                    padding: 16,
                    backgroundColor: garden.blue,
                  }}
                >
                  <Text style={s.cardTitle} translate={false}>
                    {phoneme.sound} · {phoneme.word}
                  </Text>
                  <Text style={s.body} translate={false}>
                    {phoneme.guidance}
                  </Text>
                  <Button
                    label="Listen to guided word"
                    onPress={() =>
                      speech.speak(phoneme.word, {
                        language: content.audio.language,
                      })
                    }
                  />
                </View>
              ))}
            </View>
          )}
          <Text style={s.caption}>
            Examples are curated coaching, not measured feedback for your
            recording.
          </Text>
        </>
      )}
      {mode === "sounds" && (
        <>
          <Section>PRONUNCIATION DETAIL · SELF-ASSESSED</Section>
          <Text
            style={[
              s.cardTitle,
              {
                fontSize: 36,
                lineHeight: 46,
                textAlign: "center",
                marginVertical: 24,
              },
            ]}
            translate={false}
          >
            {content.phonemes[0].word.toUpperCase()}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {groups.map((group) => (
              <Pressable
                key={group.letters}
                accessibilityRole="button"
                accessibilityState={{ selected: selected === group.letters }}
                disabled={action.busy}
                onPress={() => {
                  setSelected(group.letters);
                  setSaved("");
                  action.reset();
                }}
                style={{
                  flexGrow: 1,
                  minWidth: 64,
                  minHeight: 88,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 14,
                  borderWidth: selected === group.letters ? 2 : 0,
                  borderColor: garden.forest,
                  backgroundColor:
                    confidence[group.letters] === "100"
                      ? garden.green
                      : confidence[group.letters] === "65"
                        ? "#FFB84D"
                        : garden.mint,
                }}
              >
                <Text style={s.cardTitle} translate={false}>
                  {group.letters}
                </Text>
                <Text style={s.caption}>
                  {confidence[group.letters] ? "Self-rated" : "Unrated"}
                </Text>
              </Pressable>
            ))}
          </View>
          <View
            style={{
              backgroundColor: "#FFF0EF",
              borderRadius: 18,
              padding: 16,
              marginVertical: 16,
            }}
          >
            <Text style={s.cardTitle} translate={false}>
              {guide.letters} · {guide.sound}
            </Text>
            <Text style={s.body} translate={false}>
              {guide.guide}
            </Text>
          </View>
          <Choice
            value={confidence[selected] ?? ""}
            options={ratings}
            disabled={action.busy}
            onChange={(value) => {
              setConfidence((current) => ({ ...current, [selected]: value }));
              setSaved("");
              action.reset();
            }}
          />
          <Button
            label="Save selected self-rating"
            disabled={!confidence[selected] || action.busy || Boolean(saved)}
            onPress={() =>
              saveReflection(
                Number(confidence[selected]),
                `${content.phonemes[0].word} · ${selected} (${guide.sound})`,
                "sounds",
              )
            }
          />
          <Section>YOUR RATINGS BY SPELLING GROUP</Section>
          {groups.map((group) => (
            <View key={group.letters} style={{ marginVertical: 6 }}>
              <Text style={s.caption} translate={false}>
                {group.letters}:{" "}
                {confidence[group.letters]
                  ? ratings.find(
                      (rating) => rating.id === confidence[group.letters],
                    )!.label
                  : "Not rated"}
              </Text>
              <View
                style={{
                  height: 10,
                  backgroundColor: garden.mint,
                  borderRadius: 5,
                }}
              >
                <View
                  style={{
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: garden.green,
                    width: `${confidence[group.letters] ? Number(confidence[group.letters]) : 0}%`,
                  }}
                />
              </View>
            </View>
          ))}
          <Text style={s.caption}>
            These bars represent selected self-ratings, not acoustic accuracy.
            GH is silent in thought.
          </Text>
        </>
      )}
      {mode === "mouth" && (
        <>
          <Section>HOW TO SHAPE THE SOUND</Section>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Listen to the mouth-guide example"
            onPress={() =>
              speech.speak(content.phonemes[0].word, {
                language: content.audio.language,
              })
            }
          >
            <Image
              accessibilityLabel={translateCopy("Mouth guide: tongue between the teeth for theta", language)}
              source={require("../../../assets/practice-mouth-guide.png")}
              style={{
                width: "100%",
                aspectRatio: 342 / 285,
                marginVertical: 16,
              }}
              resizeMode="contain"
            />
          </Pressable>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20 }}>
            {[
              { title: "1 · Tongue", detail: "Between your teeth" },
              { title: "2 · Air", detail: "Release gently" },
            ].map((step) => (
              <View
                key={step.title}
                style={{
                  flex: 1,
                  minWidth: 130,
                  minHeight: 90,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: garden.line,
                  padding: 16,
                }}
              >
                <Text style={s.cardTitle}>{step.title}</Text>
                <Text style={s.caption}>{step.detail}</Text>
              </View>
            ))}
          </View>
          <Text style={s.caption}>
            Guided reference · {content.phonemes[0].guidance}
          </Text>
        </>
      )}
      {mode === "rhythm" && (
        <>
          <Section>FOLLOW THE RHYTHM · GUIDED EXAMPLE</Section>
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              alignItems: "flex-end",
              minHeight: 240,
              paddingTop: 30,
              paddingBottom: 20,
              borderBottomWidth: 3,
              borderBottomColor: garden.forest,
            }}
          >
            {content.rhythm
              .flatMap((segment) =>
                segment.text
                  .split(" ")
                  .map((text) => ({ text, stressed: segment.stressed })),
              )
              .map((beat, index) => (
                <View
                  key={index}
                  style={{ flex: 1, alignItems: "center", gap: 16 }}
                >
                  <View
                    style={{
                      width: "100%",
                      height:
                        [31.5, 68.25, 105, 52.5, 84][index] ??
                        (beat.stressed ? 105 : 52.5),
                      backgroundColor: beat.stressed
                        ? garden.green
                        : garden.mint,
                      borderRadius: 8,
                    }}
                  />
                  <Text style={s.label} translate={false}>
                    {beat.text}
                  </Text>
                </View>
              ))}
          </View>
          <Text style={s.caption}>
            Bar heights illustrate the curated stress pattern. They are not
            measured timing or a waveform of your recording.
          </Text>
          <Choice
            value={rate}
            options={[
              { id: "0.75", label: "Slow" },
              { id: "1", label: "Natural" },
            ]}
            onChange={(value) => {
              speech.stop();
              setRate(value);
            }}
          />
          <Button
            label="Play / repeat guided phrase"
            onPress={() =>
              speech.speak(content.phrase, {
                language: content.audio.language,
                rate: Number(rate),
              })
            }
          />
        </>
      )}
      <Button
        label="Stop model voice"
        disabled={!speech.isSpeaking}
        onPress={speech.stop}
      />
      {!!speech.error && <Text style={s.error}>{speech.error}</Text>}
      <ActionState action={action} />
      {speech.error && <Text accessibilityRole="alert" style={s.error}>{speech.error}</Text>}
      {action.error && (
        <Button
          label="Reload reference content"
          onPress={reload}
          disabled={action.busy || recordingBusy}
        />
      )}
      <Text style={s.caption}>
        Audio stays on this device for this session. Save sends only your chosen
        self-rating and practice phrase to your account.
      </Text>
    </PracticePage>
  );
}

function RecordingComparison({
  uri,
  phrase,
  language,
}: {
  uri: string;
  phrase: string;
  language: string;
}) {
  const player = useAudioPlayer(uri),
    status = useAudioPlayerStatus(player),
    speech = useReferenceAudio();
  const [error, setError] = useState("");
  useFocusEffect(
    useCallback(
      () => () => {
        try {
          player.pause();
        } catch {
          /* Native cleanup may have released it. */
        }
      },
      [player],
    ),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") player.pause();
    });
    return () => subscription.remove();
  }, [player]);
  return (
    <View
      style={{
        borderRadius: 18,
        padding: 16,
        backgroundColor: garden.blue,
        marginVertical: 16,
      }}
    >
      <Text style={s.label}>YOUR RECORDING & DEVICE MODEL</Text>
      <Text style={s.caption}>
        {status.isLoaded
          ? `${status.currentTime.toFixed(1)} / ${status.duration.toFixed(1)} seconds`
          : "Loading local recording…"}
      </Text>
      <Button
        label="Play my recording"
        disabled={!status.isLoaded}
        onPress={() => {
          speech.stop();
          void player
            .seekTo(0)
            .then(() => {
              player.play();
              setError("");
            })
            .catch(() =>
              setError(
                "Could not play your recording. Return to the studio and record again.",
              ),
            );
        }}
      />
      <Button
        label="Listen to model phrase"
        onPress={() => {
          player.pause();
          speech.speak(phrase, { language });
        }}
      />
      <Button
        label="Stop both"
        onPress={() => {
          player.pause();
          speech.stop();
        }}
      />
      {!!(error || speech.error) && (
        <Text style={s.error}>{error || speech.error}</Text>
      )}
    </View>
  );
}
