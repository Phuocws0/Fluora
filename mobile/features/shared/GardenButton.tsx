import { Image, StyleSheet } from "react-native";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";
import { font, garden, gardenRadius, gardenSpace } from "./garden-tokens";

export type GardenAction = { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; accessibilityLabel?: string; translateLabel?: boolean };

export function GardenButton({ label, onPress, disabled = false, loading = false, variant = "primary", accessibilityLabel, translateLabel = true }: GardenAction & { variant?: "primary" | "secondary" }) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={loading ? "Loading…" : accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" ? styles.secondary : styles.primary,
        (loading || disabled || pressed) && styles.flat,
        disabled && !loading && styles.disabled,
        pressed && !inactive && styles.pressed,
      ]}
    >
      {({ pressed }) => (
        <>
          {loading && <Image source={require("../../assets/garden/loading.png")} style={styles.loading} accessible={false} />}
          <Text translate={translateLabel} style={[
            styles.label,
            variant === "secondary" && styles.secondaryLabel,
            disabled && !loading && styles.disabledLabel,
            pressed && !inactive && styles.pressedLabel,
          ]}>
            {loading ? "Loading…" : label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: gardenRadius.button, paddingHorizontal: gardenSpace.gap, paddingVertical: 8, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: garden.green, boxShadow: "0px 4px 0px rgba(35, 108, 25, 0.16)" },
  secondary: { backgroundColor: garden.mint, borderWidth: 1, borderColor: garden.line },
  pressed: { backgroundColor: garden.forest },
  flat: { boxShadow: "none" },
  disabled: { backgroundColor: garden.line },
  label: { color: garden.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 24, textAlign: "center", flexShrink: 1, includeFontPadding: false },
  secondaryLabel: { color: garden.forest },
  disabledLabel: { color: garden.muted },
  pressedLabel: { color: garden.canvas },
  loading: { width: 18, height: 18 },
});
