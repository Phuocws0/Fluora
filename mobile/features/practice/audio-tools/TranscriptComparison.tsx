import { View } from "react-native";
import { PreferenceModal } from "../../../components/PreferenceModal";
import { LocalizedText as Text } from "../../i18n/i18n";
import { Button, garden, PracticePage, s } from "../practice-ui";
import type { ToolSession } from "../practice.types";

export function TranscriptComparison({
  session,
  close,
}: {
  session: ToolSession;
  close: () => void;
}) {
  const changes =
    session.result.comparison?.filter((row) => row.status !== "match") ?? [];
  return (
    <PreferenceModal visible animationType="slide" onRequestClose={close}>
      <PracticePage
        title="Compare your transcript"
        onBack={close}
        action={{ label: "Back to dictation", onPress: close }}
      >
        <View
          style={{
            backgroundColor: "#F7FAF5",
            borderRadius: 16,
            padding: 16,
            marginVertical: 10,
          }}
        >
          <Text style={s.label}>YOU WROTE</Text>
          <Text style={s.body} translate={false}>
            {String(session.input.text ?? "")}
          </Text>
        </View>
        <View
          style={{
            backgroundColor: garden.mint,
            borderRadius: 16,
            padding: 16,
            marginVertical: 10,
          }}
        >
          <Text style={s.label}>AUDIO TRANSCRIPT</Text>
          <Text style={s.body} translate={false}>
          {typeof session.result.expected === "string" ? session.result.expected : ""}
          </Text>
        </View>
        <Text style={s.cardTitle}>
          {session.result.correct
            ? "The whole transcript matches"
            : `${changes.length} word changes to revisit`}
        </Text>
        <Text style={s.caption}>
          Word comparison ignores capitalization and punctuation. This compares
          text with the curated transcript; it does not grade pronunciation.
        </Text>
        {session.result.comparison?.map((row, index) => (
          <View
            key={index}
            style={{
              backgroundColor: row.status === "match" ? garden.mint : "#FFF0EF",
              borderRadius: 12,
              padding: 12,
              marginVertical: 4,
            }}
          >
            <Text style={s.label}>{row.status}</Text>
            <Text style={s.body} translate={false}>
              {row.actual ?? "∅"} → {row.expected ?? "∅"}
            </Text>
          </View>
        ))}
        <Text style={s.caption}>
          Saved to your account · Curated transcript comparison
        </Text>
        <Button label="Back to dictation" onPress={close} />
      </PracticePage>
    </PreferenceModal>
  );
}
