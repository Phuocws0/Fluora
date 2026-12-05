import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenContainer } from "../../components/ScreenContainer";
import { PreferenceModal } from "../../components/PreferenceModal";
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

const goalLabel = (id: string, language: "en" | "vi") => {
  const goal = goals.find((item) => item.id === id);
  if (!goal) return "";
  if (language === "en") return goal.detail;
  return ({
    people: "Trò chuyện hằng ngày",
    career: "Học tập và công việc",
    explore: "Du lịch và khám phá",
    curiosity: "Yêu thích ngôn ngữ",
  } as const)[goal.id];
};

export default function AccountPreferencesScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, refreshSession } = useAuth();
  const { language } = useAppLanguage();
  const [name, setName] = useState(user?.displayName ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [motivation, setMotivation] = useState<string>("people");
  const [goalPickerOpen, setGoalPickerOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void profileService.settings().then((settings) => {
      if (active) { setMotivation(settings.motivation ?? "people"); setLoaded(true); }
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
      router.replace({ pathname: "/(auth)/verify-email", params: { next: "account-created" } });
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "USERNAME_TAKEN") setError("That username is already in use. Try another one.");
      else if (cause instanceof ApiError && cause.status === 400) setError("Check your details and try again.");
      else setError("Could not save your profile. Check your connection and try again.");
    } finally { setSaving(false); }
  }

  if (isLoading || !loaded || !user) return <ActivityIndicator style={{ flex: 1 }} color="#236c19" />;

  const goalPrompt = language === "vi" ? "Chọn mục tiêu học tập" : "Choose a learning goal";
  return <ScreenContainer contentTopPadding={30} fixedFooterBottom={18} fixedFooter={
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving, busy: saving }} disabled={saving} onPress={() => void save()} style={[styles.continue, saving && { opacity: 0.6 }]}>
      <Text style={styles.continueText}>{saving ? (language === "vi" ? "Đang lưu…" : "Saving…") : (language === "vi" ? "Lưu và tiếp tục" : "Save and continue")}</Text>
    </Pressable>
  }>
    <Pressable accessibilityRole="button" accessibilityLabel={language === "vi" ? "Quay lại" : "Back"} onPress={() => router.canGoBack() ? router.back() : router.replace("/(auth)/welcome")} style={styles.back}>
      <Ionicons name="chevron-back" size={18} color="#236c19" />
      <Text style={styles.eyebrow}>{language === "vi" ? "HỒ SƠ CỦA BẠN" : "YOUR PERSONAL SPACE"}</Text>
    </Pressable>
    <Text style={styles.title}>{language === "vi" ? "Tạo hồ sơ của bạn" : "Make your account yours"}</Text>
    <Text style={styles.subtitle}>{language === "vi" ? "Thiết lập hồ sơ để bạn bè học tập nhận ra bạn." : "Set up a profile your learning friends can recognize."}</Text>

    {!!error && <View accessibilityRole="alert" style={styles.error}><Ionicons name="alert-circle-outline" size={18} color="#b42318"/><Text style={styles.errorText}>{error}</Text></View>}

    <View style={styles.fieldCard}>
      <Text style={styles.label}>{language === "vi" ? "Tên hiển thị" : "Display name"}</Text>
      <TextInput accessibilityLabel="Display name" autoCapitalize="words" maxLength={50} value={name} onChangeText={setName} style={styles.input} placeholder={language === "vi" ? "Tên của bạn" : "Your name"}/>
    </View>
    <View style={styles.fieldCard}>
      <Text style={styles.label}>{language === "vi" ? "Tên người dùng" : "Username"}</Text>
      <View style={styles.usernameRow}><Text style={styles.at}>@</Text><TextInput accessibilityLabel="Username" autoCapitalize="none" autoCorrect={false} maxLength={50} value={username} onChangeText={setUsername} style={styles.input} placeholder="yourname"/></View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={goalPrompt} onPress={() => setGoalPickerOpen(true)} style={styles.fieldCard}>
      <View style={styles.goalHeader}><Text style={styles.label}>{language === "vi" ? "Mục tiêu học tập" : "Learning goal"}</Text><Ionicons name="chevron-down" size={17} color="#65766c" /></View>
      <Text style={styles.value}>{goalLabel(motivation, language)}</Text>
    </Pressable>

    <PreferenceModal transparent visible={goalPickerOpen} animationType="fade" onRequestClose={() => setGoalPickerOpen(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.goalModal}>
          <Text style={styles.modalTitle}>{goalPrompt}</Text>
          {goals.map((goal) => {
            const selected = motivation === goal.id;
            return <Pressable key={goal.id} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { setMotivation(goal.id); setError(""); setGoalPickerOpen(false); }} style={styles.goalOption}>
              <Ionicons name={goal.icon} size={21} color={selected ? "#236c19" : "#65766c"}/>
              <View style={{ flex: 1 }}><Text style={styles.goalTitle}>{language === "vi" ? ({ people: "Giao tiếp", career: "Sự nghiệp", explore: "Khám phá", curiosity: "Tò mò" } as const)[goal.id] : goal.title}</Text><Text style={styles.goalDetail}>{goalLabel(goal.id, language)}</Text></View>
              {selected ? <Ionicons name="checkmark-circle" size={21} color="#236c19"/> : null}
            </Pressable>;
          })}
          <Pressable accessibilityRole="button" onPress={() => setGoalPickerOpen(false)} style={styles.cancel}><Text style={styles.cancelText}>{language === "vi" ? "Hủy" : "Cancel"}</Text></Pressable>
        </View>
      </View>
    </PreferenceModal>
  </ScreenContainer>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 9, height: 30, marginBottom: 6 },
  eyebrow: { color: "#65766c", fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 0.5 },
  title: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 32, marginTop: 18 },
  subtitle: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 20 },
  fieldCard: { minHeight: 76, borderRadius: 16, borderWidth: 1, borderColor: "#dce7d8", backgroundColor: "white", paddingHorizontal: 18, paddingVertical: 12, justifyContent: "center", marginBottom: 16 },
  label: { color: "#20352b", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18 },
  input: { flex: 1, minHeight: 28, color: "#53665b", fontFamily: "Nunito_400Regular", fontSize: 16, paddingHorizontal: 0, paddingVertical: 0 },
  usernameRow: { flexDirection: "row", alignItems: "center" }, at: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 16, marginRight: 4 },
  goalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, value: { color: "#53665b", fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24, marginTop: 2 },
  error: { flexDirection: "row", gap: 8, padding: 11, borderRadius: 12, backgroundColor: "#fef3f2", marginBottom: 10 }, errorText: { flex: 1, color: "#b42318", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18 },
  continue: { minHeight: 55, borderRadius: 16, backgroundColor: "#58cc02", alignItems: "center", justifyContent: "center" }, continueText: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 16 },
  modalBackdrop: { flex: 1, justifyContent: "center", backgroundColor: "#14251dcc", padding: 24 }, goalModal: { backgroundColor: "white", borderRadius: 22, padding: 20, gap: 8 }, modalTitle: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 19, marginBottom: 6 }, goalOption: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, borderBottomColor: "#e6ede3", borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8 }, goalTitle: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 14 }, goalDetail: { color: "#65766c", fontFamily: "Nunito_400Regular", fontSize: 12, marginTop: 1 }, cancel: { alignSelf: "flex-end", paddingHorizontal: 12, paddingVertical: 10, marginTop: 4 }, cancelText: { color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 14 },
});
