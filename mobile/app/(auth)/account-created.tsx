import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenContainer } from "../../components/ScreenContainer";
import { useAuth } from "../../features/auth/AuthContext";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../../features/i18n/i18n";

const languageNames: Record<string, string> = { en: "English", ja: "Japanese", ko: "Korean", fr: "French" };

export default function AccountCreatedScreen() {
  const router = useRouter();
  const { user, settings } = useAuth();
  const name = user?.displayName?.trim() || user?.username || "Learner";
  const language = settings?.courseLanguage ? languageNames[settings.courseLanguage] ?? settings.courseLanguage : "English";
  const level = settings?.startingLevel ?? "A1";
  const minutes = settings?.dailyGoalMinutes ?? 10;
  const time = settings?.reminderTime ?? "20:00";

  return (
    <ScreenContainer fixedFooterBottom={20} fixedFooter={
      <Pressable accessibilityRole="button" onPress={() => router.replace({ pathname: "/(auth)/onboarding", params: { start: "placement" } })} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
        <Text style={styles.primaryButtonText}>Find my level</Text>
        <Ionicons name="arrow-forward" size={18} color="#20352b" />
      </Pressable>
    }>
      <View style={styles.content}>
        <View style={styles.icon}><Ionicons name="checkmark" size={32} color="#236c19" /></View>
        <Text style={styles.eyebrow}>YOUR ACCOUNT IS READY</Text>
        <Text accessibilityRole="header" style={styles.title}>Welcome to Fluora, {name}!</Text>
        <Text style={styles.subtitle}>Your personal learning path is ready to grow.</Text>
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>YOUR LEARNING PLAN</Text>
          <SummaryRow icon="language-outline" label="Learning" value={language} />
          <SummaryRow icon="leaf-outline" label="Starting level" value={`${level} · ${level === "A1" ? "Beginner" : "Personalized"}`} />
          <SummaryRow icon="time-outline" label="Daily practice" value={`${minutes} minutes`} />
          <SummaryRow icon="notifications-outline" label="Reminder" value={settings?.reminderEnabled === false ? "Off" : time} />
        </View>
      </View>
    </ScreenContainer>
  );
}

function SummaryRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return <View style={styles.row}>
    <Ionicons name={icon} size={20} color="#236c19" />
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: "center", paddingBottom: 30 },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#eaf8de", alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 20 },
  eyebrow: { textAlign: "center", color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 1.1 },
  title: { marginTop: 10, color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 28, lineHeight: 36, textAlign: "center" },
  subtitle: { marginTop: 8, color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 15, lineHeight: 23, textAlign: "center" },
  summary: { marginTop: 28, borderColor: "#dee8d9", borderWidth: 1, borderRadius: 20, padding: 18, gap: 16, backgroundColor: "#fff" },
  summaryTitle: { color: "#65766c", fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 0.8, marginBottom: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowLabel: { flex: 1, color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 13 },
  rowValue: { color: "#20352b", fontFamily: "Nunito_700Bold", fontSize: 13 },
  primaryButton: { minHeight: 56, borderRadius: 16, backgroundColor: "#58cc02", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  primaryButtonText: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 16 },
  pressed: { opacity: 0.82 },
});
