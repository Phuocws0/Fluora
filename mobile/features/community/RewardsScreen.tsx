import { getAccessToken } from "../../services/session";
import { pendingRedemption, redeemWithRetry } from "./reward-intents";
import { useLiveResource } from "./useLiveResource";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { community } from "./community.service";
import type { Reward } from "./community.types";
import {
  ActionState,
  Button,
  Card,
  Copy,
  Empty,
  Heading,
  ResourceState,
  confirmAction,
  ui,
  useAction,
} from "../shared/feature-ui";
import { font, garden, GardenSubtitle, Page as GardenPage } from "../profile/garden-ui";
import { formatUiDate, LocalizedPressable as Pressable, LocalizedText as Text, useAppLanguage } from "../i18n/i18n";
export default function RewardsScreen() {
  const { redemptionId, rewardId } = useLocalSearchParams<{ redemptionId?: string; rewardId?: string }>();
  const { language } = useAppLanguage();
  const { fontScale, width } = useWindowDimensions();
  const stacked = fontScale > 1.15 || width < 375;
  const wideTileHeight = 96 * Math.max(1, fontScale);
  const r = useLiveResource(
    useCallback(async () => {
      const sessionToken = await getAccessToken();
      const [shop, history, wallet] = await Promise.all([
        community.rewards(),
        community.redemptions(),
        community.wallet(),
      ]);
      const pendingKeys = new Map<string, string>();
      await Promise.all(shop.rewards.map(async reward => {
        const key = await pendingRedemption(wallet.ownerId, reward.id);
        if (key) pendingKeys.set(reward.id, key);
      }));
      return { ...shop, ...history, wallet, pendingKeys, sessionToken };
    }, []),
  );
  const a = useAction();
  const primaryReward = r.data?.rewards[0];
  const redemptions = r.data?.redemptions.filter(item => !redemptionId || item.id === redemptionId) ?? [];
  const retryKey = (reward: Reward) => r.data?.pendingKeys.get(reward.id);
  const unavailable = (reward: Reward) => a.busy || (!reward.affordable && !retryKey(reward));
  const redeem = (reward: Reward) => confirmAction(
    retryKey(reward) ? "Retry redemption?" : "Redeem reward?",
    retryKey(reward) ? "Check the result of your previous redemption?" : `Spend ${reward.costGems} gems on ${reward.name}?`,
    () => void a.run(async () => {
      const ownerId = r.data?.wallet.ownerId;
      if (!ownerId) throw new Error("Please refresh your wallet before redeeming.");
      try {
        const result = await redeemWithRetry(ownerId, reward.id, key => community.redeem(reward.id, key, r.data?.sessionToken), retryKey(reward));
        router.replace({ pathname: "/community/rewards", params: { redemptionId: result.redemption.id } });
      } finally {
        await r.refresh();
      }
    }, "Reward redeemed."),
  );
  const preview = (reward: Reward) => router.push({ pathname: "/community/rewards", params: { rewardId: reward.id } });
  if (rewardId && !redemptionId) {
    const reward = r.data?.rewards.find(item => item.id === rewardId);
    return <GardenPage title="Redeem reward" activeTab="League" action={reward ? {
      label: retryKey(reward) ? "Retry redemption" : "Redeem reward", disabled: unavailable(reward), onPress: () => redeem(reward),
    } : undefined}>
      <ResourceState resource={r} /><ActionState action={a} />
      {reward && r.data ? <Card>
        <Heading translate={false}>{reward.name}</Heading><Copy>{reward.description}</Copy>
        <Heading>Wallet balance</Heading><Copy>{r.data.balance} gems</Copy>
        <Heading>Cost</Heading><Copy>{reward.costGems} gems</Copy>
        {retryKey(reward) ? <Copy>Check the result of your previous redemption?</Copy> :
          reward.affordable ? <><Heading>Balance after redemption</Heading><Copy>{r.data.balance - reward.costGems} gems</Copy></> :
          <Copy>More gems needed</Copy>}
      </Card> : r.data && <Empty text="This reward is no longer available." />}
    </GardenPage>;
  }
  return (
    <GardenPage
      title="A little help to keep growing"
      eyebrow="YOUR PERSONAL SPACE"
      activeTab="League"
      action={!redemptionId && primaryReward ? {
        label: retryKey(primaryReward) ? "Retry redemption" : primaryReward.name.toLowerCase().includes("streak") ? "Get streak protection" : `Get ${primaryReward.name}`,
        disabled: unavailable(primaryReward),
        onPress: () => preview(primaryReward),
      } : undefined}
    >
      <ResourceState resource={r} />
      <ActionState action={a} />
      {r.data && (
        <>
          {!redemptionId && <>
          <GardenSubtitle compact>Your wallet: {r.data.balance} gems</GardenSubtitle>
          <View style={stacked ? { gap: 10 } : [styles.rewardLayout, { height: 450 + wideTileHeight - 96 }]}>
            <View style={[styles.walletPill, stacked && { position: "relative", height: "auto", paddingVertical: 8 }]}><Text style={styles.walletText}>WALLET / {r.data.balance} GEMS</Text></View>
            {r.data.rewards.slice(0, 4).map((reward, index) => <Pressable
              key={reward.id}
              accessibilityRole="button"
              accessibilityLabel={language === "vi" ? `${reward.name}, ${reward.costGems} ngọc` : `${reward.name}, ${reward.costGems} gems`}
              accessibilityHint={retryKey(reward) ? "Check the result of your previous redemption?" : undefined}
              accessibilityState={{ disabled: unavailable(reward) }}
              disabled={unavailable(reward)}
              onPress={() => preview(reward)}
              style={[
                styles.rewardTile,
                index === 0 && styles.rewardFeature,
                index === 1 && styles.rewardTopRight,
                index === 2 && styles.rewardBottomRight,
                index === 3 && styles.rewardWide,
                index === 3 && { height: wideTileHeight },
                index === 1 && styles.rewardBlue,
                index === 3 && styles.rewardBlue,
                stacked && { position: "relative", top: 0, left: 0, width: "100%", height: "auto", minHeight: 68 },
                unavailable(reward) && styles.rewardUnavailable,
              ]}
            >
              <Text numberOfLines={stacked ? undefined : 2} style={styles.rewardName}>{reward.name}</Text>
              <Text style={styles.rewardCost}>{reward.costGems} gems</Text>
              {retryKey(reward) ? <Text style={styles.rewardCost}>Retry redemption</Text> : !reward.affordable && <Text style={styles.rewardCost}>More gems needed</Text>}
              {index === 0 && !stacked && <Ionicons name="shield-checkmark" size={72} color={garden.forest} style={styles.rewardIcon} />}
            </Pressable>)}
            {!r.data.rewards.length && <View style={stacked ? undefined : styles.noRewards}><Empty text="New rewards will appear here." /></View>}
          </View>
          {r.data.rewards.slice(4).map(reward => <Card key={reward.id}>
            <Heading>{reward.name}</Heading><Copy>{reward.description}</Copy>
            <Copy>{reward.costGems} gems · {reward.fulfillment === "instant" ? "Available immediately" : "Fulfilled later"}</Copy>
            <Button label={retryKey(reward) ? "Retry redemption" : reward.affordable ? "Redeem" : "More gems needed"} disabled={unavailable(reward)} onPress={() => preview(reward)} />
          </Card>)}
          </>}
          <Button label="Refresh" disabled={a.busy || r.loading} onPress={() => void r.refresh()} />
          <Heading>Your redemptions</Heading>
          {!redemptions.length && <Empty text={redemptionId ? "This redemption is no longer available." : "No redemptions yet."} />}
          {redemptions.map((item) => (
            <Card key={item.id}>
              <Copy>
                {item.reward.name} · {item.costGems} gems
              </Copy>
              <Copy>{item.status === "pending" ? "Awaiting fulfillment" : item.status === "fulfilled" ? "Fulfilled" : item.status === "cancelled" ? "Cancelled and refunded" : "Status unavailable"}</Copy>
              {item.cancellable && (
                <Button
                  label="Cancel & refund"
                  danger
                  disabled={a.busy}
                  onPress={() =>
                    confirmAction(
                      "Cancel redemption?",
                      "The pending redemption will be cancelled and refunded once.",
                      () =>
                        void a.run(async () => {
                          await community.cancelRedemption(item.id);
                          await r.refresh();
                        }, "Redemption cancelled and refunded."),
                    )
                  }
                />
              )}
            </Card>
          ))}
          {redemptions.length > 0 && <Button label="Learning calendar" onPress={() => router.push("/learning/calendar")} />}
          <Heading>Wallet activity</Heading>
          {!r.data.wallet.transactions.length && <Empty />}
          {r.data.wallet.transactions.map((t) => (
            <View key={t.id} style={ui.row}>
              <Copy>
                {t.amount > 0 ? "+" : ""}
                {t.amount} · {t.reason === "quest_reward" ? "Quest reward" : t.reason === "refund" ? "Refund" : t.reason === "redemption" ? "Reward redeemed" : "Wallet activity"} ·{" "}
                {formatUiDate(t.createdAt, language, { dateStyle: "medium" })}
              </Copy>
            </View>
          ))}
        </>
      )}
    </GardenPage>
  );
}

