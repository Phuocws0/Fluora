import { ActivityIndicator, Modal, StyleSheet, View } from "react-native";
import { useSyncExternalStore } from "react";
import { isServerWaking, subscribeServerWake } from "../../services/api";
import { LocalizedText as Text } from "../i18n/i18n";
import { font, garden } from "../profile/garden-ui";

export function AuthLoading({ title }: { title: string }) {
  const waking = useSyncExternalStore(subscribeServerWake, isServerWaking, () => false);
  return (
    <Modal visible statusBarTranslucent onRequestClose={() => {}}>
      <View style={styles.background}>
        <View style={styles.card} accessibilityLiveRegion="polite">
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.description}>{waking ? "Starting the cloud server. The first connection may take about a minute." : "Just a moment."}</Text>
          <View style={styles.progress} accessibilityRole="progressbar" accessibilityState={{ busy: true }}>
            <ActivityIndicator color={garden.ink} />
            <Text style={styles.label}>Loading…</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: garden.ink, justifyContent: "center", padding: 24 },
  card: { backgroundColor: "white", padding: 24, borderRadius: 24, gap: 12 },
  title: { fontFamily: font.heavy, fontSize: 24, color: garden.ink },
  description: { fontFamily: font.body, fontSize: 16, color: garden.ink },
  progress: { minHeight: 56, borderRadius: 16, padding: 8, backgroundColor: garden.green,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  label: { fontFamily: font.bold, fontSize: 16, color: garden.ink },
});
