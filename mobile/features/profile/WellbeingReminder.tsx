import { useEffect, useState } from "react";
import { AppState, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { PreferenceModal } from "../../components/PreferenceModal";
import { breakClock } from "./learning-preferences";
import { font, garden } from "./garden-ui";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";

export function WellbeingReminder() {
  const { user, settings } = useAuth();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const minutes = settings?.wellbeingTimerMinutes ?? 0;
  const owner = user?.id ?? "";
  const reset = () => {
    breakClock.start(owner, minutes, AppState.currentState === "active", performance.now());
    setVisible(false);
  };
  useEffect(() => {
    let active = AppState.currentState === "active";
    breakClock.start(owner, minutes, active, performance.now());
    setVisible(false);
    if (!owner || !minutes) return;
    const tick = () => {
      if (breakClock.advance(performance.now(), active) && active) setVisible(true);
    };
    const subscription = AppState.addEventListener("change", state => {
      active = state === "active";
      tick();
    });
    const timer = setInterval(tick, 1000);
    return () => { clearInterval(timer); subscription.remove(); };
  }, [owner, minutes]);

  return <PreferenceModal transparent visible={visible} animationType="fade" onRequestClose={reset}>
    <ScrollView contentContainerStyle={styles.backdrop}><View accessibilityViewIsModal style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>Time for a little break</Text>
      <Text style={styles.copy}>You have spent {minutes} minutes learning in Fluora. Rest your eyes and take a breath.</Text>
      <Pressable accessibilityRole="button" onPress={() => { reset(); router.replace("/(tabs)/learn"); }} style={styles.primary}><Text style={styles.buttonText}>Take a break · return Home</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={reset} style={styles.secondary}><Text style={styles.buttonText}>Continue learning</Text></Pressable>
    </View></ScrollView>
  </PreferenceModal>;
}

const styles = StyleSheet.create({
  backdrop: { flexGrow: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 24 },
  card: { backgroundColor: "white", padding: 24, borderRadius: 20, gap: 18 },
  title: { color: garden.ink, fontFamily: font.heavy, fontSize: 24 },
  copy: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24 },
  primary: { minHeight: 56, backgroundColor: garden.green, borderRadius: 16, padding: 14, justifyContent: "center", alignItems: "center" },
  secondary: { minHeight: 48, padding: 12, alignItems: "center", justifyContent: "center" },
  buttonText: { color: garden.forest, fontFamily: font.bold, fontSize: 15, textAlign: "center" },
});
