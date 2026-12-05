import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { LocalizedText as Text } from "../i18n/i18n";
import { GardenButton } from "../shared/GardenButton";
import { font, garden, gardenSpace } from "../shared/garden-tokens";
import { Page } from "./garden-ui";

export function ProfileConnectionError({ retry, loading }: { retry: () => void; loading: boolean }) {
  const router = useRouter();
  return (
    <Page
      title="Your connection needs a moment"
      titleColor={garden.error}
      titleBottomSpacing={gardenSpace.gap}
      onBack={() => router.canGoBack() ? router.back() : router.replace("/(tabs)/learn")}
      action={{ label: "Open offline lessons", onPress: () => router.push({ pathname: "/practice/[section]", params: { section: "downloads" } }) }}
      footer="navigator"
    >
      <View style={styles.copy}>
        <Text accessibilityRole="alert" style={styles.body}>Check your connection or continue with downloaded lessons.</Text>
        <Text style={styles.body}>Downloaded lessons are still available.</Text>
        <Text style={styles.body}>Reconnect to submit answers and earn XP.</Text>
        <View style={styles.retry}><GardenButton label="Try again" variant="secondary" onPress={retry} loading={loading} /></View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  copy: { gap: gardenSpace.gap },
  retry: { marginTop: 4 },
  body: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24, includeFontPadding: false },
});
