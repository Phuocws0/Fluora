import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../../auth/AuthContext";
import { useSpeechPrompt } from "../../learning/audio/useSpeechPrompt";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "../../i18n/i18n";
import {
  ActionState,
  Button,
  Choice,
  Field,
  GardenSubtitle,
  PracticePage,
  Section,
  garden,
  s,
  useAction,
} from "../practice-ui";
import { practiceApi } from "../practice.service";
import type { Tool, ToolSession } from "../practice.types";
import type { ListeningContent } from "./audio-content";
import { AudioAsset } from "./AudioAsset";
import { SpeechControls } from "./SpeechControls";
import { TranscriptComparison } from "./TranscriptComparison";

const modes = [
  { id: "pairs", label: "Minimal pairs" },
  { id: "dictation", label: "Full-sentence dictation" },
  { id: "gap", label: "Transcript gap" },
  { id: "playback", label: "Playback controls" },
  { id: "conversation", label: "Conversation soundscape" },
];
export function ListeningTool({
  tool,
  content,
  initialMode,
  reload,
}: {
  tool: Tool;
  content: ListeningContent;
  initialMode?: string;
  reload: () => void;
}) {
  const [mode, setMode] = useState(
    modes.some((mode) => mode.id === initialMode) ? initialMode! : "pairs",
  );
  const [menu, setMenu] = useState(false);
  const change = (value: string) => {
    setMode(value);
    setMenu(false);
  };
  // Each mode owns its audio, inputs and feedback. Unmounting stops playback.
  return (
    <ListeningMode
      key={mode}
      mode={mode}
      tool={tool}
      content={content}
      change={change}
      menu={menu}
      setMenu={setMenu}
      reload={reload}
    />
  );
}

