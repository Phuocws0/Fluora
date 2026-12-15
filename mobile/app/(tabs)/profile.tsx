import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Image, StyleSheet, View } from "react-native";
import { ScreenContainer } from "../../components/ScreenContainer";
import { ResourceState, useResource } from "../../features/shared/feature-ui";
import { getHomeSummary, getWeeklyLearningAnalytics } from "../../features/learning/activity.service";
import { COMPANIONS } from "../../features/profile/companions";
import { profileService } from "../../features/profile/service";
import { font, GardenButton, ProfileAuthGate } from "../../features/profile/garden-ui";
import { useAuth } from "../../features/auth/AuthContext";
import { ProfileConnectionError } from "../../features/profile/ProfileConnectionError";
import { LocalizedPressable as Pressable, LocalizedText as Text, translateCopy, useAppLanguage } from "../../features/i18n/i18n";

const green = "#265E32";
const ink = "#20352B";

function go(section: string) { router.push({ pathname: "/settings/[section]", params: { section } }); }

function ProfileLink({ title, subtitle, onPress, featured = false, last = false }: { title: string; subtitle: string; onPress: () => void; featured?: boolean; last?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.profileLink, featured && styles.profileLinkFeatured, last && styles.profileLinkLast]}>
    <View style={{ flex: 1 }}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.sub}>{subtitle}</Text></View>
    <Ionicons name="chevron-forward" size={18} color="#236C19" />
  </Pressable>;
}

function Home() {
  const { language } = useAppLanguage();
  const { user, settings, offlineSession, refreshSession } = useAuth();
  const resource = useResource(profileService.profile);
  const progress = useResource(profileService.progress);
  const home = useResource(getHomeSummary);
  const weekly = useResource(getWeeklyLearningAnalytics);
  const learnerName = resource.data?.displayName || user?.displayName || "My profile";
  const companion = COMPANIONS.find(option => option.id === settings?.floCompanion);
  const weeklyXp = weekly.data?.summary.xp;
  const learningLanguage = home.data?.course?.language;
  const learningLevel = home.data?.course?.level;
  const openLearnerProfile = () => {
    if (user?.id) router.push({ pathname: "/community/users/[userId]", params: { userId: user.id } });
  };

  if (resource.connectionError) {
    return <ProfileConnectionError loading={resource.loading} retry={() => {
      void resource.refresh().then(connected => {
        if (!connected) return;
        if (offlineSession) void refreshSession();
        void Promise.all([home.refresh(), progress.refresh(), weekly.refresh()]);
      });
    }} />;
  }

  return <ScreenContainer contentTopPadding={25} aboveTabs fixedFooter={<GardenButton label="Edit profile" onPress={() => go("edit-profile")} />}>
    <View style={styles.eyebrowRow}>
      <Text style={styles.eyebrow}>YOUR PERSONAL SPACE</Text>
    </View>
    <Text translate={!resource.data?.displayName && !user?.displayName} style={styles.profileName}>{learnerName}</Text>
    <Text style={styles.profileMeta}>{learningLanguage ? `Learning ${learningLanguage}` : "Your learning plan"}{learningLevel ? ` · ${learningLevel}` : ""}</Text>
    <ResourceState resource={resource} />
    <ResourceState resource={home} />
    <ResourceState resource={progress} />
    <ResourceState resource={weekly} />
    {resource.data && <>
      <View style={[styles.hero, companion && { backgroundColor: companion.bgColor }]}>
        <Image source={require("../../assets/profile-sprout.png")} style={styles.mascot} resizeMode="contain" accessibilityLabel={translateCopy("Flo, the Fluora garden mascot", language)} />
      </View>
      {companion && <Pressable accessibilityRole="button" onPress={() => go("goals")} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
        <Ionicons name={companion.icon} color={companion.color} size={20} />
        <Text style={styles.rowTitle}>{companion.name}</Text>
      </Pressable>}
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>{progress.data ? `${progress.data.currentStreak} days` : "—"}</Text><Text style={styles.statLabel}>Current streak</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{weeklyXp?.toLocaleString() ?? "—"}</Text><Text style={styles.statLabel}>Weekly XP</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{learningLevel ?? "—"}</Text><Text style={styles.statLabel}>Your level</Text></View>
      </View>
      <ProfileLink featured title="View learner profile" subtitle="Email, learning plan and achievements" onPress={openLearnerProfile} />
      <ProfileLink title="Learning progress" subtitle="Explore your XP and weekly goals" onPress={() => go("analytics")} last />
      <Pressable accessibilityRole="button" onPress={() => go("general")} style={styles.settingsLink}><Text style={styles.settingsLinkText}>Account settings</Text><Text style={styles.settingsChevron}>›</Text></Pressable>
    </>}
  </ScreenContainer>;
}

export default function ProfileScreen() {
  const { user } = useAuth();
  return <ProfileAuthGate inTab><Home key={user?.id} /></ProfileAuthGate>;
}

const styles = StyleSheet.create({
  eyebrowRow: { height: 32, flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
  eyebrow: { color: "#65766C", fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  profileName: { color: ink, fontFamily: font.heavy, fontSize: 24, lineHeight: 32 },
  profileMeta: { color: "#6B7F70", fontFamily: font.body, fontSize: 14, lineHeight: 21, marginTop: 12, marginBottom: 17 },
  hero: { height: 145, backgroundColor: "#EAF8DE", borderRadius: 28, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  mascot: { width: 128, height: 122 },
  sub: { color: "#6B7F70", fontFamily: font.body, fontSize: 12, lineHeight: 18 },
  stats: { flexDirection: "row", gap: 8, marginTop: 13, marginBottom: 13 },
  stat: { flex: 1, minHeight: 82, backgroundColor: "#EAF8DE", borderRadius: 18, paddingHorizontal: 6, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  statValue: { color: green, fontFamily: font.heavy, fontSize: 22, lineHeight: 28 },
  statLabel: { color: "#64766A", fontFamily: font.bold, fontSize: 9, lineHeight: 14, marginTop: 3 },
  profileLink: { minHeight: 100, backgroundColor: "white", borderColor: "#DEE8D9", borderWidth: 1, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 16, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 13 },
  profileLinkFeatured: { backgroundColor: "#EAF8DE" },
  profileLinkLast: { marginBottom: 5 },
  rowTitle: { color: ink, fontFamily: font.bold, fontSize: 15, lineHeight: 22, marginBottom: 3 },
  settingsLink: { height: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  settingsLinkText: { color: green, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  settingsChevron: { color: green, fontFamily: font.body, fontSize: 24, lineHeight: 28 },
});
