import { StyleSheet, View } from "react-native";
import { useAuth } from "../../auth/AuthContext";

type Props = {
  active: boolean;
  meteringLevel?: number; // 0.0 to 1.0
  barCount?: number;
  variant?: "light" | "dark" | "inline";
  height?: number;
};

export function WaveformVisualizer({ active, meteringLevel = 0.1, barCount = 20, variant = "light", height = 70 }: Props) {
  const { settings } = useAuth();
  const steady = settings?.reducedMotion || settings?.focusMode;
  const dark = variant === "dark";
  const inline = variant === "inline";
  const contour = [6, 12, 20, 14, 8, 18, 24, 16, 9, 14, 22, 18, 10, 6, 16, 24, 20, 12, 8, 16, 22, 14, 9, 6];
  const bars = Array.from({ length: inline ? contour.length : barCount }, (_, index) => {
    // Generate organic wave contour using sine & metering
    const normalizedIndex = index / barCount;
    const wave = Math.sin(normalizedIndex * Math.PI);
    const baseHeight = active ? 12 + wave * (steady ? 0.25 : meteringLevel) * 48 : 8;
    const clampedHeight = Math.min(height - 10, 60, Math.max(6, baseHeight));

    return (
      <View
        key={index}
        style={[
          styles.bar,
          { height: inline ? Math.min(height, contour[index]) : clampedHeight },
          inline ? [styles.inlineBar, { opacity: index < 10 ? 1 : 0.28 }] : active ? styles.barActive : dark ? styles.darkBarIdle : styles.barIdle,
        ]}
      />
    );
  });

  return (
    <View
      style={[styles.container, { height }, dark && styles.darkContainer, inline && styles.inlineContainer]}
      accessibilityRole="image"
      accessibilityLabel={active ? "Audio waveform active" : "Audio waveform idle"}
    >
      {bars}
    </View>
  );
}

const styles = StyleSheet.create({
  inlineContainer: { backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, paddingHorizontal: 0, justifyContent: "flex-start", overflow: "hidden" },
  inlineBar: { width: 5, borderRadius: 2.5, backgroundColor: "#236c19" },
  container: {
    alignItems: "center",
    backgroundColor: "#f5f8f4",
    borderColor: "#dee8d9",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    height: 70,
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 12,
  },
  darkContainer: {
    backgroundColor: "#20352b",
    borderColor: "#20352b",
  },
  bar: {
    borderRadius: 3,
    width: 4,
  },
  barActive: {
    backgroundColor: "#58cc02",
  },
  barIdle: {
    backgroundColor: "#c5d6bf",
  },
  darkBarIdle: {
    backgroundColor: "#eaf8de",
  },
});
