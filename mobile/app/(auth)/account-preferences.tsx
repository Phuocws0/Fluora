import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenContainer } from "../../components/ScreenContainer";
import { useAuth } from "../../features/auth/AuthContext";
import { profileService } from "../../features/profile/service";
import { ApiError } from "../../services/api";
import { LocalizedPressable as Pressable, LocalizedText as Text, LocalizedTextInput as TextInput, useAppLanguage } from "../../features/i18n/i18n";

const goals = [
  { id: "people", title: "People", detail: "Everyday conversations", icon: "people-outline" as const },
  { id: "career", title: "Career", detail: "Study and work", icon: "briefcase-outline" as const },
  { id: "explore", title: "Explore", detail: "Travel and discovery", icon: "compass-outline" as const },
  { id: "curiosity", title: "Curiosity", detail: "A love of languages", icon: "leaf-outline" as const },
] as const;

export default function AccountPreferencesScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, refreshSession } = useAuth();
  const { language } = useAppLanguage();
  const [name, setName] = useState(user?.displayName ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [motivation, setMotivation] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void profileService.settings().then((settings) => {
      if (active) { setMotivation(settings.motivation); setLoaded(true); }
    }).catch(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  if (!isLoading && !isAuthenticated) return <Redirect href="/(auth)/welcome" />;

  async function save() {
    const trimmedName = name.trim();
    const normalizedUsername = username.trim().toLowerCase();
    if (!trimmedName || trimmedName.length > 50) return setError("Display name must be 1–50 characters.");
    if (!/^[a-z0-9_.-]{3,50}$/.test(normalizedUsername)) return setError("Username must be 3–50 letters, numbers, dots, underscores or hyphens.");
    if (!motivation) return setError("Choose a learning goal to continue.");
    setSaving(true); setError("");
    try {
      await profileService.updateProfile({ displayName: trimmedName, username: normalizedUsername, motivation, profileSetupCompleted: true });
      await refreshSession();
      router.replace("/(auth)/verify-email");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "USERNAME_TAKEN") setError("That username is already in use. Try another one.");
      else if (cause instanceof ApiError && cause.status === 400) setError("Check your details and try again.");
      else setError("Could not save your profile. Check your connection and try again.");
    } finally { setSaving(false); }
  }

  if (isLoading || !loaded || !user) return <ActivityIndicator style={{ flex: 1 }} color="#236c19" />;

  return <ScreenContainer contentTopPadding={26} fixedFooterBottom={18} fixedFooter={
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving, busy: saving }} disabled={saving} onPress={() => void save()} style={[styles.continue, saving && { opacity: 0.6 }]}>
      <Text style={styles.continueText}>{saving ? (language === "vi" ? "Đang lưu…" : "Saving…") : (language === "vi" ? "Tiếp tục" : "Continue")}</Text>
    </Pressable>
  }>
    <View style={styles.progress}><View style={styles.progressFill} /></View>
    <Text style={styles.eyebrow}>{language === "vi" ? "BƯỚC CUỐI · HỒ SƠ" : "FINAL STEP · YOUR PROFILE"}</Text>
    <Text style={styles.title}>{language === "vi" ? "Hoàn thiện hồ sơ" : "Make it yours"}</Text>
    <Text style={styles.subtitle}>{language === "vi" ? "Chọn cách mọi người nhận biết bạn và điều bạn muốn học." : "Choose how people know you and what you want to learn."}</Text>

    {!!error && <View accessibilityRole="alert" style={styles.error}><Ionicons name="alert-circle-outline" size={18} color="#b42318"/><Text style={styles.errorText}>{error}</Text></View>}

    <Text style={styles.label}>{language === "vi" ? "Tên hiển thị" : "Display name"}</Text>
    <View style={styles.field}><TextInput accessibilityLabel="Display name" autoCapitalize="words" maxLength={50} value={name} onChangeText={setName} style={styles.input} placeholder={language === "vi" ? "Tên của bạn" : "Your name"}/></View>
    <Text style={styles.label}>{language === "vi" ? "Tên người dùng" : "Username"}</Text>
    <View style={styles.field}><Text style={styles.at}>@</Text><TextInput accessibilityLabel="Username" autoCapitalize="none" autoCorrect={false} maxLength={50} value={username} onChangeText={setUsername} style={styles.input} placeholder="yourname"/></View>
    <Text style={styles.hint}>{language === "vi" ? "3–50 ký tự: chữ thường, số, dấu chấm, gạch dưới hoặc gạch nối." : "3–50 characters: letters, numbers, dots, underscores or hyphens."}</Text>

    <Text style={[styles.label, { marginTop: 22 }]}>{language === "vi" ? "Bạn học để làm gì?" : "What are you learning for?"}</Text>
    <View style={styles.goalGrid}>{goals.map((goal) => {
      const selected = motivation === goal.id;
      return <Pressable key={goal.id} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { setMotivation(goal.id); setError(""); }} style={[styles.goal, selected && styles.goalSelected]}>
        <View style={[styles.icon, selected && styles.iconSelected]}><Ionicons name={goal.icon} size={21} color={selected ? "#236c19" : "#6d8073"}/></View>
        <Text style={styles.goalTitle}>{language === "vi" ? ({ People: "Giao tiếp", Career: "Sự nghiệp", Explore: "Khám phá", Curiosity: "Tò mò" } as Record<string,string>)[goal.title] : goal.title}</Text>
        <Text style={styles.goalDetail}>{language === "vi" ? ({ "Everyday conversations": "Trò chuyện hằng ngày", "Study and work": "Học tập và công việc", "Travel and discovery": "Du lịch và khám phá", "A love of languages": "Yêu thích ngôn ngữ" } as Record<string,string>)[goal.detail] : goal.detail}</Text>
      </Pressable>;
    })}</View>
  </ScreenContainer>;
}

