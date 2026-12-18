import { LearningText as Text } from "../../../../components/LearningText";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { LocalizedPressable as Pressable } from "../../../i18n/i18n";

type Props = {
  content: unknown;
  tokens: string[];
  onChange: (tokens: string[]) => void;
  disabled?: boolean;
  result?: { isCorrect: boolean } | null;
};

function parseTiles(content: unknown): string[] {
  if (content && typeof content === "object" && "tiles" in content) {
    const raw = (content as { tiles: unknown }).tiles;
    if (Array.isArray(raw)) {
      return raw.filter((item): item is string => typeof item === "string");
    }
  }
  return [];
}

export function SentenceTilesExercise({ content, tokens, onChange, disabled = false, result = null }: Props) {
  const { width } = useWindowDimensions();
  const allTiles = parseTiles(content);

  // Track availability of each tile in the bank by counting occurrences
  const tokenCounts = tokens.reduce<Record<string, number>>((acc, token) => {
    acc[token] = (acc[token] ?? 0) + 1;
    return acc;
  }, {});

  const bankTileUsages: Record<number, boolean> = {};
  const currentCounts: Record<string, number> = {};

  allTiles.forEach((tile, index) => {
    const usedCount = tokenCounts[tile] ?? 0;
    const current = currentCounts[tile] ?? 0;
    if (current < usedCount) {
      bankTileUsages[index] = true;
      currentCounts[tile] = current + 1;
    } else {
      bankTileUsages[index] = false;
    }
  });

  const handleTilePress = (tile: string) => {
    if (disabled) return;
    onChange([...tokens, tile]);
  };

  const handleRemoveToken = (indexToRemove: number) => {
    if (disabled) return;
    onChange(tokens.filter((_, idx) => idx !== indexToRemove));
  };

  const handleClear = () => {
    if (disabled) return;
    onChange([]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.cueCard}>
        <Text style={styles.cueTitle}>Sentence builder</Text>
        <Text style={styles.cueCopy}>Put the words in the correct order.</Text>
      </View>
      <View style={[styles.arrangedArea, result && (result.isCorrect ? styles.arrangedAreaCorrect : styles.arrangedAreaIncorrect)]}>
        {tokens.length === 0 ? (
          <Text style={styles.placeholderText}>Tap words below to form your sentence</Text>
        ) : (
          <View style={styles.tokenRow}>
            {tokens.map((token, index) => (
              <Pressable
                key={`${token}-${index}`}
                accessibilityRole="button"
                accessibilityHint="Remove word"
                disabled={disabled}
                onPress={() => handleRemoveToken(index)}
                style={styles.arrangedToken}
              >
                <Text style={styles.arrangedTokenText} translate={false}>{token}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

        <Pressable accessibilityRole="button" disabled={disabled || tokens.length === 0} hitSlop={10} onPress={handleClear} style={styles.clearButton}>
          <Text style={styles.clearText}>Clear sentence</Text>
        </Pressable>

      <View style={styles.bankArea}>
        {allTiles.map((tile, index) => {
          const isUsed = bankTileUsages[index];
          return (
            <Pressable
              key={`bank-${tile}-${index}`}
              accessibilityRole="button"
              accessibilityState={{ disabled: isUsed || disabled }}
              disabled={isUsed || disabled}
              onPress={() => handleTilePress(tile)}
              style={[
                styles.bankTile,
                { width: (width - 66) / 3 },
                isUsed && styles.bankTileUsed,
                disabled && styles.disabled,
              ]}
            >
              <Text style={[styles.bankTileText, isUsed && styles.bankTileTextUsed]} translate={false}>
                {tile}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 16 },
  cueCard: { minHeight: 100, backgroundColor: "#eaf8de", borderColor: "#dee8d9", borderWidth: 1, borderRadius: 20, paddingLeft: 20, paddingRight: 40, paddingVertical: 14, justifyContent: "center", gap: 6, boxShadow: "0px 5px 8px rgba(35, 108, 25, 0.06)" },
  cueTitle: { fontFamily: "Nunito_700Bold", fontSize: 17, lineHeight: 24, color: "#20352b" },
  cueCopy: { fontFamily: "Nunito_400Regular", fontSize: 14, lineHeight: 20, color: "#65766c" },
  arrangedArea: {
    backgroundColor: "#f7faf5",
    borderColor: "#dee8d9",
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 16,
  },
  arrangedAreaCorrect: { borderColor: "#236c19", backgroundColor: "#eaf8de" },
  arrangedAreaIncorrect: { borderColor: "#c94738", backgroundColor: "#fff0ed" },
  placeholderText: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 14,
    lineHeight: 24,
  },
  tokenRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  arrangedToken: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 24,
    paddingVertical: 0,
  },
  arrangedTokenText: {
    fontFamily: "Nunito_400Regular",
    color: "#20352b",
    fontSize: 14,
    lineHeight: 24,
  },
  clearButton: {
    alignSelf: "flex-start",
    marginTop: 16,
    minHeight: 24,
  },
  clearText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 14,
    lineHeight: 24,
    fontWeight: "700",
  },
  bankArea: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 16,
    paddingRight: 2,
  },
  bankTile: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 56,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  bankTileUsed: {
    backgroundColor: "#f5f8f4",
    borderColor: "#e5ece2",
    elevation: 0,
    opacity: 0.35,
    shadowOpacity: 0,
  },
  bankTileText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
  },
  bankTileTextUsed: {
    color: "#8d9d94",
  },
  disabled: {
    opacity: 0.5,
  },
});
