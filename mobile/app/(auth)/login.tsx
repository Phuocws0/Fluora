import { AuthLoading } from "../../features/auth/AuthLoading";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { authErrorMessage } from "../../features/auth/auth-error";
import { useAuth } from "../../features/auth/AuthContext";
import { ScreenContainer } from "../../components/ScreenContainer";
import { font, garden } from "../../features/profile/garden-ui";
import { OriginalSvg } from "../../components/OriginalSvg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalizedPressable as Pressable, LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/i18n/i18n";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pending = useRef(false);
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = (): string | null => {
    const trimmed = email.trim();
    if (!trimmed) {
      return "Please enter your email address.";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return "Please enter a valid email address.";
    }
    if (!password) {
      return "Please enter your password.";
    }
    return null;
  };

  async function handleEmailSignIn() {
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    if (pending.current) return;
    pending.current = true;
    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace("/");
    } catch (cause) {
      setError(authErrorMessage(cause, "sign-in"));
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  const isBusy = isSubmitting;
  const initial = email.trim().charAt(0).toUpperCase() || "M";

  if (isSubmitting) return <AuthLoading title="Signing you in..." />;

  return (
    <ScreenContainer contentTopPadding={28} fixedFooterBottom={insets.bottom + 16} fixedFooter={
      <View style={styles.stickyFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy, busy: isSubmitting }}
          disabled={isBusy}
          onPress={handleEmailSignIn}
          style={({ pressed }) => [styles.primaryButton, pressed && !isBusy ? styles.primaryButtonPressed : null, isBusy && styles.disabled]}
        >
          <Text style={styles.primaryButtonText}>Sign in</Text>
        </Pressable>
        <Text style={styles.footer}>FLUORA · GROW AT YOUR OWN PACE</Text>
      </View>
    }>
      <View style={styles.topNavigation}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to welcome"
          onPress={() => router.replace("/(auth)/welcome")}
          style={styles.backButton}
        >
          <Text style={styles.backGlyph}>‹</Text>
        </Pressable>
        <Text style={styles.eyebrow}>YOUR PERSONAL SETUP</Text>
      </View>
      <Text style={styles.title}>Welcome back!</Text>
      <Text style={styles.description}>Pick up right where you left off.</Text>

      <View style={styles.avatar}><View style={StyleSheet.absoluteFill} accessible={false}><OriginalSvg source={require("../../assets/onboarding/login-avatar.svg")} /></View><Text style={styles.avatarInitial}>{initial}</Text></View>
      <Text style={styles.gardenCaption}>Your garden is waiting</Text>

      {error ? (
        <View style={styles.errorContainer} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color="#b42318" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!isBusy}
            keyboardType="email-address"
            onChangeText={(val) => {
              setEmail(val);
              if (error) setError(null);
            }}
            placeholder="minh@example.com"
            placeholderTextColor="#8a9a90"
            style={styles.input}
            value={email}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordWrapper}>
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoComplete="password"
              autoCorrect={false}
              editable={!isBusy}
              onChangeText={(val) => {
                setPassword(val);
                if (error) setError(null);
              }}
              placeholder="••••••••••"
              placeholderTextColor="#8a9a90"
              secureTextEntry
              style={styles.passwordInput}
              value={password}
            />
          </View>
        </View>
      </View>
      <Link href="/(auth)/forgot-password" style={styles.forgotLink}><Text>Forgot password?</Text></Link>
      <View style={styles.divider}><View style={styles.dividerLine} /><Text style={styles.dividerCopy}>or</Text><View style={styles.dividerLine} /></View>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/(auth)/welcome", params: { intro: "account" } })} style={styles.accountPrompt}>
        <Text style={styles.accountLink}>Create account</Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topNavigation: { alignItems: "center", flexDirection: "row", gap: 8, height: 32, marginBottom: 12 },
  backButton: { alignItems: "center", justifyContent: "center", height: 32, width: 28 },
  backGlyph: { width: 28, color: garden.forest, fontFamily: font.heavy, fontSize: 24, lineHeight: 32 },
  eyebrow: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  title: {
    color: garden.ink,
    fontFamily: font.heavy,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 32,
  },
  description: {
    color: garden.muted,
    fontFamily: font.body,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
  },
  avatar: {
    alignItems: "center",
    alignSelf: "center",
    height: 76,
    justifyContent: "center",
    marginTop: 12,
    width: 76,
  },
  avatarInitial: { color: garden.forest, fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  gardenCaption: { color: garden.forest, fontFamily: font.bold, fontSize: 18, lineHeight: 25, marginLeft: 69, marginTop: 17 },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef3f2",
    borderColor: "#fecdca",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 16,
  },
  errorText: {
    fontFamily: "Nunito_700Bold",
    color: "#b42318",
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    lineHeight: 18,
  },
  form: {
    marginTop: 18,
    gap: 12,
  },
  field: {
    backgroundColor: "#ffffff",
    borderColor: garden.line,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 4,
  },
  label: {
    color: garden.ink,
    fontFamily: font.bold,
    fontSize: 12,
    lineHeight: 18,
  },
  forgotLink: {
    alignSelf: "flex-end",
    width: "50%",
    minHeight: 34,
    padding: 8,
    color: garden.forest,
    fontFamily: font.bold,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  input: {
    color: garden.muted,
    fontFamily: font.body,
    fontSize: 16,
    lineHeight: 24,
    minHeight: 24,
    includeFontPadding: false,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  passwordWrapper: {
    flexDirection: "row",
    alignItems: "center",
  },
  passwordInput: {
    flex: 1,
    color: garden.muted,
    fontFamily: font.body,
    fontSize: 16,
    lineHeight: 24,
    minHeight: 24,
    includeFontPadding: false,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: garden.green,
    borderRadius: 16,
    justifyContent: "center",
    height: 56,
    paddingHorizontal: 20,
    boxShadow: "0px 4px 0px rgba(35, 108, 25, 0.16)",
  },
  primaryButtonPressed: {
    opacity: 0.82,
  },
  primaryButtonText: {
    fontFamily: font.bold,
    color: garden.ink,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 24,
  },
  stickyFooter: { gap: 12 },
  footer: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, textAlign: "center" },
  divider: { flexDirection: "row", alignItems: "center", gap: 23, marginTop: 8, height: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: garden.line },
  dividerCopy: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, width: 60 },
  accountPrompt: { backgroundColor: "#eaf4ff", borderRadius: 16, minHeight: 58, padding: 14, marginTop: 19 },
  accountLink: { color: garden.forest, fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  disabled: {
    opacity: 0.55,
  },
});
