import { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { ApiError } from "../../services/api";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";
import { ActionState, Button, Card, Choice, garden, s, useAction } from "./practice-ui";
import { practiceApi } from "./practice.service";
import type { AssessmentResult } from "./practice.types";
import type { Comprehension, Paragraph } from "./reading";

type Props = {
  storyId: string;
  version?: number;
  question: Comprehension;
  paragraphs: Paragraph[];
  online: boolean;
  reload: () => void;
};

export function ComprehensionBranch({ storyId, version, question, paragraphs, online, reload }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / Math.max(1, fontScale) < 320;
  const [option, setOption] = useState("");
  const [paragraph, setParagraph] = useState("");
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [stale, setStale] = useState(false);
  const action = useAction();
  const check = () => void action.run(async () => {
    if (!online || !version || !option || !paragraph) return;
    try {
      setResult(await practiceApi.checkReading(storyId, version, question.index, Number(option), Number(paragraph)));
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "CONTENT_VERSION_MISMATCH") setStale(true);
      throw cause;
    }
  }, "");
  return <Card>
    <View style={styles.question}><Text style={s.cardTitle} translate={false}>{question.question}</Text></View>
    <View style={styles.stem} />
    <View style={[styles.branches, stacked && styles.stacked]}>
      {question.options.map((label, index) => {
        const id = String(question.optionIndices[index]);
        return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: option === id, disabled: action.busy }}
          disabled={action.busy} style={[styles.branch, !stacked && styles.column, option === id && styles.selected]}
          onPress={() => { setOption(id); setParagraph(""); setResult(null); }}>
          <Text style={s.label} translate={false}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {!!option && <View>
      <Text style={s.label}>Find the sentence that proves your choice</Text>
      <Choice disabled={action.busy} value={paragraph} options={paragraphs.map(p => ({ id: String(p.index), label: p.text, translate: false }))}
        onChange={v => { setParagraph(v); setResult(null); }} />
      <Button primary label={online ? "Check understanding" : "Connect and sign in to check your answer"} disabled={!online || !version || !paragraph || action.busy || stale || !!result} onPress={check} />
    </View>}
    {result && <View accessibilityLiveRegion="polite">
      <Text style={s.label}>{result.answerCorrect ? "Answer correct" : "Review your answer"}</Text>
      <Text style={s.label}>{result.evidenceCorrect ? "Evidence correct" : "Review your evidence"}</Text>
      <Text style={s.body} translate={false}>{result.explanation}</Text>
    </View>}
    <ActionState action={action} />
    {stale && <Button label="Reload story" onPress={reload} />}
  </Card>;
}


const styles = StyleSheet.create({
  question: { alignSelf: "center", backgroundColor: garden.mint, padding: 16, borderRadius: 16 },
  stem: { alignSelf: "center", width: 2, height: 22, backgroundColor: garden.forest },
  branches: { flexDirection: "row", flexWrap: "wrap", gap: 10, borderTopWidth: 2, borderColor: garden.forest, paddingVertical: 12 },
  stacked: { flexDirection: "column" },
  branch: { borderWidth: 1, borderColor: garden.line, borderRadius: 16, padding: 14, minHeight: 56, justifyContent: "center" },
  column: { flexBasis: "45%", flexGrow: 1 },
  selected: { backgroundColor: garden.mint, borderColor: garden.forest },
});
