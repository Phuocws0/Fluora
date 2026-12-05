import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LocalizedPressable as Pressable, LocalizedText as Text, useAppLanguage } from "../../features/i18n/i18n";

export default function WelcomeScreen() {
  const router = useRouter();
  const { intro } = useLocalSearchParams<{ intro?: string }>();
  const splash = intro === "1";
  const account = intro === "account";
  const { language, setLanguage } = useAppLanguage();
  const vi = language === "vi";
  const { width } = useWindowDimensions();
  const artWidth = Math.max(1, Math.min(width - 48, 342));
  const title = splash
    ? (vi ? "Bài học nhỏ.\nTiềm năng lớn." : "Small lessons.\nBig possibilities.")
    : account ? (vi ? "Khởi đầu mới dành cho bạn" : "A fresh start, just for you") : "Enjoy learning. See real progress.";
  const description = splash
    ? (vi ? "Cùng Flo rèn luyện ngoại ngữ qua từng bài học nhỏ." : "Build your language skills with Flo, one little lesson at a time.")
    : account ? (vi ? "Tham gia Fluora để lưu hành trình học tập của bạn." : "Join Fluora to save your learning journey.")
    : (vi ? "Khóa học ngoại ngữ miễn phí, bài học ngắn và một người bạn luôn cổ vũ bạn." : "Free language courses, bite-sized lessons and a companion cheering you on.");

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        {!splash && !account && (
          <View style={styles.switchRow} accessibilityRole="radiogroup" accessibilityLabel={vi ? "Ngôn ngữ giao diện" : "App language"}>
            {(["en", "vi"] as const).map((option) => (
              <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected: language === option }}
                accessibilityLabel={option === "en" ? "English interface" : "Vietnamese interface"}
                style={[styles.option, language === option && styles.selected]} onPress={() => setLanguage(option)}>
                <Text style={styles.link}>{option.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={styles.hero}>
          {splash && <Text style={styles.brand}>Fluora</Text>}
          {account ? <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} style={{ width: 136, height: 136 }} resizeMode="contain" /> : <View style={[styles.illustration, { width: artWidth, height: artWidth * (splash ? 294 : 310) / 342 }]}>
            <Image accessible={false} resizeMode="stretch" style={{ width: artWidth, height: artWidth * 310 / 342 }}
              source={require("../../assets/onboarding-garden.png")} />
          </View>}
          <Text accessibilityRole="header" style={[styles.title, splash && styles.splashTitle]}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        <Pressable accessibilityRole="button" style={styles.primary}
          onPress={() => splash ? router.replace("/(auth)/welcome") : router.push(account ? "/(auth)/register" : "/(auth)/onboarding")}>
          <Text style={styles.primaryText}>{splash ? (vi ? "Bắt đầu" : "Get started") : account ? (vi ? "Tạo tài khoản" : "Create account") : "Let’s explore"}</Text>
        </Pressable>
        {splash ? (
          <Text style={styles.caption}>{vi ? "Học miễn phí · Tiến bộ mỗi ngày" : "Learn for free · Grow every day"}</Text>
        ) : (
          <Pressable accessibilityRole="button" style={styles.signIn} onPress={() => account ? router.replace("/(auth)/login") : router.push("/(auth)/login")}>
            <Text style={styles.link}>Already have an account?</Text><Text style={styles.link}>Sign in</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  page: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 16, gap: 12 },
  switchRow: { flexDirection: "row", alignSelf: "flex-end", gap: 4 },
  option: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  selected: { backgroundColor: "#eaf8de" },
  hero: { flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 16, paddingVertical: 16 },
  illustration: { borderRadius: 44, overflow: "hidden", backgroundColor: "#eaf8de" },
  brand: { fontFamily: "Nunito_800ExtraBold", color: "#20352b", fontSize: 26, textAlign: "center" },
  title: { fontFamily: "Nunito_800ExtraBold", color: "#20352b", fontSize: 30, lineHeight: 36, textAlign: "center" },
  splashTitle: { fontSize: 36, lineHeight: 42 },
  description: { fontFamily: "Nunito_400Regular", color: "#65766c", fontSize: 16, lineHeight: 24, textAlign: "center" },
  primary: { backgroundColor: "#58cc02", minHeight: 56, justifyContent: "center", alignItems: "center", padding: 12, borderRadius: 16 },
  primaryText: { fontFamily: "Nunito_700Bold", color: "#20352b", fontSize: 16 },
  caption: { fontFamily: "Nunito_700Bold", color: "#65766c", textAlign: "center", fontSize: 12 },
  signIn: { minHeight: 44, alignItems: "center", justifyContent: "center", flexDirection: "row", flexWrap: "wrap", gap: 6 },
  link: { fontFamily: "Nunito_700Bold", color: "#236c19", fontSize: 14 },
});
