import { useLivePages } from "./useLiveResource";
import { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { useAuth } from "../auth/AuthContext";
import { postFeed } from "./community.service";
import type { Post } from "./community.types";
import {
  ActionState,
  Button,
  Copy,
  Editor,
  Empty,
  Page,
  ResourceState,
  confirmAction,
  ui,
  useAction,
  type EditorSpec,
} from "../shared/feature-ui";
import { formatUiDate, LocalizedTextInput as TextInput, useAppLanguage } from "../i18n/i18n";
export function PostFeed({
  kind,
  parentId,
  postId,
  writable = true,
  editable = true,
}: {
  kind: "discussion" | "comments" | "messages";
  parentId: string;
  postId?: string;
  writable?: boolean;
  editable?: boolean;
}) {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const service = useMemo(
    () => postFeed(kind, parentId, postId),
    [kind, parentId, postId],
  );
  const r = useLivePages(useCallback((cursor?: string | null) => service.list(cursor), [service]));
  const a = useAction();
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<Post | null>(null);
  const [editor, setEditor] = useState<EditorSpec | null>(null);
  useEffect(() => {
    if (r.error && !r.data) { setEditor(null); setReply(null); setBody(""); }
  }, [r.error, r.data]);
  const cursor = r.data?.nextBefore ?? null;
  useEffect(() => { if (!writable) setReply(null); }, [writable]);
  useEffect(() => { if (!editable) setEditor(null); }, [editable]);
  const items = r.data?.items ?? [];
  return (
    <>
      <View style={ui.row}>
        <Button
          label="Refresh feed"
          disabled={a.busy || r.loading}
          onPress={() => void r.refresh()}
        />
      </View>
      <ResourceState resource={r} />
      <ActionState action={a} />
      {r.data && (writable ? (
        <>
          <TextInput
            accessibilityLabel="Write a message"
            placeholder={
              kind === "discussion" ? "Start a discussion…" : "Write a message…"
            }
            multiline
            maxLength={kind === "discussion" ? 2000 : 1000}
            style={ui.input}
            value={body}
            onChangeText={setBody}
            editable={!a.busy}
          />
          {reply && (
            <View style={ui.row}>
              <Copy>Reply to: {reply.body.slice(0, 80)}</Copy>
              <Button label="Cancel reply" onPress={() => setReply(null)} />
            </View>
          )}
          <Button
            label={kind === "discussion" ? "Publish post" : kind === "comments" ? "Post comment" : "Send"}
            disabled={a.busy || !body.trim()}
            onPress={() =>
              void a.run(async () => {
                await service.create(body.trim(), reply?.id);
                setBody("");
                setReply(null);
                await r.refresh();
              }, "Message sent.")
            }
          />
        </>
      ) : (
        <Copy>{editable ? "Join the open room before sending messages." : "This room is closed."}</Copy>
      ))}
      {r.data && !r.loading && (
        <>
          {!items.length && (
            <Empty text="Be the first to start a conversation." />
          )}
          {items.map((p) => (
            <View key={p.id} style={kind === "messages" ? {
              alignSelf: p.author.id === user?.id ? "flex-end" : "flex-start",
              maxWidth: "92%", borderRadius: 16, padding: 12, marginVertical: 4,
              backgroundColor: p.author.id === user?.id ? "#eaf8de" : "#eaf4ff",
            } : ui.card}>
              <Copy>
                {p.author.displayName ?? "Learner"} ·{" "}
                {formatUiDate(p.createdAt, language, { dateStyle: "medium", timeStyle: "short" })}
                {p.editedAt ? " · edited" : ""}
              </Copy>
              {p.replyTo && (
                <Copy translate={false}>
                  ↳ {p.replyTo.author.displayName}: {p.replyTo.excerpt}
                </Copy>
              )}
              <Copy translate={false}>{p.body}</Copy>
              <View style={ui.row}>
                {kind === "discussion" && (
                  <Button
                    label={`Comments (${p.commentCount ?? 0})`}
                    onPress={() =>
                      router.push({
                        pathname:
                          "/community/groups/[groupId]/comments/[postId]",
                        params: { groupId: parentId, postId: p.id },
                      })
                    }
                  />
                )}
                {kind === "messages" && writable && (
                  <Button label="Reply" onPress={() => setReply(p)} />
                )}
                {p.canEdit && editable && (
                  <Button
                    label="Edit"
                    disabled={a.busy}
                    onPress={() =>
                      setEditor({
                        title: "Edit message",
                        fields: [
                          {
                            key: "body",
                            label: "Message",
                            value: p.body,
                            required: true,
                            max: kind === "discussion" ? 2000 : 1000,
                            multiline: true,
                          },
                        ],
                        save: async (v) => {
                          await service.update(p.id, v.body);
                          await r.refresh();
                        },
                      })
                    }
                  />
                )}
                {p.canDelete && (
                  <Button
                    label="Delete"
                    danger
                    disabled={a.busy}
                    onPress={() =>
                      confirmAction(
                        "Delete message?",
                        kind === "discussion"
                          ? "This also removes the post's comments."
                          : "This message will be removed.",
                        () =>
                          void a.run(async () => {
                            await service.remove(p.id);
                            await r.refresh();
                          }, "Message deleted."),
                      )
                    }
                  />
                )}
              </View>
            </View>
          ))}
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
        </>
      )}
      <Editor spec={editor} close={() => setEditor(null)} />
    </>
  );
}
export default function DiscussionScreen({
  groupId,
  postId,
}: {
  groupId: string;
  postId?: string;
}) {
  return (
    <Page activeTab="League" title={postId ? "Comments" : "Group discussion"} back>
      {!postId && <Button label="Group challenge" onPress={() => router.push({
        pathname: "/community/groups/[groupId]", params: { groupId, section: "challenge" },
      })} />}
      <PostFeed
        key={`${groupId}/${postId ?? ""}`}
        parentId={groupId}
        postId={postId}
        kind={postId ? "comments" : "discussion"}
      />
    </Page>
  );
}