function ListeningMode({
  mode,
  tool,
  content,
  change,
  menu,
  setMenu,
  reload,
}: {
  mode: string;
  tool: Tool;
  content: ListeningContent;
  change: (value: string) => void;
  menu: boolean;
  setMenu: (value: boolean) => void;
  reload: () => void;
}) {
  const { token } = useAuth();
  const speech = useSpeechPrompt(),
    action = useAction();
  const [rate, setRate] = useState(
      String(content.audio.rates.includes(1) ? 1 : content.audio.rates[0]),
    ),
    [captions, setCaptions] = useState(false),
    [pauses, setPauses] = useState(false);
  const [answer, setAnswer] = useState(""),
    [target, setTarget] = useState<string | null>(null),
    [playingText, setPlayingText] = useState("");
  const [session, setSession] = useState<ToolSession | null>(null),
    [comparison, setComparison] = useState(false);
  const say = (text: string) => {
    setPlayingText(text);
    speech.speak(text, {
      language: content.audio.language,
      rate: Number(rate),
      pauseMs: pauses ? 800 : 0,
    });
  };
  const replay = () => {
    if (mode === "pairs") {
      if (target) say(target);
      else challenge();
    } else
      say(
        mode === "conversation"
          ? content.conversation.map((row) => row.text).join(" ")
          : content.transcript,
      );
  };
  const challenge = () => {
    action.reset();
    const word =
      content.pairs[Math.floor(Math.random() * content.pairs.length)].word;
    setTarget(word);
    setAnswer("");
    setSession(null);
    say(word);
  };
  const submit = () =>
    void action.run(async () => {
      if (!tool.contentVersion || !token)
        throw new Error("Reload the tool and sign in before saving.");
      const input =
        mode === "pairs"
          ? { mode, word: target, answer }
          : { mode, text: answer };
      const result = await practiceApi.saveToolSession(
        tool.id,
        tool.contentVersion,
        input,
        token,
      );
      setSession(result.session);
      speech.stop();
      if (mode === "dictation" || mode === "gap") setComparison(true);
    }, "Practice result saved to your account.");
  const isText = mode === "dictation" || mode === "gap";
  const next =
    mode === "pairs"
      ? () => change("dictation")
      : mode === "playback"
        ? () => change("conversation")
        : mode === "conversation"
          ? () => router.back()
          : submit;
  return (
    <PracticePage
      title={
        mode === "dictation"
          ? "Write what you hear"
          : modes.find((row) => row.id === mode)!.label
      }
      action={{
        label:
          mode === "pairs"
            ? "Fill the transcript"
            : mode === "playback"
              ? "Follow speakers"
              : mode === "conversation"
                ? "Return to Explore"
                : "Compare my transcript",
        onPress: next,
        disabled: isText && (action.busy || !answer.trim()),
      }}
    >
      <GardenSubtitle>
        {mode === "pairs"
          ? "Notice the difference between similar vowels."
          : mode === "dictation"
            ? "A full-sentence dictation with no word bank."
            : mode === "gap"
              ? "Fill the missing word. This is separate from whole-sentence dictation."
              : mode === "conversation"
                ? "Track voices in a short exchange."
                : "Slow speech without losing clarity."}
      </GardenSubtitle>
      <Button
        label="Choose listening mode"
        disabled={action.busy}
        onPress={() => setMenu(!menu)}
      />
      {menu && (
        <Choice
          value={mode}
          options={modes}
          onChange={change}
          disabled={action.busy}
        />
      )}
      {mode === "pairs" && (
        <>
          <Section>HEAR THE DIFFERENCE</Section>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20 }}>
            {content.pairs.map((pair, index) => (
              <Pressable
                key={pair.word}
                accessibilityRole="button"
                accessibilityLabel={`Listen to ${pair.word}`}
                onPress={() => say(pair.word)}
                style={{
                  minHeight: 220,
                  minWidth: 130,
                  flex: 1,
                  borderWidth: 1,
                  borderColor: garden.line,
                  borderRadius: 18,
                  padding: 16,
                  backgroundColor: index % 2 ? garden.mint : garden.blue,
                }}
              >
                <Text style={s.cardTitle} translate={false}>
                  {pair.word} {pair.phoneme}
                </Text>
                <Text style={s.caption}>Listen · compare the vowel</Text>
                <View style={{ alignSelf: "center", marginTop: 58 }}>
                  <AudioAsset kind={index % 2 ? "b" : "a"} />
                  <View style={{ position: "absolute", top: 12, left: 12 }}>
                    <AudioAsset kind="headphones" />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
          <Button
            label={target ? "Play a new challenge" : "Listen to a challenge"}
            disabled={action.busy}
            onPress={challenge}
          />
          <Text style={s.cardTitle}>Which word do you hear?</Text>
          <Choice
            value={answer}
            disabled={!target || action.busy}
            onChange={(value) => {
              setAnswer(value);
              setSession(null);
              action.reset();
            }}
            options={content.pairs.map((pair) => ({
              id: pair.word,
              label: pair.word,
              translate: false,
            }))}
          />
          <Button
            label="Check my choice"
            disabled={
              !target ||
              !answer ||
              action.busy ||
              Boolean(speech.error) ||
              Boolean(session)
            }
            onPress={submit}
          />
          {session && (
            <View
              style={{
                backgroundColor: session.result.correct
                  ? garden.mint
                  : "#FFF0EF",
                borderRadius: 18,
                padding: 16,
              }}
            >
              <Text style={s.cardTitle}>
                {session.result.correct
                  ? "You matched the word"
                  : "Listen again and compare"}
              </Text>
              <Text style={s.body} translate={false}>
                {typeof session.result.expected === "string" ? session.result.expected : ""}
              </Text>
            </View>
          )}
        </>
      )}
      {mode === "conversation" && (
        <>
          <Section>FOLLOW THE CONVERSATION</Section>
          <View
            style={{
              minHeight: 200,
              backgroundColor: garden.ink,
              borderRadius: 20,
              padding: 20,
              justifyContent: "center",
            }}
          >
            <Text style={[s.cardTitle, { color: "white" }]}>
              {speech.isSpeaking
                ? "Playing device voices"
                : "Listen to the exchange"}
            </Text>
            <Text style={[s.caption, { color: "white" }]}>
              Speaker A · Speaker B
            </Text>
            <Text style={[s.caption, { color: "white" }]}>
              No recorded background track is supplied. No audio waveform is
              measured by this TTS source.
            </Text>
          </View>
          {content.conversation.map((row) => (
            <View
              key={row.speaker}
              style={{
                marginVertical: 10,
                padding: 16,
                backgroundColor:
                  row.speaker === "A" ? garden.blue : garden.mint,
                borderRadius: 18,
              }}
            >
              <Text style={s.label}>Speaker {row.speaker}</Text>
              {captions && (
                <Text style={s.body} translate={false}>
                  {row.text}
                </Text>
              )}
              <Button
                label={`Listen to speaker ${row.speaker}`}
                onPress={() => say(row.text)}
              />
            </View>
          ))}
        </>
      )}
      <SpeechControls
        speech={speech}
        rate={rate}
        rates={content.audio.rates}
        setRate={setRate}
        captions={captions}
        setCaptions={setCaptions}
        pauses={pauses}
        setPauses={setPauses}
        replay={replay}
      />
      {captions && (
        <View
          style={{
            backgroundColor: garden.blue,
            borderRadius: 16,
            padding: 16,
          }}
        >
          <Text style={s.label}>CAPTIONS REVEALED</Text>
          <Text style={s.body} translate={false}>
            {mode === "pairs"
              ? playingText
              : mode === "conversation"
                ? content.conversation
                    .map((row) => `${row.speaker}: ${row.text}`)
                    .join("\n")
                : content.transcript}
          </Text>
        </View>
      )}
      {isText && (
        <>
          <Section>YOUR TRANSCRIPT</Section>
          {mode === "gap" && (
            <Text style={s.body} translate={false}>
              {content.gapPrompt}
            </Text>
          )}
          <Field
            label={
              mode === "dictation" ? "Your full transcript" : "Missing word"
            }
            value={answer}
            editable={!action.busy}
            onChange={(value) => {
              setAnswer(value);
              setSession(null);
              action.reset();
            }}
            maxLength={1000}
            multiline
          />
          <Text style={s.caption}>
            {answer.trim() ? answer.trim().split(/\s+/).length : 0} words · Not
            saved until submitted
          </Text>
          <View
            style={{
              backgroundColor: garden.mint,
              borderRadius: 16,
              padding: 16,
            }}
          >
            <Text style={s.label}>
              {mode === "dictation"
                ? "Check the whole sentence"
                : "Check the missing word"}
            </Text>
            <Text style={s.body}>
              Compare word choice and missing words after you finish.
            </Text>
          </View>
          {session && (
            <Button
              label="Open saved comparison"
              onPress={() => setComparison(true)}
            />
          )}
        </>
      )}
      <ActionState action={action} />
      {action.error && (
        <Button
          label="Reload reference content"
          onPress={reload}
          disabled={action.busy}
        />
      )}
      {comparison && session && (
        <TranscriptComparison
          session={session}
          close={() => setComparison(false)}
        />
      )}
    </PracticePage>
  );
}
