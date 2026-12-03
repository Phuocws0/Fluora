import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useGardenFooterMetrics } from "../features/shared/garden-navigation";
import { garden, gardenSpace } from "../features/shared/garden-tokens";

type Props = {
  children: ReactNode;
  scroll?: boolean;
  contentTopPadding?: number;
  fixedFooter?: ReactNode;
  fixedFooterBottom?: number;
  aboveTabs?: boolean;
};

export function ScreenContainer({
  children,
  scroll = true,
  contentTopPadding = 16,
  fixedFooter,
  fixedFooterBottom = 82,
  aboveTabs = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const [actionHeight, setActionHeight] = useState(56);
  const footer = useGardenFooterMetrics();
  const topPadding = Math.max(0, contentTopPadding - Math.max(0, insets.top - 24));
  const bottom = aboveTabs ? footer.bottom + footer.height + gardenSpace.section : Math.max(insets.bottom, fixedFooterBottom);
  const contentBottomPadding = Math.max(112, fixedFooter ? bottom + actionHeight + gardenSpace.gap : aboveTabs ? bottom : insets.bottom);
  const contentStyle = [styles.content, { paddingTop: topPadding, paddingBottom: contentBottomPadding }];

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={contentStyle}>{children}</View>
      )}
      {fixedFooter ? <View onLayout={event => setActionHeight(event.nativeEvent.layout.height)} style={[styles.fixedFooter, { bottom, left: footer.left, right: footer.right }]}>{fixedFooter}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: garden.canvas },
  content: { flexGrow: 1, paddingHorizontal: gardenSpace.gutter },
  fixedFooter: { position: "absolute" },
});
