import { LearningText as Text } from "../../../../components/LearningText";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { LocalizedPressable as Pressable } from "../../../i18n/i18n";
import { OriginalSvg } from "../../../../components/OriginalSvg";

type Props = {
  content: unknown;
  pairs: Array<{ left: string; right: string }>;
  onChange: (pairs: Array<{ left: string; right: string }>) => void;
  disabled?: boolean;
  result?: { isCorrect: boolean } | null;
};

function parseMatchingItems(content: unknown): { left: string[]; right: string[] } {
  if (content && typeof content === "object") {
    const obj = content as Record<string, unknown>;
    const left = Array.isArray(obj.leftItems)
      ? obj.leftItems.filter((i): i is string => typeof i === "string")
      : [];
    const right = Array.isArray(obj.rightItems)
      ? obj.rightItems.filter((i): i is string => typeof i === "string")
      : [];
    return { left, right };
  }
  return { left: [], right: [] };
}

const pairColors = [{ bg: "#eaf8de", border: "#236c19", text: "#20352b" }];

export function MatchingExercise({ content, pairs, onChange, disabled = false, result = null }: Props) {
  const { left: leftItems, right: rightItems } = parseMatchingItems(content);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);

  // Map each paired left item to its pair index
  const leftPairIndex = new Map<string, number>();
  const rightPairIndex = new Map<string, number>();

  pairs.forEach((pair, index) => {
    leftPairIndex.set(pair.left, index);
    rightPairIndex.set(pair.right, index);
  });

  const handleLeftPress = (left: string) => {
    if (disabled) return;
    // If already paired, unpair it
    if (leftPairIndex.has(left)) {
      onChange(pairs.filter((p) => p.left !== left));
      setSelectedLeft(null);
      return;
    }
    if (selectedLeft === left) {
      setSelectedLeft(null);
    } else {
      setSelectedLeft(left);
    }
  };

  const handleRightPress = (right: string) => {
    if (disabled) return;
    // If already paired, unpair it
    if (rightPairIndex.has(right)) {
      onChange(pairs.filter((p) => p.right !== right));
      return;
    }
    // If a left item is selected, form pair
    if (selectedLeft) {
      onChange([...pairs.filter((p) => p.left !== selectedLeft), { left: selectedLeft, right }]);
      setSelectedLeft(null);
    }
  };

  const handleReset = () => {
    if (disabled) return;
    onChange([]);
    setSelectedLeft(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.columns}>
        {/* Left Column */}
        <View style={styles.column}>
          {leftItems.map((item) => {
            const pairIdx = leftPairIndex.get(item);
            const isPaired = pairIdx !== undefined;
            const isSelected = selectedLeft === item;
            const styleTheme = isPaired
              ? pairColors[pairIdx % pairColors.length]
              : null;

            return (
              <Pressable
                key={`left-${item}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected || isPaired, disabled }}
                disabled={disabled}
                onPress={() => handleLeftPress(item)}
                style={[
                  styles.card,
                  isSelected && styles.cardSelected,
                  isPaired && styleTheme && {
                    backgroundColor: styleTheme.bg,
                    borderColor: styleTheme.border,
                  },
                  isPaired && result?.isCorrect && styles.cardCorrect,
                  isPaired && result && !result.isCorrect && styles.cardIncorrect,
                ]}
              >
                <Text
                  style={[
                    styles.cardText,
                    isSelected && styles.cardTextSelected,
                    isPaired && styleTheme && { color: styleTheme.text },
                  ]}
                 translate={false}>
                  {item}
                </Text>

              </Pressable>
            );
          })}
        </View>

        {/* Right Column */}
        <View style={styles.column}>
          {rightItems.map((item) => {
            const pairIdx = rightPairIndex.get(item);
            const isPaired = pairIdx !== undefined;
            const styleTheme = isPaired
              ? pairColors[pairIdx % pairColors.length]
              : null;

            return (
              <Pressable
                key={`right-${item}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isPaired, disabled }}
                disabled={disabled}
                onPress={() => handleRightPress(item)}
                style={[
                  styles.card,
                  isPaired && styleTheme && {
                    backgroundColor: styleTheme.bg,
                    borderColor: styleTheme.border,
                  },
                  isPaired && result?.isCorrect && styles.cardCorrect,
                  isPaired && result && !result.isCorrect && styles.cardIncorrect,
                ]}
              >
                <Text
                  style={[
                    styles.cardText,
                    isPaired && styleTheme && { color: styleTheme.text },
                  ]}
                 translate={false}>
                  {item}
                </Text>
                {isPaired && <View style={styles.badgeSlot} accessible={false}><View style={styles.badgeTransform}><OriginalSvg source={require("../../../../assets/lesson/match-confirmation.svg")} /></View></View>}
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable accessibilityRole="button" disabled={disabled || pairs.length === 0} hitSlop={10} onPress={handleReset} style={styles.resetButton}>
          <Text style={styles.resetText}>Reset all matches</Text>
        </Pressable>
      {selectedLeft && <Text accessibilityLiveRegion="polite" style={styles.instruction}>{`Select the matching definition for “${selectedLeft}”`}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 16 },
  instruction: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginTop: 16,
  },
  columns: {
    flexDirection: "row",
    gap: 10,
  },
  column: {
    flex: 1,
    gap: 24,
  },
  card: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 56,
    padding: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  cardSelected: {
    backgroundColor: "#eaf8de",
    borderColor: "#236c19",
  },
  cardCorrect: { backgroundColor: "#eaf8de", borderColor: "#236c19" },
  cardIncorrect: { backgroundColor: "#fff0ed", borderColor: "#c94738" },
  cardText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
  },
  cardTextSelected: {
    color: "#236c19",
    fontWeight: "700",
  },
  resetButton: {
    alignSelf: "flex-start",
    marginTop: 24,
    minHeight: 24,
  },
  resetText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 14,
    lineHeight: 24,
    fontWeight: "700",
  },
  badgeSlot: { position: "absolute", right: 6, top: 5, width: 10, height: 9 },
  badgeTransform: { width: 32, height: 32, transformOrigin: "top left", transform: [{ scaleX: 10 / 32 }, { scaleY: 9 / 32 }] },
});
