import { useLivePages } from "./useLiveResource";
import { router } from "expo-router";
import { noticeTarget } from "./community-display";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { community } from "./community.service";
import {
  ActionState,
  Button,
  Card,
  Copy,
  Empty,
  Heading,
  Page,
  ResourceState,
  confirmAction,
  ui,
  useAction,
} from "../shared/feature-ui";
import { formatUiDate, useAppLanguage } from "../i18n/i18n";
const deliveryLabels: Record<string,string> = { pending: "Waiting to send", sending: "Sending", accepted_by_smtp: "In the local demo mailbox", failed: "Could not send", unknown: "Check the local demo mailbox", cancelled: "Email switched off" };
export default function NotificationsScreen() {
  const { language } = useAppLanguage();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const r = useLivePages(useCallback(async (cursor?: string | null) => { const [page,delivery] = await Promise.all([community.notices(cursor, unreadOnly),community.deliveryStatus()]); return { ...page, delivery, items: page.notifications }; }, [unreadOnly]));
  const a = useAction();
  const cursor = r.data?.nextBefore ?? null;
  const items = r.data?.items ?? [];
  return (
    <Page activeTab="League" title="Notifications" back>
      <ResourceState resource={r} />
      <ActionState action={a} />
      {r.data && (
        <>
          <Heading>{r.data.unreadCount} unread</Heading>
          <View style={ui.row}>
            <Button label="Unread" disabled={unreadOnly} onPress={() => setUnreadOnly(true)} />
            <Button label="All" disabled={!unreadOnly} onPress={() => setUnreadOnly(false)} />
          </View>
          <View style={ui.row}>
            <Button
              label="Refresh"
              disabled={a.busy || r.loading}
              onPress={() => void r.refresh()}
            />
            <Button
              label="Read all"
              disabled={a.busy || r.data.unreadCount === 0}
              onPress={() =>
                void a.run(async () => {
                  await community.readAll();
                  await r.refresh();
                })
              }
            />
            {!unreadOnly && <Button
              label="Clear all"
              danger
              disabled={a.busy || !items.length}
              onPress={() =>
                confirmAction(
                  "Clear notifications?",
                  "Your notification list will be deleted.",
                  () =>
                    void a.run(async () => {
                      await community.clearNotices();
                      await r.refresh();
                    }),
                )
              }
            />}
          </View>
          {!items.length && <Empty text={unreadOnly ? "No unread notifications." : "You're all caught up."} />}
          {items.map((n) => {
            const target = noticeTarget(n);
            return (
            <View key={n.id} style={{ borderLeftWidth: 2, borderLeftColor: n.read ? "#dce6d8" : "#58a700", paddingLeft: 12, paddingBottom: 12 }}>
              <Copy>{formatUiDate(n.createdAt, language, { dateStyle: "medium", timeStyle: "short" })}</Copy>
              <Card>
              <Heading>
                {n.read ? "" : "● "}
                {n.title}
              </Heading>
              <Copy>{n.body}</Copy>
              <View style={ui.row}>
                {target && <Button label="Open details" onPress={() => {
                  switch (target.kind) {
                    case "group": return router.push({ pathname: "/community/groups/[groupId]", params: { groupId: target.id } });
                    case "request": return router.push({ pathname: "/community/friends/find", params: { requestId: target.id } });
                    case "profile": return router.push({ pathname: "/community/users/[userId]", params: { userId: target.id } });
                    case "quest": return router.push({ pathname: "/(tabs)/league", params: { questId: target.id } });
                    case "redemption": return router.push({ pathname: "/community/rewards", params: { redemptionId: target.id } });
                  }
                }} />}
                <Button
                  label={n.read ? "Mark unread" : "Mark read"}
                  disabled={a.busy}
                  onPress={() =>
                    void a.run(async () => {
                      await community.readNotice(n);
                      await r.refresh();
                    })
                  }
                />
                <Button
                  label="Delete"
                  danger
                  disabled={a.busy}
                  onPress={() =>
                    confirmAction(
                      "Delete notification?",
                      n.title,
                      () =>
                        void a.run(async () => {
                          await community.deleteNotice(n.id);
                          await r.refresh();
                        }),
                    )
                  }
                />
              </View>
            </Card></View>
          );})}
          {cursor && (
            <Button
              label="Load older"
              disabled={a.busy}
              onPress={() =>
                void a.run(async () => {
                  await r.loadMore();
                }, "")
              }
            />
          )}
          <Card><Heading>Weekly email</Heading>
            <Copy>{!r.data.delivery.enabled ? "Weekly email is switched off." : r.data.delivery.configured ? "Weekly summaries go to the local demo mailbox." : "The local demo mailbox is not configured."}</Copy>
            {r.data.delivery.deliveries.slice(0,3).map(mail => <View key={mail.id}><Copy translate={false}>{formatUiDate(mail.periodStart,language)}</Copy><Copy>{deliveryLabels[mail.status] ?? "Check the local demo mailbox"}</Copy></View>)}
          </Card>
        </>
      )}
    </Page>
  );
}
