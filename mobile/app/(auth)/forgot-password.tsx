import { useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { authErrorMessage } from "../../features/auth/auth-error";
import { forgotPassword } from "../../services/auth";
import { ScreenContainer } from "../../components/ScreenContainer";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalizedPressable as Pressable, LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/i18n/i18n";

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pending = useRef(false);

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const validate = (): string | null => {
    const trimmed = email.trim();
    if (!trimmed) {
      return "Please enter your email address.";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return "Please enter a valid email address.";
    }
    return null;
  };

  async function handleSendResetToken() {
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
      await forgotPassword(email.trim());
      setIsSubmitted(true);
    } catch (cause) {
      setError(authErrorMessage(cause, "recover"));
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  if (isSubmitted) {
    return (
      <ScreenContainer>
        <View style={styles.successContainer}>
          <View style={styles.successIconWrapper}>
            <Ionicons name="mail-open-outline" size={68} color="#236c19" />
          </View>
          <Text style={styles.successTitle}>Reset request received</Text>
          <Text style={styles.successDescription}>
            If an account exists for <Text style={styles.boldText}>{email.trim()}</Text>, a reset token has been created.
          </Text>

          <View style={styles.devCallout}>
            <View style={styles.devCalloutHeader}>
              <Ionicons name="mail-outline" size={18} color="#236c19" />
              <Text style={styles.devCalloutTitle}>Local demo email</Text>
            </View>
            <Text style={styles.devCalloutBody}>
              Email delivery is disabled. Copy the reset token from the backend terminal line prefixed with{" "}
              <Text style={styles.devCalloutCode}>[dev-mail]</Text>.
            </Text>
          </View>


          <View style={styles.stepsCard}>
            <Text style={styles.stepsTitle}>What happens next?</Text>
            <Text style={styles.stepsText}>1 · Check the backend log</Text>
            <Text style={styles.stepsText}>2 · Copy the reset token</Text>
            <Text style={styles.stepsText}>3 · Choose a new password</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/(auth)/reset-password")}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed ? styles.primaryButtonPressed : null,
              styles.fullWidth,
            ]}
          >
            <Text style={styles.primaryButtonText}>Choose a new password</Text>
            <Ionicons name="arrow-forward" size={18} color="#20352b" />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setIsSubmitted(false);
            }}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.secondaryButtonPressed : null,
              styles.fullWidth,
              styles.resendButton,
            ]}
          >
            <Text style={styles.secondaryButtonText}>Use a different email</Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Link href="/(auth)/login" style={styles.link}><Text>Back to Sign In</Text></Link>
          </View>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer contentTopPadding={28} fixedFooterBottom={insets.bottom + 16} fixedFooter={
      <View style={styles.stickyFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
          disabled={isSubmitting}
          onPress={handleSendResetToken}
          style={({ pressed }) => [styles.primaryButton, pressed && !isSubmitting ? styles.primaryButtonPressed : null, isSubmitting && styles.disabled]}
        >
          {isSubmitting ? <ActivityIndicator color="#20352b" /> : <Text style={styles.primaryButtonText}>Request reset token</Text>}
        </Pressable>
        <Text style={styles.footerBrand}>FLUORA · GROW AT YOUR OWN PACE</Text>
      </View>
    }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to sign in"
        onPress={() => router.canGoBack() ? router.back() : router.replace("/(auth)/login")}
        style={styles.topNavigation}
      >
        <Text style={styles.backGlyph}>‹</Text>
        <Text style={styles.eyebrow}>YOUR PERSONAL SETUP</Text>
      </Pressable>
      <Text style={styles.title}>Recover your account</Text>
      <Text style={styles.description}>
        Request your account reset token.
      </Text>

      <View style={styles.recoveryCard}>
        <Text style={styles.recoveryLabel}>RECOVERY EMAIL</Text>
        <Text style={styles.recoveryAt}>@</Text>
        <Text style={styles.recoveryCaption}>Use the email for your account.</Text>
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
          <Text style={styles.label}>Where should we send the link?</Text>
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
      </View>

      <View style={styles.stepsCard}>
        <Text style={styles.stepsTitle}>What happens next?</Text>
        <Text style={styles.stepsText}>1 · Request a reset token</Text>
        <Text style={styles.stepsText}>2 · Copy the reset token</Text>
        <Text style={styles.stepsText}>3 · Choose a new password</Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topNavigation: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", gap: 8, height: 32, marginBottom: 12 },
  backGlyph: { width: 28, color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 32 },
  eyebrow: { fontFamily: "Nunito_700Bold", color: "#65766c", fontSize: 12, lineHeight: 18 },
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
  recoveryCard: {
    width: 240,
    minHeight: 160,
    maxWidth: "100%",
    alignSelf: "center",
    justifyContent: "flex-start",
    backgroundColor: "#eaf8de",
    borderRadius: 16,
    padding: 14,
    marginTop: 20,
  },
  recoveryLabel: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  recoveryAt: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#236c19",
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800",
    marginTop: 6,
  },
  recoveryCaption: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    marginTop: 6,
  },
  stepsCard: {
    gap: 0,
    marginTop: 32,
    padding: 14,
    marginBottom: 12,
  },
  stepsTitle: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
    marginBottom: 6,
  },
  stepsText: {
    fontFamily: "Nunito_700Bold",
    color: "#65766c",
    fontSize: 12,
    lineHeight: 18,
  },
  devCallout: {
    backgroundColor: "#eaf8de",
    borderColor: "#d5edc5",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 18,
    gap: 6,
  },
  devCalloutHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  devCalloutTitle: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 13,
    fontWeight: "700",
  },
  devCalloutBody: {
    fontFamily: "Nunito_400Regular",
    color: "#52625d",
    fontSize: 13,
    lineHeight: 19,
  },
  devCalloutCode: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontWeight: "700",
    color: "#236c19",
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
    marginTop: 30,
    gap: 16,
  },
  field: {},
  inputCard: { backgroundColor: "#ffffff", borderColor: "#dee8d9", borderRadius: 16, borderWidth: 1, minHeight: 76, paddingHorizontal: 18, paddingVertical: 14, gap: 4 },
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
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#58cc02",
    borderRadius: 16,
    flexDirection: "row",
    gap: 8,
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
  secondaryButton: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#d8dfda",
    borderRadius: 14,
    borderWidth: 1.5,
    justifyContent: "center",
    minHeight: 50,
    paddingHorizontal: 20,
  },
  secondaryButtonPressed: {
    backgroundColor: "#f7f9f7",
  },
  secondaryButtonText: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 15,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.55,
  },
  footerRow: {
    alignItems: "center",
    marginTop: 28,
  },
  link: {
    fontFamily: "Nunito_700Bold",
    color: "#236c19",
    fontSize: 14,
    fontWeight: "700",
  },
  successContainer: {
    alignItems: "stretch",
    justifyContent: "center",
    paddingTop: 20,
    paddingHorizontal: 8,
  },
  successIconWrapper: {
    marginBottom: 20,
  },
  successTitle: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#20352b",
    fontSize: 26,
    fontWeight: "900",
    textAlign: "left",
  },
  successDescription: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    textAlign: "left",
    marginBottom: 8,
  },
  boldText: {
    color: "#20352b",
    fontWeight: "700",
  },
  fullWidth: {
    width: "100%",
  },
  stickyFooter: { gap: 12 },
  footerBrand: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18, textAlign: "center" },
  resendButton: {
    marginTop: 12,
  },
});
