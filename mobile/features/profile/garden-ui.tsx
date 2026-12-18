import { useRouter, type Href } from "expo-router";
import { Fragment, type ReactNode, type RefObject } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { GardenButton, type GardenAction } from "../shared/GardenButton";
import { GardenNavigation, gardenTabs, type GardenTab, useGardenFooterMetrics, useGardenKeyboardVisible } from "../shared/garden-navigation";
import { font, garden, gardenRadius, gardenSpace } from "../shared/garden-tokens";

import { useAuth } from "../auth/AuthContext";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";

export { GardenButton, font, garden };

export function ProfileAuthGate({ children, inTab = false }: { children: ReactNode; inTab?: boolean }) {
  const router = useRouter();
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <SafeAreaView style={styles.loading}><ActivityIndicator color={garden.forest} /></SafeAreaView>;
  if (!isAuthenticated) return <Page title="Welcome back" back={false} footer={inTab ? "navigator" : "local"} action={inTab ? undefined : { label: "Sign in", onPress: () => router.push("/(auth)/login") }}>
    <GardenSubtitle>Sign in to open your profile and settings.</GardenSubtitle>
    {inTab && <GardenButton label="Sign in" onPress={() => router.push("/(auth)/login")} />}
  </Page>;
  return <Fragment key={user?.id}>{children}</Fragment>;
}

export function Page({ title, children, back = true, onBack, onTabPress, eyebrow = "YOUR PERSONAL SPACE", action, footer = "local", activeTab = "Profile", scrollRef, translateTitle = true, titleColor = garden.ink, titleBottomSpacing = gardenSpace.gap, headerGap = gardenSpace.gap }: {
  title: string;
  children: ReactNode;
  back?: boolean;
  onBack?: () => void;
  onTabPress?: (href: Href) => void;
  eyebrow?: string;
  action?: GardenAction;
  footer?: "local" | "navigator" | "none";
  activeTab?: GardenTab;
  scrollRef?: RefObject<ScrollViewInstance | null>;
  translateTitle?: boolean;
  titleColor?: string;
  titleBottomSpacing?: number;
  headerGap?: number;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const footerMetrics = useGardenFooterMetrics();
  const keyboardVisible = useGardenKeyboardVisible();
  const tab = gardenTabs.find(candidate => candidate.label === activeTab) ?? gardenTabs[4];
  const topPadding = Math.max(0, 28 - Math.max(0, insets.top - 24));
  const navigatorClearance = footer === "navigator" && !keyboardVisible ? footerMetrics.height + footerMetrics.bottom : 0;
  const standaloneClearance = footer === "none" && !keyboardVisible ? insets.bottom : 0;
  const scrollBottomPadding = gardenSpace.section + (!action ? navigatorClearance + standaloneClearance : 0);
  const actionBottom = gardenSpace.section + navigatorClearance + standaloneClearance;
  const backAction = onBack ?? (() => router.canGoBack() ? router.back() : router.replace(tab.href));
  return <SafeAreaView edges={["top", "left", "right"]} style={styles.safe}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: topPadding, paddingBottom: scrollBottomPadding }]} showsVerticalScrollIndicator={false}>
        <View style={[styles.breadcrumb, { marginBottom: headerGap - gardenSpace.small }]}>
          {back && <Pressable accessibilityRole="button" accessibilityLabel="Back" style={styles.backTarget} onPress={backAction}><Text style={styles.back}>‹</Text></Pressable>}
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        </View>
        <Text accessibilityRole="header" translate={translateTitle} style={[styles.title, { color: titleColor, marginBottom: titleBottomSpacing }]}>{title}</Text>
        {children}
      </ScrollView>
      {action && <View style={[styles.action, { paddingBottom: actionBottom }]}><GardenButton {...action} /></View>}
      {footer === "local" && <GardenNavigation active={tab.name} onPress={destination => onTabPress ? onTabPress(destination.href) : router.dismissTo(destination.href)} />}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function GardenCard({ children, tint = "white" }: { children: ReactNode; tint?: string }) {
  return <View style={[styles.card, { backgroundColor: tint }]}>{children}</View>;
}

export function GardenCaption({ children }: { children: ReactNode }) {
  return <Text style={styles.caption}>{children}</Text>;
}

export function GardenSubtitle({ children, numberOfLines, compact = false, translate = true }: { children: ReactNode; numberOfLines?: number; compact?: boolean; translate?: boolean }) {
  return <Text translate={translate} numberOfLines={numberOfLines} style={[styles.subtitle, compact && styles.subtitleCompact]}>{children}</Text>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "white" },
  safe: { flex: 1, backgroundColor: "white" },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: gardenSpace.gutter },
  breadcrumb: { flexDirection: "row", alignItems: "center", gap: gardenSpace.small, minHeight: 48, marginTop: -gardenSpace.small, marginBottom: gardenSpace.small },
  backTarget: { width: 48, minHeight: 48, marginRight: -20, justifyContent: "center" },
  back: { color: garden.forest, fontFamily: font.heavy, fontSize: 24, lineHeight: 32, width: 28, includeFontPadding: false },
  eyebrow: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, includeFontPadding: false },
  title: { color: garden.ink, fontFamily: font.heavy, fontSize: 24, lineHeight: 32, includeFontPadding: false },
  subtitle: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24, marginBottom: 16 },
  subtitleCompact: { fontSize: 14, lineHeight: 21, marginBottom: 14 },
  caption: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 16, marginBottom: 12 },
  card: { borderColor: garden.line, borderWidth: 1, borderRadius: gardenRadius.card, padding: gardenSpace.gap, marginVertical: 6 },
  action: { paddingHorizontal: gardenSpace.gutter, backgroundColor: garden.canvas },
});
