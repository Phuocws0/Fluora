import { LearningText as Text } from "../../../../components/LearningText";
import { LearningTextInput as TextInput } from "../../../../components/LearningText";
import { StyleSheet, View } from "react-native";

type Props = {
  content: unknown;
  mode?: "transcript_gap" | "dictation";
  text: string;
  onChange: (text: string) => void;
  disabled?: boolean;
  result?: { isCorrect: boolean } | null;
};

function parseTranscript(content: unknown): string {
  if (content && typeof content === "object" && "transcript" in content) {
    const raw = (content as { transcript: unknown }).transcript;
    if (typeof raw === "string") return raw;
  }
  return "";
}

export function TranscriptGapExercise({ content, mode = "transcript_gap", text, onChange, disabled = false, result = null }: Props) {
  const transcript = parseTranscript(content);

  return (
    <View style={styles.container}>
      {transcript && mode === "transcript_gap" ? (
        <View style={styles.transcriptCard}>
          <Text style={styles.transcriptEyebrow}>Complete the sentence</Text>
          <Text style={styles.transcriptText} translate={false}>{transcript}</Text>
        </View>
      ) : null}

      <Text style={styles.inputLabel}>{mode === "dictation" ? "WRITE THE SENTENCE YOU HEAR:" : "YOUR ANSWER:"}</Text>
      <TextInput
        accessibilityLabel={mode === "dictation" ? "Your dictation sentence" : "Your answer"}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!disabled}
        onChangeText={onChange}
        multiline={mode === "dictation"}
        placeholder={mode === "dictation" ? "Type the sentence you hear…" : "Type the missing word here…"}
        placeholderTextColor="#8d9d94"
        accessibilityState={{ disabled, selected: result?.isCorrect }}
        style={[styles.input, result && (result.isCorrect ? styles.inputCorrect : styles.inputIncorrect), disabled && styles.disabled]}
        value={text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 16, gap: 16 },
  transcriptCard: {
    backgroundColor: "#eaf4ff",
    borderRadius: 16,
    minHeight: 176,
    padding: 14,
    gap: 6,
  },
  transcriptEyebrow: {
    fontFamily: "Nunito_700Bold",
    color: "#286cb5",
    fontSize: 12,
    lineHeight: 18,
  },
  transcriptText: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 32,
    lineHeight: 40,
  },
  inputLabel: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    lineHeight: 18,
  },
  input: {
    fontFamily: "Nunito_700Bold",
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderRadius: 16,
    borderWidth: 1,
    color: "#20352b",
    fontSize: 16,
    lineHeight: 24,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  inputCorrect: { borderColor: "#236c19", backgroundColor: "#eaf8de" },
  inputIncorrect: { borderColor: "#c94738", backgroundColor: "#fff0ed" },
  disabled: {
    backgroundColor: "#f5f8f4",
  },
});
