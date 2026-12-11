import { useLiveResource } from "./useLiveResource";
import { useCallback, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image, View } from "react-native";
import { community } from "./community.service";
import type { Relationship } from "./community.types";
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
import { LocalizedTextInput as TextInput } from "../i18n/i18n";
async function sendFriendRequest(userId: string) {
  const { request } = await community.request(userId);
  router.push({ pathname: "/community/friends/find", params: { requestId: request.id, sent: "1" } });
}

const relationshipLabel: Record<Relationship, string> = {
  self: "Your profile", friends: "Friends", outgoing: "Request sent", incoming: "Request received",
  declined: "Request declined", none: "Not connected",
};
export default function FriendsScreen() {
  const { requestId, sent } = useLocalSearchParams<{ requestId?: string; sent?: string }>();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const r = useLiveResource(useCallback(async () => {
    const [friends, requests, matches] = await Promise.all([
      community.friends(), community.requests(), search ? community.searchUsers(search) : null,
    ]);
    return { ...friends, ...requests, users: matches?.users, search };
  }, [search]));
  const a = useAction();
  const refresh = r.refresh;
  const users = !requestId && search && r.data?.search === query.trim() ? r.data.users : null;
  const requests = r.data?.requests.filter(item => !requestId || item.id === requestId) ?? [];
  const profile = (userId: string) =>
    router.push({ pathname: "/community/users/[userId]", params: { userId } });
  const sentRequest = sent === "1" && requestId && requests.some(item => item.direction === "outgoing" && item.status === "pending");
  return (
    <Page activeTab="League" title={sentRequest ? "Friend request sent" : requestId ? "Friend requests" : "Find friends"} back>
      {!requestId && <>
      <Copy>Find someone to grow with.</Copy>
      <TextInput
        accessibilityLabel="Find friends"
        placeholder="Name or exact email"
        value={query}
        maxLength={50}
        onChangeText={(text) => {
          setQuery(text);
          setSearch("");
        }}
        style={ui.input}
      />
      <View style={ui.row}>
        <Button
          label="Search"
          disabled={a.busy || query.trim().length < 2}
          onPress={() => query.trim() === search ? void refresh() : setSearch(query.trim())}
        />
        <Button
          label="Refresh"
          disabled={a.busy}
          onPress={() => void a.run(refresh, "")}
        />
      </View>
      </>}
      <ActionState action={a} />
      <ResourceState resource={r} />
      {users && (
        <>
          <Heading>Search results</Heading>
          {!users.length && <Empty text="No discoverable learners matched." />}
          {users.map((u) => (
            <Card key={u.id}>
              <Copy translate={false}>
                {u.displayName ?? "Learner"}
              </Copy>
              <Copy>{relationshipLabel[u.relationship]}</Copy>
              <View style={ui.row}>
                <Button label="Profile" onPress={() => profile(u.id)} />
                {u.relationship === "none" && (
                  <Button
                    label="Add friend"
                    disabled={a.busy}
                    onPress={() =>
                      void a.run(async () => {
                        await sendFriendRequest(u.id);
                        await refresh();
                      }, "Friend request sent.")
                    }
                  />
                )}
              </View>
            </Card>
          ))}
        </>
      )}
      {r.data && (
        <>
          {sentRequest && <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} resizeMode="contain" style={{ alignSelf: "center", width: 128, height: 122 }} />}
          <Heading>Friend requests</Heading>
          {!requests.length && (
            <Empty text={requestId ? "This request is no longer available." : "No pending friend requests."} />
          )}
          {requests.map((item) => (
            <Card key={item.id}>
              <Copy translate={false}>
                {item.user.displayName ?? "Learner"}
              </Copy>
              <Copy>{item.status === "declined" ? "Request declined" : item.direction === "incoming" ? "Request received" : "Request sent"}</Copy>
              <View style={ui.row}>
                <Button label="Profile" onPress={() => profile(item.user.id)} />
                {item.direction === "incoming" && item.status === "pending" ? (
                  <>
                    {(["accept", "decline"] as const).map((action) => (
                      <Button
                        key={action}
                        label={action}
                        disabled={a.busy}
                        onPress={() =>
                          void a.run(
                            async () => {
                              await community.respond(item.id, action);
                              await refresh();
                            },
                            `Request ${action === "accept" ? "accepted" : "declined"}.`,
                          )
                        }
                      />
                    ))}
                  </>
                ) : (
                  <Button
                    label={
                      item.status === "declined"
                        ? "Clear request"
                        : "Cancel request"
                    }
                    disabled={a.busy}
                    danger
                    onPress={() =>
                      confirmAction(
                        "Remove request?",
                        "This request will be removed.",
                        () =>
                          void a.run(async () => {
                            await community.cancelRequest(item.id);
                            await refresh();
                          }),
                      )
                    }
                  />
                )}
              </View>
            </Card>
          ))}
          {!requestId && <>
          <Heading>Your friends</Heading>
          {!r.data.friends.length && (
            <Empty text="Your next study partner is a search away." />
          )}
          {r.data.friends.map((friend) => (
            <Card key={friend.id}>
              <Copy translate={!friend.displayName}>{friend.displayName ?? "Learner"}</Copy>
              <Copy>
                {friend.progress
                  ? `${friend.progress.totalXp} XP · ${friend.progress.currentStreak} day streak`
                  : "Progress is private."}
              </Copy>
              <View style={ui.row}>
                <Button
                  label="View profile"
                  onPress={() => profile(friend.id)}
                />
                <Button
                  label="Remove friend"
                  danger
                  disabled={a.busy}
                  onPress={() =>
                    confirmAction(
                      "Remove friend?",
                      "You will no longer be connected.",
                      () =>
                        void a.run(async () => {
                          await community.removeFriend(friend.id);
                          await refresh();
                        }, "Connection removed."),
                    )
                  }
                />
              </View>
            </Card>
          ))}
          </>}
        </>
      )}
    </Page>
  );
}
export function FriendProfileScreen({ userId }: { userId: string }) {
  const r = useLiveResource(useCallback(() => community.profile(userId), [userId]));
  const a = useAction();
  const u = r.data?.user;
  return (
    <Page activeTab="League" title={u?.displayName ?? "Learner profile"} translateTitle={!u?.displayName} back>
      <ResourceState resource={r} />
      <ActionState action={a} />
      {u && (
        <>
          <View style={{ backgroundColor: "#eaf8de", borderRadius: 16, alignItems: "center", padding: 16 }}>
            <Image source={require("../../assets/fluora-flo-sprout.png")} accessible={false} resizeMode="contain" style={{ width: 96, height: 96 }} />
          </View>
          <Copy translate={!u.bio}>{u.bio ?? "No bio yet."}</Copy>
          <Copy>{relationshipLabel[u.relationship]}</Copy>
          {u.progress ? <View style={ui.row}>
            <Card><Heading>{u.progress.currentStreak}</Heading><Copy>Current streak</Copy></Card>
            <Card><Heading>{u.progress.totalXp}</Heading><Copy>Total XP</Copy></Card>
            <Card><Heading>{u.progress.startingLevel ?? "—"}</Heading><Copy>Level</Copy></Card>
            <Copy>{u.progress.weeklyXp} weekly XP</Copy>
          </View> : <Copy>Progress is private.</Copy>}
          {u.relationship === "none" && (
            <Button
              label="Add friend"
              disabled={a.busy}
              onPress={() =>
                void a.run(async () => {
                  await sendFriendRequest(u.id);
                  await r.refresh();
                }, "Friend request sent.")
              }
            />
          )}
          <Heading>Achievements</Heading>
          {u.achievements === null ? (
            <Copy>Achievements are private.</Copy>
          ) : u.achievements.length ? (
            u.achievements.map((item) => (
              <Card key={item.id}>
                <Copy>{item.title}</Copy>
              </Card>
            ))
          ) : (
            <Empty />
          )}
        </>
      )}
    </Page>
  );
}
