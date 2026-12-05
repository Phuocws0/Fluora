import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect, type Href } from "expo-router";
import { useAuth } from "../features/auth/AuthContext";
import { loadRegistrationDraft } from "../features/auth/registration-draft";
import { loadOnboardingDraft } from "../features/onboarding/onboarding.storage";
import { LocalizedPressable as Pressable, LocalizedText as Text, useAppLanguage } from "../features/i18n/i18n";

export default function IndexScreen() {
  const { isAuthenticated, user, settings, isLoading, refreshSession } = useAuth();
  const { language } = useAppLanguage();
  const [guestRoute, setGuestRoute] = useState<Href | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    let active = true;
    setReadFailed(false);
    setGuestRoute(null);
    Promise.all([loadOnboardingDraft(null), loadRegistrationDraft()]).then(([progress, form]) => {
      if (!active) return;
      if (progress?.destination === "register") {
        setGuestRoute({ pathname: "/(auth)/register", params: { onboarding: "1" } });
      } else if (form && !form.fromOnboarding) {
        setGuestRoute("/(auth)/register");
      } else if (progress?.destination === "home") {
        setGuestRoute("/(tabs)/learn");
      } else if (progress) {
        setGuestRoute("/(auth)/onboarding");
      } else {
        setGuestRoute({ pathname: "/(auth)/welcome", params: { intro: "1" } });
      }
    }).catch(() => { if (active) setReadFailed(true); });
    return () => { active = false; };
  }, [attempt, isAuthenticated, isLoading]);

  if (!isLoading && isAuthenticated && settings) {
    if (user?.profileSetupCompleted === false) return <Redirect href={"/(auth)/account-preferences" as Href} />;
    return <Redirect href={settings.onboardingCompleted ? "/(tabs)/learn" : "/(auth)/onboarding"} />;
  }
  if (!isLoading && !isAuthenticated && guestRoute) return <Redirect href={guestRoute} />;

  const retry = !isLoading && (isAuthenticated || readFailed);
  return (
    <View style={styles.loader}>
      {retry && !refreshing ? (
        <Pressable accessibilityRole="button" style={styles.retry} onPress={async () => {
          if (isAuthenticated) {
            setRefreshing(true);
            try { await refreshSession(); } finally { setRefreshing(false); }
          } else {
            setAttempt((current) => current + 1);
          }
        }}>
          <Text>{language === "vi" ? "Chưa tải được thiết lập. Nhấn để thử lại." : "Could not load your setup. Tap to retry."}</Text>
        </Pressable>
      ) : <ActivityIndicator size="large" color="#236c19" />}
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" },
  retry: { padding: 16, margin: 24, backgroundColor: "#eaf8de", borderRadius: 16 },
});
