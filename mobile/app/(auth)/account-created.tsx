import { Image, StyleSheet, View } from "react-native";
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


  return (
    <ScreenContainer fixedFooterBottom={20} fixedFooter={
      <Pressable accessibilityRole="button" onPress={() => router.replace({ pathname: "/(auth)/onboarding", params: { start: "placement" } })} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
        <Text style={styles.primaryButtonText}>Find my level</Text>
        <Ionicons name="arrow-forward" size={18} color="#20352b" />
      </Pressable>
    }>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>YOUR PERSONAL SPACE</Text>
        <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} style={styles.mascot} resizeMode="contain" />
        <Text accessibilityRole="header" style={styles.title}>Welcome to Fluora!</Text>
        <Text style={styles.subtitle}>Your account is ready. Let’s find your learning level.</Text>
        <View style={styles.summary}>
          <Text translate={false} style={styles.cardTitle}>{name}</Text>
          <Text translate={false} style={styles.cardDetail}>@{user?.username}</Text>
        </View>
        <View style={styles.summary}>
          <Text style={styles.cardTitle}>{language} {level}</Text>
          <Text style={styles.cardDetail}>{minutes} minutes / day</Text>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingTop: 16 },
  eyebrow: { color: "#65766c", fontFamily: "Nunito_800ExtraBold", fontSize: 11, marginLeft: 32 },
  mascot: { alignSelf: "center", width: 144, height: 144, marginTop: 32 },
  title: { marginTop: 22, color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 24, textAlign: "center" },
  subtitle: { marginVertical: 16, color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24, textAlign: "center" },
  summary: { backgroundColor: "#eaf8de", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, marginBottom: 16, gap: 4 },
  cardTitle: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 16 },
  cardDetail: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 14 },
  primaryButton: { minHeight: 56, borderRadius: 16, backgroundColor: "#58cc02", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  primaryButtonText: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 16 },
  pressed: { opacity: 0.82 },
});
