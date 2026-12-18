import { StyleSheet, View } from "react-native";
import { LearningText as Text } from "../../../../components/LearningText";
import { LocalizedPressable as Pressable } from "../../../i18n/i18n";
import { font, garden } from "../../../shared/garden-tokens";
import type { ExerciseAnswerResult } from "../../../../types/learning";

export function LessonAnswerFeedback({ result, correctLabel, index, total, onRetry }: {
  result: ExerciseAnswerResult;
  correctLabel?: string;
  index: number;
  total: number;
  onRetry: () => void;
}) {
  return <View>
    <Text style={[styles.title, !result.isCorrect && styles.red]}>{result.isCorrect ? "That's correct!" : "Let's try that again"}</Text>
    <Text style={styles.subtitle}>{!result.isCorrect && correctLabel ? <><Text>Correct answer:</Text>{" "}<Text translate={false}>{correctLabel}</Text></> : result.feedback}</Text>
    <View style={[styles.panel, !result.isCorrect && styles.rose]}>
      <Text style={[styles.panelTitle, !result.isCorrect && styles.red]}>{result.isCorrect ? "✓  Great job!" : "↻  Let's learn from this"}</Text>
    </View>
    {result.explanation && <View style={styles.tip}>
      {result.isCorrect && <Text style={styles.body}>Quick tip</Text>}
      <Text style={styles.body}>{result.explanation}</Text>
    </View>}
    <Text style={[styles.body, styles.summary]}>{result.isCorrect ? `Exercise ${index + 1} of ${total}` : "Every mistake is a chance to learn."}</Text>
    {!result.isCorrect && <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}><Text style={styles.retryCopy}>Try again</Text></Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  title: { fontFamily: font.heavy, fontSize: 24, lineHeight: 32, color: garden.ink },
  subtitle: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: garden.muted, marginTop: 16 },
  panel: { minHeight: 160, borderRadius: 24, backgroundColor: garden.mint, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 0, justifyContent: "center", marginTop: 16 },
  panelTitle: { fontFamily: font.heavy, fontSize: 24, lineHeight: 32, color: garden.forest },
  rose: { backgroundColor: "#fff0ef" },
  red: { color: "#c54242" },
  tip: { marginTop: 16 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: garden.muted },
  summary: { marginTop: 16 },
  retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 12, borderRadius: 16, backgroundColor: garden.mint, marginTop: 16 },
  retryCopy: { fontFamily: font.bold, fontSize: 14, lineHeight: 20, color: garden.forest },
});
