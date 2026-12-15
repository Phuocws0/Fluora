import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useSpeechPrompt } from "../../learning/audio/useSpeechPrompt";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  translateCopy,
  useAppLanguage,
} from "../../i18n/i18n";
import {
  Button,
  Choice,
  GardenSubtitle,
  PracticePage,
  Section,
  garden,
  s,
} from "../practice-ui";
import type { Tool } from "../practice.types";
import type { GrammarContent } from "./content";
import { useToolSession } from "./useToolSession";
import { SessionActions } from "./SessionActions";

export function GrammarTool({
  tool,
  content,
  initialMode,
}: {
  tool: Tool;
  content: GrammarContent;
  initialMode?: string;
}) {
  const [mode, setMode] = useState(
    initialMode === "verbs" ? "verbs" : "reference",
  );
  return (
    <GrammarMode
      key={mode}
      tool={tool}
      content={content}
      mode={mode}
      change={setMode}
    />
  );
}
function GrammarMode({
  tool,
  content,
  mode,
  change,
}: {
  tool: Tool;
  content: GrammarContent;
  mode: string;
  change: (mode: string) => void;
}) {
  const state = useToolSession(tool, mode),
    speech = useSpeechPrompt();
  const { language } = useAppLanguage();
  const [tense, setTense] = useState("present"),
    [subject, setSubject] = useState("I"),
    [answer, setAnswer] = useState("");
  const table = content.forms[tense];
  return (
    <PracticePage
      title={
        mode === "reference"
          ? "A tense reference you can use"
          : "Make the verb agree"
      }
      action={
        mode === "reference"
          ? { label: "Open verb workbench", onPress: () => change("verbs") }
          : {
              label: "Review my mistake patterns",
              onPress: () =>
                router.push({
                  pathname: "/learning/insights",
                  params: { section: "misconceptions" },
                }),
            }
      }
    >
      <GardenSubtitle>
        {mode === "reference"
          ? "Compare form, meaning and examples in one place."
          : "Switch the tense and compare every subject."}
      </GardenSubtitle>
      <Choice
        value={mode}
        options={[
          { id: "reference", label: "Grammar matrix" },
          { id: "verbs", label: "Verb workbench" },
        ]}
        onChange={change}
        disabled={state.action.busy}
      />
      {mode === "reference" ? (
        <>
          <ScrollView
            horizontal
            contentContainerStyle={{ gap: 6 }}
            accessibilityLabel={translateCopy("Grammar comparison matrix", language)}
          >
            {content.matrix.map((row) => (
              <Pressable
                key={row.tense}
                accessibilityRole="button"
                accessibilityLabel={`Listen to ${row.example}`}
                onPress={() => speech.speak(row.example)}
                style={{ width: 110 }}
              >
                <View
                  style={{
                    borderRadius: 12,
                    backgroundColor: garden.mint,
                    padding: 10,
                    marginBottom: 10,
                  }}
                >
                  <Text style={s.label} translate={false}>
                    {row.tense}
                  </Text>
                </View>
                <View
                  style={{
                    borderRadius: 16,
                    backgroundColor: "#F7FAF5",
                    padding: 10,
                    minHeight: 220,
                    gap: 10,
                  }}
                >
                  <Text style={s.label} translate={false}>
                    {row.example}
                  </Text>
                  <Text style={s.body} translate={false}>
                    {row.meaning}
                  </Text>
                  <Text style={s.caption}>FORM</Text>
                  <Text style={s.body} translate={false}>
                    {row.form}
                  </Text>
                  <Text style={s.caption}>TIME WORD</Text>
                  <Text style={s.body} translate={false}>
                    {row.timeWord}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
          <View
            style={{
              backgroundColor: garden.mint,
              borderRadius: 16,
              padding: 16,
              marginVertical: 24,
            }}
          >
            <Text style={s.label}>Read before practicing</Text>
            <Text style={s.body}>
              Use the time word to choose the verb form. Tap an example to hear
              it.
            </Text>
          </View>
          <Button
            label="Save reference visit"
            disabled={state.action.busy}
            onPress={() => state.save({})}
          />
        </>
      ) : (
        <>
          <Choice
            value={tense}
            options={Object.keys(content.forms).map((key) => ({
              id: key,
              label: key,
            }))}
            disabled={state.action.busy}
            onChange={(value) => {
              setTense(value);
              setSubject(Object.keys(content.forms[value])[0]);
              setAnswer("");
              state.invalidate();
            }}
          />
          <Section>VERB: {content.verb.toUpperCase()}</Section>
          {Object.entries(table).map(([key, value]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`Choose subject ${key}`}
              disabled={state.action.busy}
              onPress={() => {
                setSubject(key);
                setAnswer("");
                state.invalidate();
              }}
              style={{
                flexDirection: "row",
                gap: 12,
                padding: 16,
                marginVertical: 5,
                backgroundColor: subject === key ? garden.mint : "#F7FAF5",
                borderRadius: 12,
              }}
            >
              <Text style={[s.label, { flex: 1 }]} translate={false}>
                {key}
              </Text>
              <Text style={[s.cardTitle, { flex: 1 }]} translate={false}>
                {value}
              </Text>
            </Pressable>
          ))}
          <View
            style={{
              backgroundColor: garden.mint,
              borderRadius: 16,
              padding: 16,
              marginVertical: 12,
            }}
          >
            <Text style={s.label}>Match the subject</Text>
            <Text style={s.body} translate={false}>
              {subject} ___
            </Text>
          </View>
          <Choice
            value={answer}
            options={Array.from(
              new Set(Object.values(content.forms).flatMap(Object.values)),
            ).map((value) => ({ id: value, label: value, translate: false }))}
            disabled={state.action.busy}
            onChange={(value) => {
              setAnswer(value);
              state.invalidate();
            }}
          />
          <Button
            label="Check and save my answer"
            disabled={!answer || state.action.busy}
            onPress={() => state.save({ tense, subject, answer })}
          />
        </>
      )}
      <Button
        label="Stop voice"
        disabled={!speech.isSpeaking}
        onPress={speech.stop}
      />
      {speech.error && <Text style={s.error}>{speech.error}</Text>}
      <SessionActions
        state={state}
        reset={() => {
          speech.stop();
          setTense("present");
          setSubject("I");
          setAnswer("");
        }}
        restore={(input) => {
          if (typeof input.tense === "string" && content.forms[input.tense]) {
            setTense(input.tense);
            setSubject(
              typeof input.subject === "string" &&
                input.subject in content.forms[input.tense]
                ? input.subject
                : Object.keys(content.forms[input.tense])[0],
            );
            setAnswer(typeof input.answer === "string" ? input.answer : "");
          }
        }}
      />
    </PracticePage>
  );
}
