import { AuthLoading } from "../../features/auth/AuthLoading";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { Redirect, useLocalSearchParams, usePreventRemove, useRouter, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { authErrorMessage } from "../../features/auth/auth-error";
import { loadRegistrationDraft, saveRegistrationDraft, clearRegistrationDraft } from "../../features/auth/registration-draft";
import { useAuth } from "../../features/auth/AuthContext";
import { loadOnboardingDraft, saveOnboardingDraft } from "../../features/onboarding/onboarding.storage";
import { ScreenContainer } from "../../components/ScreenContainer";
import { LocalizedPressable as Pressable, LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/i18n/i18n";
import { PRIVACY_VERSION, TERMS_VERSION } from "../../features/auth/legal-content";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pending = useRef(false);
  const { register, user, settings, isAuthenticated, isLoading } = useAuth();
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const fromOnboarding = onboarding === "1";
  const [restored, setRestored] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [created, setCreated] = useState(false);
  const started = useRef(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [legalAccepted, setLegalAccepted] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isLoading && !isAuthenticated) {
      void loadRegistrationDraft().then((saved) => {
        if (!active) return;
        if (saved?.fromOnboarding === fromOnboarding) {
          setDisplayName(saved.displayName);
          setEmail(saved.email);
        }
        setRestored(true);
      });
    }
    return () => { active = false; };
  }, [fromOnboarding, isAuthenticated, isLoading]);

  useEffect(() => {
    if (restored && !started.current && !isAuthenticated) {
      void saveRegistrationDraft({ displayName, email, fromOnboarding });
    }
  }, [displayName, email, fromOnboarding, restored, isAuthenticated]);

  // Route removal covers the back button, hardware Back and swipe gestures.
  usePreventRemove(!leaving && !isAuthenticated && !created, async ({ repeat }) => {
    if (pending.current) return;
    pending.current = true;
    try {
      if (fromOnboarding) {
        const progress = await loadOnboardingDraft(null);
        if (progress?.destination === "register") {
          await saveOnboardingDraft(null, { step: progress.step, draft: progress.draft });
        }
      }
      await clearRegistrationDraft();
      setLeaving(true);
      repeat();
    } catch {
      setError("Your setup could not be saved. Please try again.");
    } finally {
      pending.current = false;
    }
  });

  const validate = (): string | null => {
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      return "Please enter your name.";
    }
    if (trimmedName.length > 50) {
      return "Display name must be 50 characters or fewer.";
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return "Please enter your email address.";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return "Please enter a valid email address.";
    }

    if (password.length < 8) {
      return "Password must be at least 8 characters long.";
    }
    if (password.length > 128) {
      return "Password must be 128 characters or fewer.";
    }
    if (!legalAccepted) return "Please accept the Terms of Use and Privacy Notice to continue.";

    return null;
  };

  async function handleRegister() {
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    if (pending.current) return;
    pending.current = true;
    started.current = true;
    setIsSubmitting(true);
    try {
      const progress = fromOnboarding ? await loadOnboardingDraft(null) : null;
      await register(
        displayName.trim(),
        email.trim(),
        password,
        { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION },
        progress?.step === 8 && progress.destination === "register" ? progress.draft : undefined,
      );
      setPassword("");
      setCreated(true);
    } catch (cause) {
      started.current = false;
      setError(authErrorMessage(cause, "register"));
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  if (isSubmitting) return <AuthLoading title="Creating your account..." />;

  if (created) return (
    <ScreenContainer fixedFooterBottom={20} fixedFooter={
      <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => router.replace("/(auth)/account-preferences" as Href)}>
        <Text style={styles.primaryButtonText}>Set up your profile</Text>
      </Pressable>
    }>
      <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")}
        style={{ width: 136, height: 136, alignSelf: "center" }} resizeMode="contain" />
      <Text style={styles.title}>Welcome to Fluora!</Text>
      <Text style={styles.description}>Your account has been created.</Text>
      <View style={styles.inputCard}>
        <Text translate={false} style={styles.label}>{user?.displayName}</Text>
        <Text translate={false} style={styles.description}>{user?.email}</Text>
      </View>
      {settings?.onboardingCompleted && <View style={styles.inputCard}>
        <Text style={styles.label}>Starting Level:</Text><Text translate={false}>{settings.startingLevel}</Text>
        <Text style={styles.label}>Daily Goal:</Text><Text>{settings.dailyGoalMinutes} min</Text>
      </View>}
    </ScreenContainer>
  );
  if (isAuthenticated && !started.current) return <Redirect href="/" />;
  if (!restored || isLoading) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <ScreenContainer contentTopPadding={28} fixedFooterBottom={insets.bottom + 16} fixedFooter={
      <View style={styles.stickyFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
          disabled={isSubmitting}
          onPress={handleRegister}
          style={({ pressed }) => [styles.primaryButton, pressed && !isSubmitting ? styles.primaryButtonPressed : null, isSubmitting && styles.disabled]}
        >
          <Text style={styles.primaryButtonText}>Create account</Text>
        </Pressable>
        <Text style={styles.footerBrand}>FLUORA · GROW AT YOUR OWN PACE</Text>
      </View>
    }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        disabled={isSubmitting}
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace(fromOnboarding ? "/(auth)/onboarding" : "/(auth)/welcome");
        }}
        style={styles.backButton}
      >
        <Text style={styles.backGlyph}>‹</Text>
        <Text style={styles.eyebrow}>YOUR PERSONAL SETUP</Text>
      </Pressable>
      <Text style={styles.title}>Create your account</Text>
      <Text style={styles.description}>
        Save your progress and learn across your{ "\n" }devices.
      </Text>

      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabelActive}>01 Account</Text>
        <Text style={styles.progressLabel}>/ 02 Verify / 03 Learn</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={styles.progressFill} />
      </View>

      {error ? (
        <View style={styles.errorContainer} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color="#b42318" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.form}>
        <View style={styles.field}>
          <View style={styles.inputCard}>
            <Text style={styles.label}>Your name</Text>
          <TextInput
            accessibilityLabel="Display Name"
            autoCapitalize="words"
            autoComplete="name"
            autoCorrect={false}
            editable={!isSubmitting}
            maxLength={50}
            onChangeText={(val) => {
              setDisplayName(val);
              if (error) setError(null);
            }}
            placeholder="Minh Nguyễn"
            placeholderTextColor="#8a9a90"
            style={styles.input}
            value={displayName}
          />
          </View>
        </View>

        <View style={styles.field}>
          <View style={styles.inputCard}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!isSubmitting}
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
        </View>

        <View style={styles.field}>
          <View style={[styles.inputCard, styles.passwordWrapper]}>
            <Text style={styles.label}>Create password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoComplete="new-password"
              autoCorrect={false}
              editable={!isSubmitting}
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
        <Text style={styles.passwordHint}>Use 8–128 characters.</Text>
        <View style={styles.legalRow}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel="Agree to Terms & Privacy" accessibilityState={{ checked: legalAccepted }} hitSlop={10} onPress={() => setLegalAccepted(value => !value)} style={styles.checkbox}>
            <View style={[styles.checkboxMark, legalAccepted && styles.checkboxChecked]}>{legalAccepted ? <Text style={styles.checkmark}>✓</Text> : null}</View>
          </Pressable>
          <Text style={styles.legalText}>Agree to <Text style={styles.legalLink} onPress={() => router.push("/(auth)/terms" as Href)}>Terms of Use</Text>{" & "}<Text style={styles.legalLink} onPress={() => router.push("/(auth)/privacy" as Href)}>Privacy Notice</Text></Text>
        </View>

      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 8,
    height: 32,
    marginBottom: 12,
  },
  backGlyph: { width: 28, color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 32 },
  eyebrow: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  title: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#20352b",
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "800",
  },
  description: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
  },
  progressLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  progressLabelActive: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
  },
  progressLabel: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "#dee8d9",
    marginTop: 12,
    marginBottom: 0,
  },
  progressFill: {
    width: "32.16%",
    height: 4,
    borderRadius: 2,
    backgroundColor: "#58cc02",
  },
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
    marginTop: 20,
    gap: 12,
  },
  field: {},
  inputCard: {
    backgroundColor: "#ffffff",
    borderColor: "#dee8d9",
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 4,
  },
  label: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  input: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 16,
    lineHeight: 24,
    minHeight: 24,
    includeFontPadding: false,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  passwordWrapper: {
    paddingBottom: 14,
  },
  passwordRow: {
    alignItems: "center",
    flexDirection: "row",
  },
  passwordInput: {
    fontFamily: "Nunito_400Regular",
    flex: 1,
    color: "#65766c",
    fontSize: 16,
    lineHeight: 24,
    minHeight: 24,
    includeFontPadding: false,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#58cc02",
    borderRadius: 16,
    justifyContent: "center",
    boxShadow: "0px 4px 0px rgba(35, 108, 25, 0.16)",
    minHeight: 56,
    paddingHorizontal: 20,
  },
  primaryButtonPressed: {
    opacity: 0.82,
  },
  primaryButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 24,
  },
  disabled: {
    opacity: 0.55,
  },
  stickyFooter: { gap: 12 },
  footerBrand: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18, textAlign: "center" },
  passwordHint: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18, marginTop: -6 },
  legalRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, marginBottom: 8, padding: 8, minHeight: 34, borderRadius: 16, backgroundColor: "#eaf8de" },
  checkbox: {},
  checkboxMark: { width: 18, height: 18, borderWidth: 1, borderColor: "#9aab9d", borderRadius: 5, alignItems: "center", justifyContent: "center", backgroundColor: "white" },
  checkboxChecked: { backgroundColor: "#58cc02", borderColor: "#236c19" },
  checkmark: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 15, lineHeight: 19 },
  legalText: { flex: 1, color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18 },
  legalLink: { color: "#236c19", fontFamily: "Nunito_700Bold", textDecorationLine: "underline" },
});