const styles = StyleSheet.create({
  progress: { height: 5, borderRadius: 4, backgroundColor: "#e1e9de", marginBottom: 24 }, progressFill: { width: "100%", height: 5, borderRadius: 4, backgroundColor: "#58cc02" },
  eyebrow: { color: "#65766c", fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 0.6 }, title: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 28, lineHeight: 36, marginTop: 8 }, subtitle: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 15, lineHeight: 22, marginTop: 6, marginBottom: 18 },
  label: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 14, marginTop: 10, marginBottom: 7 }, field: { minHeight: 54, borderRadius: 15, borderWidth: 1, borderColor: "#dce7d8", backgroundColor: "white", flexDirection: "row", alignItems: "center", paddingHorizontal: 15 }, input: { flex: 1, minHeight: 50, color: "#20352b", fontFamily: "Nunito_400Regular", fontSize: 16, paddingHorizontal: 0 }, at: { color: "#65766c", fontFamily: "Nunito_800ExtraBold", fontSize: 17, marginRight: 7 }, hint: { color: "#75867b", fontFamily: "Nunito_400Regular", fontSize: 11, lineHeight: 16, marginTop: 5 },
  goalGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 3 }, goal: { width: "48%", minHeight: 116, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: "#e0e9dd", backgroundColor: "white" }, goalSelected: { borderColor: "#58cc02", backgroundColor: "#f2fbe9" }, icon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#f1f5ef", marginBottom: 6 }, iconSelected: { backgroundColor: "#dcf5c9" }, goalTitle: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 14 }, goalDetail: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 11, lineHeight: 16, marginTop: 2 },
  error: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 12, backgroundColor: "#fef3f2", marginBottom: 8 }, errorText: { flex: 1, color: "#b42318", fontFamily: "Nunito_700Bold", fontSize: 12 }, continue: { minHeight: 55, borderRadius: 16, backgroundColor: "#58cc02", alignItems: "center", justifyContent: "center" }, continueText: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 16 },
});
