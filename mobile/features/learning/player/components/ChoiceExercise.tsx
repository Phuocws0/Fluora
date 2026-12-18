import { LearningText as Text } from "../../../../components/LearningText";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { font, garden } from "../../../profile/garden-ui";
import { LocalizedPressable as Pressable } from "../../../i18n/i18n";

type Props = {
  options: Array<{ id: string; label: string; value: string; order: number }>;
  selectedOptionId: string | null;
  onSelect: (optionId: string) => void;
  disabled?: boolean;
  result?: { isCorrect: boolean; selectedOptionId: string; correctOptionId?: string } | null;
  columns?: 1 | 2;
};

export function ChoiceExercise({ options, selectedOptionId, onSelect, disabled = false, result = null, columns = 1 }: Props) {
  const { width } = useWindowDimensions();
  const sorted = [...options].sort((a, b) => a.order - b.order);

  return (
    <View style={[styles.container, columns === 2 && styles.grid]}>
      {sorted.map((option) => {
        const isSelected = selectedOptionId === option.id;
        const isCorrect = result?.correctOptionId === option.id || (result?.isCorrect && isSelected);
        const isIncorrect = result !== null && !result.isCorrect && isSelected;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, disabled }}
            disabled={disabled}
            onPress={() => onSelect(option.id)}
            accessibilityLabel={isCorrect ? `${option.label}, correct answer` : isIncorrect ? `${option.label}, your answer is incorrect` : option.label}
            style={[styles.optionCard, columns === 2 && { width: (width - 58) / 2 }, isSelected && styles.optionCardSelected, isCorrect && styles.optionCardCorrect, isIncorrect && styles.optionCardIncorrect]}
          >
            <Text style={[styles.label, columns === 2 && styles.gridLabel]} translate={false}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, marginTop: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 16 },
  gridLabel: { fontSize: 14, lineHeight: 18 },
  optionCard: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: garden.line,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
  },
  optionCardSelected: {
    backgroundColor: garden.mint,
    borderColor: garden.forest,
  },
  optionCardCorrect: { backgroundColor: "#eaf8de", borderColor: "#236c19" },
  optionCardIncorrect: { backgroundColor: "#fff0ed", borderColor: "#c94738" },
  label: {
    color: garden.ink,
    fontFamily: font.bold,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
});
