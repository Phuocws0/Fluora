import { useEffect, useState } from "react";
import { Image, Keyboard, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";
import { font, garden, gardenRadius, gardenSpace } from "./garden-tokens";

export const gardenTabs = [
  { name: "learn", label: "Learn", href: "/(tabs)/learn", icon: require("../../assets/garden/learn.png") },
  { name: "practice", label: "Practice", href: "/(tabs)/practice", icon: require("../../assets/garden/practice.png") },
  { name: "tutor", label: "Tutor", href: "/(tabs)/tutor", icon: require("../../assets/garden/tutor.png") },
  { name: "league", label: "League", href: "/(tabs)/league", icon: require("../../assets/garden/league.png") },
  { name: "profile", label: "Profile", href: "/(tabs)/profile", icon: require("../../assets/garden/profile.png") },
] as const;

type Tab = (typeof gardenTabs)[number];
export type GardenTab = Tab["label"];

export function useGardenFooterMetrics() {
  const { bottom, left, right } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const leftGutter = Math.max(gardenSpace.gutter, left);
  const rightGutter = Math.max(gardenSpace.gutter, right);
  // Allow translated labels to wrap when text grows or the footer narrows.
  const lineCount = fontScale > 1 || width - leftGutter - rightGutter < 300 ? 2 : 1;
  const labelHeight = Math.ceil(16 * fontScale * lineCount);
  return {
    bottom: bottom + gardenSpace.gap,
    height: 54 + Math.max(0, labelHeight - 16),
    left: leftGutter,
    right: rightGutter,
  };
}

export function useGardenKeyboardVisible() {
  const [visible, setVisible] = useState(() => Keyboard.isVisible?.() ?? false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setVisible(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

export function GardenNavigation({ active, onPress, onLongPress, floating = false, embedded = false }: {
  active: string;
  onPress: (tab: Tab) => void;
  onLongPress?: (tab: Tab) => void;
  floating?: boolean;
  embedded?: boolean;
}) {
  const { bottom, height, left, right } = useGardenFooterMetrics();
  const keyboardVisible = useGardenKeyboardVisible();
  if (keyboardVisible) return null;

  return (
    <View accessibilityRole="tablist" style={[
      styles.footer,
      embedded ? { minHeight: height } : floating
        ? { position: "absolute", bottom, left, right, minHeight: height }
        : { marginBottom: bottom, marginLeft: left, marginRight: right, minHeight: height },
    ]}>
      {gardenTabs.map(tab => {
        const selected = tab.name === active;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            aria-selected={selected}
            hitSlop={{ top: 1, bottom: 1 }}
            onPress={() => onPress(tab)}
            onLongPress={onLongPress ? () => onLongPress(tab) : undefined}
            style={[styles.tab, selected && styles.selected]}
          >
            <Image source={tab.icon} style={styles.icon} accessible={false} />
            <Text style={[styles.label, selected && styles.selectedLabel]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderRadius: gardenRadius.card,
    backgroundColor: garden.canvas,
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    columnGap: 4,
    paddingVertical: 4,
    boxShadow: "0px 2px 16px rgba(35, 108, 25, 0.07)",
  },
  tab: {
    flex: 1,
    maxWidth: 62,
    minHeight: 46,
    paddingHorizontal: 2,
    paddingVertical: 4,
    borderRadius: gardenRadius.tab,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  selected: { backgroundColor: garden.mint },
  icon: { width: 20, height: 20 },
  label: { color: garden.muted, fontFamily: font.bold, fontSize: 11, lineHeight: 16, textAlign: "center", maxWidth: "100%", includeFontPadding: false },
  selectedLabel: { color: garden.forest },
});
