import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "../../services/api";
import { LocalizedText as Text } from "../i18n/i18n";
import { ActionState, Button, Card, Choice, s, useAction } from "./practice-ui";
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
    <Text style={s.cardTitle} translate={false}>{question.question}</Text>
    <Choice disabled={action.busy} value={option} options={question.options.map((label, i) => ({ id: String(question.optionIndices[i]), label, translate: false }))}
      onChange={v => { setOption(v); setParagraph(""); setResult(null); }} />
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