const styles = StyleSheet.create({
  rewardLayout: { height: 450, position: "relative", width: "100%" },
  walletPill: { alignItems: "flex-start", backgroundColor: garden.mint, borderRadius: 18, height: 34, justifyContent: "center", left: 0, paddingHorizontal: 8, position: "absolute", top: 0, width: "100%" },
  walletText: { color: garden.forest, fontFamily: font.bold, fontSize: 11, lineHeight: 18 },
  rewardTile: { backgroundColor: garden.mint, borderRadius: 16, overflow: "hidden", padding: 14, position: "absolute" },
  rewardFeature: { height: 270, left: 0, top: 62, width: "55.56%" },
  rewardTopRight: { height: 128, left: "59.06%", top: 62, width: "40.94%" },
  rewardBottomRight: { backgroundColor: "#f7faf6", height: 128, left: "59.06%", top: 204, width: "40.94%" },
  rewardWide: { height: 96, left: 0, top: 348, width: "100%" },
  rewardBlue: { backgroundColor: garden.blue },
  rewardUnavailable: { opacity: 0.8 },
  rewardName: { color: garden.forest, fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  rewardCost: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 6 },
  rewardIcon: { alignSelf: "center", marginTop: 22 },
  noRewards: { left: 0, position: "absolute", top: 62, width: "100%" },
});
