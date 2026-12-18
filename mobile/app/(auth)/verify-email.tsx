import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ApiError } from "../../services/api";
import { authErrorMessage } from "../../features/auth/auth-error";
import {
  resendEmailVerification,
  verifyEmail,
} from "../../services/auth";
import { useAuth } from "../../features/auth/AuthContext";
import { ScreenContainer } from "../../components/ScreenContainer";
import { OriginalSvg } from "../../components/OriginalSvg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalizedPressable as Pressable, LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/i18n/i18n";

export default function VerifyEmailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pending = useRef(false);
  const { isAuthenticated, refreshSession, settings } = useAuth();

  const params = useLocalSearchParams<{ token?: string | string[]; next?: string | string[] }>();
  const routeToken = Array.isArray(params.token) ? params.token[0] ?? "" : params.token ?? "";
  const next = Array.isArray(params.next) ? params.next[0] : params.next;
  const [token, setToken] = useState(routeToken);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    setToken(routeToken);
    setIsSuccess(false);
    setError(null);
    setInfoMessage(null);
  }, [routeToken]);

  async function handleVerify() {
    const trimmed = token.trim();
    if (!trimmed) {
      setError("Please enter the verification token.");
      return;
    }

    setError(null);
    setInfoMessage(null);
    if (pending.current) return;
    pending.current = true;
    setIsVerifying(true);

    try {
      await verifyEmail(trimmed);
      setToken("");
      if (isAuthenticated) {
        await refreshSession();
      }
      setIsSuccess(true);
    } catch (cause) {
      setError(authErrorMessage(cause, "verify"));
    } finally {
      pending.current = false;
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    setError(null);
    setInfoMessage(null);
    if (pending.current) return;
    pending.current = true;
    setIsResending(true);

    try {
      await resendEmailVerification();
      setInfoMessage(
        "A new verification token has been generated! Look for [dev-mail] in your backend terminal logs.",
      );
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "ALREADY_VERIFIED") {
        setIsSuccess(true);
        await refreshSession();
      } else {
        setError(authErrorMessage(cause, "resend"));
      }
    } finally {
      pending.current = false;
      setIsResending(false);
    }
  }

  const handleContinue = () => {
    if (next === "account-created" && isAuthenticated) router.replace("/(auth)/account-created" as never);
    else router.replace(isAuthenticated ? "/" : "/(auth)/login");
  };

  const isBusy = isVerifying || isResending;

  if (isSuccess) {
    return (
      <ScreenContainer>
        <View style={styles.successContainer}>
          <View style={styles.successIconWrapper}>
            <Ionicons name="checkmark-circle" size={72} color="#236c19" />
          </View>
          <Text style={styles.successTitle}>Email Verified!</Text>
          <Text style={styles.successDescription}>
            Your email address has been confirmed. Your Fluora account is ready to nurture your daily language habits.
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={handleContinue}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed ? styles.primaryButtonPressed : null,
              styles.fullWidth,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {!isAuthenticated ? "Sign in" : !settings?.onboardingCompleted
                ? "Continue setup"
                : "Continue learning"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#20352b" />
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer contentTopPadding={28} fixedFooterBottom={insets.bottom + 16} fixedFooter={
      <View style={styles.stickyFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy, busy: isVerifying }}
          disabled={isBusy}
          onPress={handleVerify}
          style={({ pressed }) => [styles.primaryButton, pressed && !isBusy ? styles.primaryButtonPressed : null, isBusy && styles.disabled]}
        >
          {isVerifying ? <ActivityIndicator color="#20352b" /> : <Text style={styles.primaryButtonText}>Confirm</Text>}
        </Pressable>
        <Text style={styles.footerBrand}>FLUORA · GROW AT YOUR OWN PACE</Text>
      </View>
    }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to account setup"
        onPress={() => router.canGoBack() ? router.back() : router.replace("/")}
        style={styles.topNavigation}
      >
        <Text style={styles.backGlyph}>‹</Text>
        <Text style={styles.eyebrow}>YOUR PERSONAL SETUP</Text>
      </Pressable>
      <Text style={styles.title}>Verify email</Text>
      <Text style={styles.description}>
        {routeToken ? "Confirm the verification request from your link." : "Paste your local verification token to finish setting up."}
      </Text>

      <View style={styles.codeCard}>
        <TextInput
          accessibilityLabel="Verification token"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isBusy}
          onChangeText={(val) => {
            setToken(val);
            if (error) setError(null);
          }}
          placeholder="••••••"
          placeholderTextColor="#236c19"
          secureTextEntry
          selectTextOnFocus
          style={styles.tokenInput}
          value={token}
        />
      </View>
      <View style={styles.resendRow}>
        {!isAuthenticated ? <Pressable accessibilityRole="button" onPress={() => router.push("/(auth)/login")}><Text style={styles.resendLink}>Sign in to resend verification</Text></Pressable> : isResending ? <ActivityIndicator color="#236c19" /> : <Pressable accessibilityRole="button" disabled={isBusy} onPress={handleResend}><Text style={styles.resendLink}>Resend verification token</Text></Pressable>}
        {infoMessage ? <Text style={styles.infoText}>{infoMessage}</Text> : null}
      </View>

      {error ? (
        <View style={styles.errorContainer} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color="#b42318" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.securityCard}>
        <View style={styles.securityCardCopy}>
          <Text style={styles.securityCardTitle}>Keep your account safe</Text>
          <Text style={styles.securityCardBody}>Never share this token with anyone.</Text>
        </View>
        <View style={styles.securityCardArrow} accessible={false}><OriginalSvg source={require("../../assets/onboarding/open-card.svg")} /></View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topNavigation: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", gap: 8, height: 32, marginBottom: 16 },
  backGlyph: { width: 28, color: "#236c19", fontFamily: "Nunito_800ExtraBold", fontSize: 24, lineHeight: 32 },
  eyebrow: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18 },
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
    marginTop: 16,
  },
  securityCard: {
    minHeight: 100,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderColor: "#dee8d9",
    borderWidth: 1,
    borderRadius: 20,
    backgroundColor: "#ffffff",
    paddingLeft: 20,
    paddingRight: 40,
    paddingVertical: 14,
    boxShadow: "0px 5px 8px rgba(35, 108, 25, 0.06)",
    marginTop: 16,
  },
  securityCardCopy: {
    flex: 1,
    gap: 6,
  },
  securityCardArrow: { position: "absolute", top: 39, right: 19 },
  securityCardTitle: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
  },
  securityCardBody: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 14,
    lineHeight: 20,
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
  infoText: {
    fontFamily: "Nunito_700Bold",
    color: "#027a48",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6,
  },
  form: {
    marginTop: 24,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: "Nunito_700Bold",
    color: "#20352b",
    fontSize: 13,
    fontWeight: "700",
  },
  input: {
    fontFamily: "Nunito_400Regular",
    backgroundColor: "#ffffff",
    borderColor: "#d8dfda",
    borderRadius: 12,
    borderWidth: 1.5,
    color: "#20352b",
    fontSize: 14,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  codeCard: { backgroundColor: "#eaf8de", borderRadius: 16, justifyContent: "center", marginTop: 16, minHeight: 84, paddingHorizontal: 16 },
  tokenInput: { fontFamily: "Nunito_800ExtraBold", color: "#236c19", fontSize: 32, lineHeight: 40, letterSpacing: 8, minHeight: 54, paddingVertical: 0, includeFontPadding: false, textAlign: "center" },
  resendRow: { marginTop: 16 },
  resendLink: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18 },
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
    color: "#65766c",
    fontSize: 14,
    fontWeight: "600",
  },
  successContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 48,
    paddingHorizontal: 8,
  },
  successIconWrapper: {
    marginBottom: 20,
  },
  successTitle: {
    fontFamily: "Nunito_800ExtraBold",
    color: "#20352b",
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center",
  },
  successDescription: {
    fontFamily: "Nunito_400Regular",
    color: "#65766c",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    textAlign: "center",
    marginBottom: 32,
  },
  fullWidth: {
    width: "100%",
  },
  stickyFooter: { gap: 12 },
  footerBrand: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18, textAlign: "center" },
});
