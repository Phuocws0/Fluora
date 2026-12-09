import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { PreferenceModal } from "../../../components/PreferenceModal";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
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
import { DictionaryPanel } from "../DictionaryPanel";
import type { Tool } from "../practice.types";
import type { WordMapContent } from "./content";
import { ToolAsset } from "./ToolAsset";
import { useToolSession } from "./useToolSession";
import { SessionActions } from "./SessionActions";

const modes = [
  { id: "map", label: "Semantic word map" },
  { id: "sort", label: "Word sorting" },
  { id: "collocation", label: "Collocation puzzle" },
  { id: "family", label: "Word family tree" },
];
export function WordMapTool({
  tool,
  content,
  initialMode,
}: {
  tool: Tool;
  content: WordMapContent;
  initialMode?: string;
}) {
  const [mode, setMode] = useState(
    modes.some((row) => row.id === initialMode) ? initialMode! : "map",
  );
  return (
    <WordMapMode
      key={mode}
      mode={mode}
      change={setMode}
      tool={tool}
      content={content}
    />
  );
}
function WordMapMode({
  tool,
  content,
  mode,
  change,
}: {
  tool: Tool;
  content: WordMapContent;
  mode: string;
  change: (mode: string) => void;
}) {
  const state = useToolSession(tool, mode);
  const [groups, setGroups] = useState<Record<string, string>>({}),
    [selected, setSelected] = useState(""),
    [answer, setAnswer] = useState(""),
    [word, setWord] = useState<string | null>(null);
  const categories = Array.from(
    new Set(content.sorting.map((row) => row.category)),
  );
  const next =
    mode === "sort"
      ? { label: "Build a phrase", onPress: () => change("collocation") }
      : mode === "collocation"
        ? { label: "Grow a word family", onPress: () => change("family") }
        : mode === "map"
          ? {
              label: "See review dates",
              onPress: () =>
                router.push({
                  pathname: "/practice/[section]",
                  params: { section: "review" },
                }),
            }
          : { label: "Return to Explore", onPress: () => router.back() };
  return (
    <PracticePage
      title={modes.find((row) => row.id === mode)!.label}
      action={next}
    >
      <GardenSubtitle>
        {mode === "map"
          ? "Connect new words to a familiar idea."
          : mode === "sort"
            ? "Select a word, then place it in the right category."
            : mode === "family"
              ? "See how one root becomes many words."
              : "Learn words that naturally pair."}
      </GardenSubtitle>
      <Choice
        value={mode}
        options={modes}
        disabled={state.action.busy}
        onChange={change}
      />
      {mode === "map" && (
        <>
          <Section>CONNECT THE IDEAS</Section>
          <View
            style={{ minHeight: 450, marginVertical: 12, alignItems: "center" }}
          >
            <View
              style={{
                position: "absolute",
                left: "50%",
                top: 20,
                bottom: 20,
                width: 2,
                backgroundColor: garden.line,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: 30,
                right: 30,
                top: 218,
                height: 2,
                backgroundColor: garden.line,
              }}
            />
            <View
              style={{ width: "100%", alignItems: "center", marginTop: 12 }}
            >
              <MapWord
                word={content.relations[0]}
                kind="blue"
                onPress={() => setWord(content.relations[0])}
              />
            </View>
            <View
              style={{
                width: "100%",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginVertical: 34,
              }}
            >
              <MapWord
                word={content.relations[1]}
                kind="mint"
                onPress={() => setWord(content.relations[1])}
              />
              <MapWord
                word={content.root}
                kind="center"
                onPress={() => setWord(content.root)}
              />
              <MapWord
                word={content.relations[2]}
                kind="blue"
                onPress={() => setWord(content.relations[2])}
              />
            </View>
            <MapWord
              word={content.relations[3]}
              kind="mint"
              onPress={() => setWord(content.relations[3])}
            />
          </View>
          <Text style={s.caption}>
            Curated word relationships. Tap a node for meaning; this is not a
            mastery score.
          </Text>
          <Button
            label="Save reference visit"
            onPress={() => state.save({})}
            disabled={state.action.busy}
          />
          <Button
            label="Open category sorting"
            onPress={() => change("sort")}
          />
        </>
      )}
      {mode === "sort" && (
        <>
          <Section>SORT BY MEANING</Section>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {categories.map((category, index) => (
              <Pressable
                key={category}
                accessibilityRole="button"
                accessibilityLabel={`Place selected word in ${category}`}
                disabled={!selected || state.action.busy}
                onPress={() => {
                  setGroups((current) => ({
                    ...current,
                    [selected]: category,
                  }));
                  setSelected("");
                  state.invalidate();
                }}
                style={{
                  flex: 1,
                  minHeight: 245,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: garden.line,
                  padding: 16,
                  backgroundColor: index % 2 ? garden.blue : garden.mint,
                }}
              >
                <Text style={s.cardTitle} translate={false}>
                  {category}
                </Text>
                <View
                  style={{
                    height: 2,
                    backgroundColor: garden.line,
                    marginVertical: 16,
                  }}
                />
                {content.sorting
                  .filter((row) => groups[row.word] === category)
                  .map((row) => (
                    <Text key={row.word} style={s.body} translate={false}>
                      {row.word}
                    </Text>
                  ))}
              </Pressable>
            ))}
          </View>
          <View style={s.wrap}>
            {content.sorting.map((row) => (
              <Pressable
                key={row.word}
                accessibilityRole="button"
                accessibilityState={{ selected: selected === row.word }}
                disabled={state.action.busy}
                onPress={() => setSelected(row.word)}
                style={{
                  flexBasis: "46%",
                  flexGrow: 1,
                  borderWidth: selected === row.word ? 2 : 1,
                  borderColor: garden.forest,
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: garden.mint,
                }}
              >
                <Text style={s.label} translate={false}>
                  {row.word}
                  {groups[row.word] ? ` · ${groups[row.word]}` : ""}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.caption}>
            {selected
              ? `Place “${selected}” into a category above.`
              : "Select a word below the bins. Tap a word again to move it."}
          </Text>
          <Button
            label="Check and save categories"
            disabled={
              state.action.busy ||
              content.sorting.some((row) => !groups[row.word])
            }
            onPress={() => state.save({ groups })}
          />
        </>
      )}
      {mode === "collocation" && (
        <>
          <Section>WORDS THAT GO TOGETHER</Section>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 16,
              minHeight: 100,
            }}
          >
            <Text style={[s.cardTitle, { fontSize: 27 }]} translate={false}>
              {content.collocation.stem} +
            </Text>
            <View
              style={{
                flex: 1,
                padding: 16,
                borderRadius: 10,
                minHeight: 45,
                backgroundColor: "#F7FAF5",
              }}
            >
              <Text style={s.label} translate={false}>
                {answer || "…"}
              </Text>
            </View>
          </View>
          <Text style={s.body}>Complete the natural phrase.</Text>
          {content.collocation.choices.map((choice) => (
            <Pressable
              key={choice}
              accessibilityRole="button"
              accessibilityState={{ selected: choice === answer }}
              disabled={state.action.busy}
              onPress={() => {
                setAnswer(choice);
                state.invalidate();
              }}
              style={{
                borderRadius: 18,
                borderWidth: 1,
                borderColor: garden.line,
                minHeight: 67,
                padding: 16,
                backgroundColor: choice === answer ? garden.mint : "white",
                marginVertical: 8,
              }}
            >
              <Text style={s.cardTitle} translate={false}>
                {choice}
              </Text>
            </Pressable>
          ))}
          <Button
            label="Check and save my phrase"
            disabled={!answer || state.action.busy}
            onPress={() => state.save({ answer })}
          />
        </>
      )}
      {mode === "family" && (
        <>
          <Section>GROW A WORD FAMILY</Section>
          <Pressable
            accessibilityRole="button"
            onPress={() => setWord(content.family[0].word)}
            style={{
              alignSelf: "center",
              borderRadius: 16,
              backgroundColor: garden.green,
              padding: 12,
              minWidth: 142,
            }}
          >
            <Text style={[s.label, { textAlign: "center" }]} translate={false}>
              {content.family[0].word} · {content.family[0].kind}
            </Text>
          </Pressable>
          <View
            style={{
              height: 44,
              width: 2,
              alignSelf: "center",
              backgroundColor: garden.forest,
            }}
          />
          <View
            style={{
              flexDirection: "row",
              borderTopWidth: 2,
              borderTopColor: garden.forest,
              marginHorizontal: 16,
              gap: 6,
            }}
          >
            {content.family.slice(1).map((row) => (
              <View key={row.word} style={{ flex: 1, alignItems: "center" }}>
                <View
                  style={{
                    width: 2,
                    height: 55,
                    backgroundColor: garden.forest,
                  }}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setWord(row.word)}
                  style={{
                    alignSelf: "stretch",
                    padding: 10,
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: garden.line,
                    minHeight: 142,
                    backgroundColor:
                      row.kind === "adjective" ? garden.mint : "white",
                  }}
                >
                  <Text style={s.cardTitle} translate={false}>
                    {row.word}
                  </Text>
                  <Text style={s.caption} translate={false}>
                    {row.kind}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
          <Text
            style={[
              s.caption,
              {
                textAlign: "center",
                backgroundColor: garden.mint,
                padding: 12,
                borderRadius: 16,
                marginVertical: 36,
              },
            ]}
          >
            Take action today.
          </Text>
          <Button
            label="Save reference visit"
            disabled={state.action.busy}
            onPress={() => state.save({})}
          />
        </>
      )}
      <SessionActions
        state={state}
        reset={() => {
          setGroups({});
          setSelected("");
          setAnswer("");
          setWord(null);
        }}
        restore={(input) => {
          if (
            mode === "sort" &&
            input.groups &&
            typeof input.groups === "object" &&
            !Array.isArray(input.groups)
          )
            setGroups(
              Object.fromEntries(
                Object.entries(input.groups).filter(
                  ([key, value]) =>
                    content.sorting.some((row) => row.word === key) &&
                    typeof value === "string" &&
                    categories.includes(value),
                ),
              ) as Record<string, string>,
            );
          if (mode === "collocation" && typeof input.answer === "string")
            setAnswer(input.answer);
        }}
      />
      {word && (
        <PreferenceModal visible onRequestClose={() => setWord(null)}>
          <PracticePage title="A word in context" onBack={() => setWord(null)}>
            <Button label="Back to word map" onPress={() => setWord(null)} />
            <DictionaryPanel initialWord={word} />
          </PracticePage>
        </PreferenceModal>
      )}
    </PracticePage>
  );
}
function MapWord({
  word,
  kind,
  onPress,
}: {
  word: string;
  kind: "center" | "blue" | "mint";
  onPress: () => void;
}) {
  const size = kind === "center" ? 120 : 88;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Meaning of ${word}`}
      onPress={onPress}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View style={{ position: "absolute" }}>
        <ToolAsset kind={kind} />
      </View>
      <Text
        style={[s.label, kind === "center" && { fontSize: 24 }]}
        translate={false}
      >
        {word}
      </Text>
    </Pressable>
  );
}
