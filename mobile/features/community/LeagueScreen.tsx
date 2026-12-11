import { useLiveResource } from "./useLiveResource";
import { useCallback, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { progressPercent } from "./community-display";
import type { Quest } from "./community.types";
import { community } from "./community.service";
import {
  ActionState,
  Button,
  Card,
  Copy,
  Empty,
  Heading,
  ResourceState,
  SessionGate,
  useAction,
} from "../shared/feature-ui";
import { font, garden, GardenCard, Page } from "../profile/garden-ui";
import { formatUiDate, LocalizedPressable as Pressable, LocalizedText as Text, useAppLanguage } from "../i18n/i18n";

export default function LeagueScreen() {
  return <SessionGate>{() => <LeagueHome />}</SessionGate>;
}

function LeagueHome() {
  const { language } = useAppLanguage();
  const { fontScale, width } = useWindowDimensions();
  const [scope, setScope] = useState<"league" | "friends">("league");
  const [showAllRanks, setShowAllRanks] = useState(false);
  const [achievementId, setAchievementId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ title: string; gems: number; balance: number } | null>(null);
  const { questId, section } = useLocalSearchParams<{ questId?: string; section?: string }>();
  const showSection = (next: "quests" | "achievements" | "overview") =>
    router.push({ pathname: "/(tabs)/league", params: { section: next, questId: "" } });
  const action = useAction();
  const resource = useLiveResource(
    useCallback(async () => {
      const [league, board, quests, achievements] = await Promise.all([
        community.league(),
        community.leaderboard(scope),
        community.quests(),
        community.achievements(),
      ]);
      return { ...league, ...board, ...quests, ...achievements };
    }, [scope]),
  );
  const d = resource.data;
  const daysLeft = d ? Math.max(0, Math.ceil((new Date(d.league.period.endsAt).getTime() - new Date(d.league.serverNow).getTime()) / 86_400_000)) : null;
  const currentRank = d?.entries.find((entry) => entry.isCurrentUser)?.rank ?? (scope === "league" ? d?.league.rank : null);

  const renderQuest = (quest: Quest) => (
    <Card>
          <Heading>{quest.title}</Heading>
          <Copy>{quest.progress}/{quest.target} · {quest.rewardGems} gems</Copy>
          <View style={{ height: 7, borderRadius: 4, backgroundColor: garden.mint }}>
            <View style={{ height: 7, borderRadius: 4, backgroundColor: garden.forest, width: `${progressPercent(quest.progress, quest.target)}%` }} />
          </View>
          <Button label={quest.status === "claimed" ? "Claimed ✓" : quest.status === "claimable" ? "Claim reward" : "Keep practicing"} disabled={action.busy || quest.status !== "claimable"} onPress={() => void action.run(async () => { try {
            const { reward } = await community.claim(quest.id);
            setReceipt({ title: quest.title, ...reward });
          } finally { await resource.refresh(); } }, "Quest reward claimed.")} />
        </Card>
  );
  const receiptModal = receipt && <Modal visible onRequestClose={() => setReceipt(null)}>
    <Page title="Quest reward" activeTab="League" onBack={() => setReceipt(null)}
      action={{ label: "View achievements", onPress: () => { setReceipt(null); showSection("achievements"); } }}>
      <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} resizeMode="contain" style={styles.mascot} />
      <Heading translate={false}>{receipt.title}</Heading>
      <GardenCard tint={garden.mint}><Heading>Gems earned</Heading><Copy translate={false}>+{receipt.gems}</Copy></GardenCard>
      <GardenCard tint={garden.mint}><Heading>Wallet balance</Heading><Copy translate={false}>{receipt.balance}</Copy></GardenCard>
    </Page>
  </Modal>;
  if (questId || section === "quests") {
    const quests = d?.quests.filter(item => !questId || item.id === questId) ?? [];
    return <Page title="Daily quests" activeTab="League" back>
      <ResourceState resource={resource} /><ActionState action={action} />
      {d && !quests.length && <Empty text={questId ? "This quest is no longer available." : "No quests available."} />}
      <View style={styles.grid}>{quests.map(quest => <View key={quest.id} style={{ width: width >= 390 && fontScale <= 1 ? "48%" : "100%" }}>
        {renderQuest(quest)}
      </View>)}</View>
      {receiptModal}
    </Page>;
  }
  if (section === "achievements") {
    const selected = d?.achievements.find(item => item.id === achievementId);
    return <Page title="Achievement collection" back activeTab="League">
      <ResourceState resource={resource} />
      {d && !d.achievements.length && <Empty />}
      <View style={styles.grid}>{d?.achievements.map(item => <Pressable key={item.id} accessibilityRole="button"
        onPress={() => setAchievementId(item.id)} style={[styles.badge, { width: width / Math.max(1, fontScale) >= 350 ? "48%" : "100%" }]}>
        <Text style={styles.entryName}>{item.title}</Text>
        <Copy>{item.earned ? "Unlocked" : "In progress"}</Copy><Copy translate={false}>{item.progress}/{item.target}</Copy>
      </Pressable>)}</View>
      {selected && <Modal visible onRequestClose={() => setAchievementId(null)}>
        <Page title={selected.title} translateTitle={false} activeTab="League" onBack={() => setAchievementId(null)}>
          <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} resizeMode="contain" style={styles.mascot} />
          <Heading>{selected.earned ? "Unlocked" : "In progress"}</Heading><Copy>{selected.description}</Copy>
          <Copy translate={false}>{selected.progress}/{selected.target}</Copy>
          {selected.earnedAt && <Copy translate={false}>{formatUiDate(selected.earnedAt, language, { dateStyle: "medium" })}</Copy>}
        </Page>
      </Modal>}
    </Page>;
  }
  if (section === "overview") return <Page title={d ? `${d.league.tier.name} League` : "League"} activeTab="League"
    action={{ label: "Daily quests", onPress: () => showSection("quests") }}>
    <ResourceState resource={resource} />
    {d && <>
        <Heading>Season ends</Heading><Copy translate={false}>{formatUiDate(d.league.period.endsAt, language, { dateStyle: "medium" })}</Copy>
        <GardenCard tint={garden.mint}>
          <Heading>Your rank</Heading>
          <Copy>#{d.league.rank ?? "—"} · {d.league.weeklyXp.toLocaleString()} XP this week</Copy>
          {d.league.nextTier && <Copy>{d.league.inPromotionZone ? "Currently in the promotion zone" : "Currently outside the promotion zone"}</Copy>}
          <Copy>{d.league.nextTier ? `Top ${d.league.rules.cutoff} with weekly XP advance to ${d.league.nextTier.name}` : "You reached the highest league. Keep growing!"}</Copy>
        </GardenCard>

        {d.league.previousSeason && <Card>
          <Heading>Previous season</Heading>
          <Copy>{`Rank ${d.league.previousSeason.rank} · ${d.league.previousSeason.weeklyXp} XP`}</Copy>
          <Copy>{d.league.previousSeason.promotedTier ? `Promoted to ${d.league.previousSeason.promotedTier.name}` : "Your tier stayed the same."}</Copy>
        </Card>}
    </>}
  </Page>;
  return <Page title="Grow with your community" back={false} eyebrow="GROW TOGETHER" activeTab="League" footer="navigator"
    action={d ? { label: "View league details", onPress: () => showSection("overview") } : undefined}>
    {d ? <>
      <ResourceState resource={resource} />
      <Text style={styles.leagueSubtitle}>{d.league.tier.name.toLocaleUpperCase()} LEAGUE · {daysLeft} {daysLeft === 1 ? "DAY" : "DAYS"} LEFT</Text>
      <View style={styles.rankPill}><Text style={styles.rankPillText}>{currentRank ? (scope === "friends" ? `FRIENDS · YOUR RANK: ${currentRank}` : d.league.nextTier ? `TOP ${d.league.rules.cutoff} ADVANCE · YOUR RANK: ${currentRank}` : `HIGHEST LEAGUE · YOUR RANK: ${currentRank}`) : "No rank yet"}</Text></View>

      <View style={styles.detailControls}>
        <Button label="League" disabled={scope === "league"} onPress={() => setScope("league")} />
        <Button label="Friends leaderboard" disabled={scope === "friends"} onPress={() => setScope("friends")} />
      </View>
      <View style={styles.board}>
        {!d.entries.length && <Empty text="No visible standings yet." />}
        {(showAllRanks ? d.entries : d.entries.slice(0, 5)).map((row) => <View key={row.user.id} style={[styles.entryRow, row.isCurrentUser && styles.entryCurrent]}>
          <Text numberOfLines={1} style={[styles.entryRank, { width: 24 * Math.max(1, fontScale) }]}>{String(row.rank).padStart(2, "0")}</Text>
          <Pressable accessibilityRole="button" disabled={row.isCurrentUser} onPress={() => router.push({ pathname: "/community/users/[userId]", params: { userId: row.user.id } })} style={styles.entryNameButton}>
            <Text numberOfLines={1} style={styles.entryName}>{row.user.displayName ?? "Learner"}{row.isCurrentUser ? " · You" : ""}</Text>
          </Pressable>
          <Text style={styles.entryXp}>{row.weeklyXp.toLocaleString()} XP</Text>
        </View>)}
        {d.entries.length > 5 && <Button label={showAllRanks ? "Show fewer rankings" : "Show all rankings"} onPress={() => setShowAllRanks(!showAllRanks)} />}
      </View>

        <Heading>More ways to grow together</Heading>
        <View style={styles.detailControls}>
          <Button label="Daily quests" onPress={() => showSection("quests")} />
          <Button label="Achievement collection" onPress={() => showSection("achievements")} />
          <Button label="Friends" onPress={() => router.push("/community/friends")} />
          <Button label="Study groups" onPress={() => router.push("/community/groups")} />
          <Button label="Rewards" onPress={() => router.push("/community/rewards")} />
          <Button label="Notifications" onPress={() => router.push("/community/notifications")} />
          <Button label="Peer review" onPress={() => router.push("/community/peer-review")} />
        </View>

    </> : <ResourceState resource={resource} />}
  </Page>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: { backgroundColor: garden.mint, padding: 16, borderRadius: 16, minHeight: 110 },
  mascot: { width: 128, height: 122, alignSelf: "center", marginVertical: 12 },
  leagueSubtitle: { color: garden.muted, fontFamily: font.body, fontSize: 15, lineHeight: 22, marginTop: 12 },
  rankPill: { alignItems: "center", backgroundColor: garden.mint, borderRadius: 16, minHeight: 30, paddingHorizontal: 8, paddingVertical: 6, justifyContent: "center", marginTop: 19 },
  rankPillText: { color: garden.forest, fontFamily: font.bold, fontSize: 10, lineHeight: 15, textAlign: "center" },
  board: { gap: 12, marginTop: 26 },
  entryRow: { alignItems: "center", borderRadius: 16, flexDirection: "row", gap: 14, minHeight: 52, paddingHorizontal: 16 },
  entryCurrent: { backgroundColor: garden.mint, minHeight: 66 },
  entryRank: { color: garden.muted, fontFamily: font.bold, fontSize: 15, lineHeight: 22, width: 24 },
  entryNameButton: { flex: 1 },
  entryName: { color: garden.ink, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  entryXp: { color: garden.forest, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  detailControls: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 10 },
});
