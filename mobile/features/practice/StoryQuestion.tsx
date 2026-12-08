import { useState } from "react";
import { View } from "react-native";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";
import { practiceApi } from "./practice.service";
import type { ComprehensionResult, Story } from "./practice.types";
import type { Comprehension, Paragraph } from "./reading";
import { ActionState, Button, Card, Choice, s, useAction } from "./practice-ui";

export function StoryQuestion({ story, question, paragraphs, canSubmit }: {
  story: Story; question: Comprehension; paragraphs: Paragraph[]; canSubmit: boolean;
}) {
  const [answer, setAnswer] = useState("");
  const [evidence, setEvidence] = useState("");
  const [result, setResult] = useState<ComprehensionResult | null>(null);
  const action = useAction();
  const graded = story.gradedQuestions?.includes(question.sourceIndex);
  return <Card>
    <Text style={s.cardTitle} translate={false}>{question.question}</Text>
    <View style={{ alignSelf: "center", height: 18, width: 2, backgroundColor: "#58A535" }} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {question.options.map((label, index) => {
        const id = String(question.optionIndices[index]);
        return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: answer === id, disabled: action.busy }}
          disabled={action.busy} onPress={() => {
            if (answer !== id) { setAnswer(id); setEvidence(""); setResult(null); }
          }} style={{ flexGrow: 1, flexBasis: 120, minHeight: 56, justifyContent: "center", borderRadius: 14, padding: 12,
            borderWidth: 1, borderColor: answer === id ? "#58A535" : "#CBDCC7", backgroundColor: answer === id ? "#EAF8DE" : "white" }}>
          <Text style={s.label} translate={false}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {answer !== "" && <>
      <Text style={s.label}>Find the sentence that proves your choice</Text>
      <Choice value={evidence} disabled={action.busy}
        options={paragraphs.map(p => ({ id: String(p.sourceIndex), label: p.text, translate: false }))}
        onChange={value => { setEvidence(value); setResult(null); }} />
    </>}
    {evidence !== "" && (graded ? <>
      <Button label={canSubmit ? "Check answer and evidence" : "Sign in and connect to check this answer"}
        disabled={!canSubmit || action.busy || result !== null}
        onPress={() => void action.run(async () => {
          setResult(await practiceApi.checkComprehension(story.id, story.contentVersion, question.sourceIndex, Number(answer), Number(evidence)));
        }, "")} />
      {result && <>
        <Text style={s.label}>{result.answerCorrect ? "Correct answer" : "Review your answer"}</Text>
        <Text style={s.label}>{result.evidenceCorrect ? "Correct evidence" : "Review your evidence"}</Text>
        <Text style={s.body} translate={false}>{result.explanation}</Text>
      </>}
    </> : <Text style={s.caption}>Reflection only. Reread the selected passage and explain your choice.</Text>)}
    <ActionState action={action} />
  </Card>;
}
