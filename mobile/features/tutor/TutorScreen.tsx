import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Image, Keyboard, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { tutorApi } from "./tutor.service";
import { loadTutorPages, readNoteSource } from "./tutor-navigation";
import { createTutorPreview } from "./tutor.preview";
import { useAuth } from "../auth/AuthContext";
import type {
  ChatDetail,
  LearningContext,
  RoleChoice,
  TutorMessage,
  TutorNote,
  TutorService,
} from "./tutor.types";
import { appendSendResult, applyChatMetadata } from "./tutor-state";
import {
  ActionState,
  Button,
  Card,
  Copy,
  Editor,
  Empty,
  Heading,
  ResourceState,
  SessionGate,
  confirmAction,
  ui,
  useAction,
  useResource,
  type EditorSpec,
} from "../shared/feature-ui";
import { font, garden, GardenSubtitle, Page } from "../profile/garden-ui";
import { formatUiDate, translateCopy, useAppLanguage, LocalizedPressable as Pressable, LocalizedSwitch as Switch, LocalizedText as Text, LocalizedTextInput as TextInput } from "../i18n/i18n";

type TutorEntry = "chat" | "scenarios" | "composer";

const tabLabels = {
  chat: "Chat", scenarios: "Role-play scenarios", composer: "Build a prompt",
  history: "Chat history", notes: "Saved learning notes", privacy: "Privacy",
} as const;

export default function TutorScreen() {
  const { language } = useAppLanguage();
  const { answerId } = useLocalSearchParams<{ answerId?: string }>();
  const requestedContext: LearningContext | undefined = answerId && /^[0-9a-f-]{36}$/i.test(answerId) ? { kind: "mistake", answerId } : undefined;
  const { isAuthenticated } = useAuth();
  const params = useLocalSearchParams<{ entry?: string; mode?: string }>();
  const mode = params.mode;
  const entry = params.entry === "scenarios" || params.entry === "composer" ? params.entry : "chat";
  const close = () => router.setParams({ entry: "", mode: "" });
  const startTutor = (next: TutorEntry) => {
    router.setParams({ entry: next, mode: isAuthenticated ? "api" : "preview" });
  };
  if (mode === "api" || (mode === "preview" && isAuthenticated))
    return (
      <SessionGate onCancel={close}>
        {(user) => (
          <TutorWorkspace
            key={JSON.stringify([user.id, entry, answerId])}
            initialContext={requestedContext}
            service={tutorApi}
            preview={false}
            entry={entry}
            exit={close}
          />
        )}
      </SessionGate>
    );
  if (mode === "preview") return <TutorPreview key={entry} entry={entry} exit={close} />;
  return <Page title="Meet your AI tutor" back={false} eyebrow="YOUR PERSONAL SPACE" activeTab="Tutor" footer="navigator"
    action={{ label: isAuthenticated ? "Chat with Flo" : "Preview Flo Tutor", onPress: () => startTutor("chat") }}>
    {!isAuthenticated && <Copy>Guest preview uses example replies on this device.</Copy>}
    <GardenSubtitle>Ask questions, practice conversations and learn from mistakes.</GardenSubtitle>
    <Image source={require("../../assets/fluora-flo-sprout.png")} style={styles.homeMascot} resizeMode="contain" accessibilityLabel={translateCopy("Flo, the Fluora garden mascot", language)} />
    <Text style={styles.promptTitle}>What shall we grow today?</Text>
    <Pressable accessibilityRole="button" onPress={() => startTutor("chat")} style={styles.askCard}>
      <Text style={styles.askTitle}>Ask Flo anything…</Text>
      <Text style={styles.askDetail}>Grammar, words or a tricky sentence</Text>
    </Pressable>
    <View style={styles.quickActions}>
      <Pressable accessibilityRole="button" onPress={() => startTutor("scenarios")} style={[styles.quickCard, styles.quickBlue]}>
        <Text style={styles.quickTitle}>Practice a scene</Text><Text style={styles.quickDetail}>A café · A new friend</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => startTutor("composer")} style={styles.quickCard}>
        <Text style={styles.quickTitle}>Build a prompt</Text><Text style={styles.quickDetail}>Get a specific answer</Text>
      </Pressable>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  bubble: { maxWidth: "94%", borderRadius: 18, padding: 14, gap: 8, marginVertical: 5 },
  learnerBubble: { alignSelf: "flex-end", backgroundColor: garden.blue },
  floBubble: { alignSelf: "flex-start", backgroundColor: garden.mint },
  homeMascot: { alignSelf: "center", height: 122, marginVertical: 8, width: 128 },
  promptTitle: { color: garden.forest, fontFamily: font.bold, fontSize: 17, lineHeight: 24, marginBottom: 22 },
  askCard: { backgroundColor: garden.mint, borderRadius: 18, minHeight: 86, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 12 },
  askTitle: { color: garden.forest, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  askDetail: { color: garden.muted, fontFamily: font.bold, fontSize: 11, lineHeight: 16, marginTop: 4 },
  quickActions: { flexDirection: "row", gap: 12, marginTop: 18 },
  quickCard: { backgroundColor: "#ffffff", borderRadius: 18, flex: 1, minHeight: 103, justifyContent: "center", paddingHorizontal: 14 },
  quickBlue: { backgroundColor: garden.blue },
  quickTitle: { color: garden.forest, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  quickDetail: { color: garden.muted, fontFamily: font.bold, fontSize: 11, lineHeight: 16, marginTop: 5 },
});
function TutorPreview({ entry, exit }: { entry: TutorEntry; exit: () => void }) {
  const service = useMemo(() => createTutorPreview(), []);
  return <TutorWorkspace service={service} preview entry={entry} exit={exit} />;
}
export function TutorWorkspace({
  entry,
  initialContext,
  service,
  preview,
  exit,
}: {
  entry: TutorEntry;
  initialContext?: LearningContext;
  service: TutorService;
  preview: boolean;
  exit: () => void;
}) {
  const { language } = useAppLanguage();
  const chatScrollRef = useRef<ScrollViewInstance | null>(null);
  const messageFieldFocused = useRef(false);
  const [tab, setTab] = useState<TutorEntry | "history" | "notes" | "privacy">(entry);
  const [active, setActive] = useState<ChatDetail | null>(null);
  const [message, setMessage] = useState("");
  const [failedText, setFailedText] = useState<string | null>(null);
  const [sourceMessage, setSourceMessage] = useState<{ noteId: string; content: string; changed: boolean } | null>(null);
  const [topic, setTopic] = useState("");
  const [learningContext, setLearningContext] = useState<LearningContext>(initialContext ?? { kind: "question" });
  const [chatPages, setChatPages] = useState(1);
  const [notePages, setNotePages] = useState(1);
  const [editor, setEditor] = useState<EditorSpec | null>(null);
  const [hintSteps, setHintSteps] = useState<Record<string, number>>({});
  const [liveHints, setLiveHints] = useState<Record<string, { text: string; lastStep: boolean }[]>>({});
  const hintKey = active ? JSON.stringify([active.chat.id, active.chat.version, active.chat.nextTurn?.id]) : "";
  const turnHints = liveHints[hintKey] ?? [];
  const a = useAction();
  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", () => {
      if (messageFieldFocused.current) {
        setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 100);
      }
    });
    return () => subscription.remove();
  }, []);
  const r = useResource(
    useCallback(async () => {
      const [scenarios, history, notes, tutorPrivacy, status] = await Promise.all([
        service.scenarios(), loadTutorPages("chats", service.chats, chatPages), loadTutorPages("notes", service.notes, notePages),
        service.privacyPreferences ? service.privacyPreferences() : service.privacy().then(saveTutorHistory => ({ saveTutorHistory, useChatsForPersonalization: false, includePersonalDetails: false })),
        service.status?.().catch(() => undefined),
      ]);
      return { ...scenarios, status, chats: history.items, notes: notes.items, nextChatsCursor: history.nextCursor, nextNotesCursor: notes.nextCursor, privacy: tutorPrivacy.saveTutorHistory, tutorPrivacy: preview ? null : tutorPrivacy };
    }, [service, chatPages, notePages, preview]),
  );
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (a.busy) return true;
          if (tab === "chat" && active) {
            const close = () => {
              setActive(null);
              setMessage("");
            };
            if (message.trim())
              confirmAction(
                "Leave this draft?",
                "Your unsent text will be discarded.",
                close,
              );
            else close();
            return true;
          }
          if (message.trim()) {
            confirmAction("Leave this draft?", "Your unsent text will be discarded.", exit);
            return true;
          }
          return false;
        },
      );
      return () => subscription.remove();
    }, [active, a.busy, message, tab, exit]),
  );
  const start = (scenarioId?: string, draft = "") =>
    void a.run(async () => {
      setFailedText(null);
      const { chat } = await service.createChat(scenarioId);
      setActive(await service.chat(chat.id));
      setMessage(draft);
      setTopic("");
      setLearningContext(scenarioId ? { kind: "question" } : initialContext ?? (tab === "composer" ? learningContext : { kind: "question" }));
      setHintSteps({});
      setLiveHints({});
      setTab("chat");
      await r.refresh();
    }, "");
  const open = (chatId: string) =>
    void a.run(async () => {
      setFailedText(null);
      setActive(await service.chat(chatId));
      setMessage("");
      setTopic("");
      setLearningContext({ kind: "question" });
      setHintSteps({});
      setLiveHints({});
      setTab("chat");
    }, "");
  const send = (choice?: RoleChoice) => {
    if (!active) return;
    const text = choice?.label ?? message.trim();
    if (!text) return;
    const current = active;
    setFailedText(null);
    void a.run(async () => {
      const turn = current.chat.nextTurn;
      const result = await service.send(current.chat.id, text, {
        expectedVersion: current.chat.version,
        ...(!turn || learningContext.kind === "explain" ? { learningContext } : {}),
        ...(topic.trim() ? { topic: topic.trim() } : {}),
        ...(turn ? { turnId: turn.id, branchId: turn.branchId } : {}),
        ...(choice ? { choiceId: choice.id } : {}),
      });
      setActive(appendSendResult(current, result));
      setHintSteps({});
      setLiveHints({});
      setMessage("");
      setLearningContext({ kind: "question" });
      await r.refresh();
    }, "Reply received.").then(ok => { if (!ok) setFailedText(text); });
  };
  const regenerate = async (chat: ChatDetail, original: TutorMessage, text: string) => {
    await service.editMessage(chat.chat.id, original.id, text, chat.chat.version);
    setActive(await service.chat(chat.chat.id));
    setHintSteps({});
    setLiveHints({});
    await r.refresh();
  };
  const noteEditor = (note?: TutorNote, source?: TutorMessage) =>
    setEditor({
      title: note ? "Edit learning note" : "Save a learning note",
      fields: [
        {
          key: "phrase",
          label: "Phrase",
          value: note?.phrase ?? source?.content.slice(0, 120),
          max: 120,
          required: true,
          multiline: true,
        },
        {
          key: "pattern",
          label: "Pattern / meaning",
          value: note?.pattern,
          max: 200,
          required: true,
          multiline: true,
        },
        {
          key: "personalExample",
          label: "Your own example",
          value: note?.personalExample,
          max: 300,
          multiline: true,
        },
      ],
      save: async (v) => {
        const input = {
          phrase: v.phrase,
          pattern: v.pattern,
          personalExample: v.personalExample,
        };
        if (note) await service.editNote(note.id, input);
        else {
          const link = source && active
            ? { chatId: active.chat.id, messageId: source.id, sourceMessageVersion: source.version }
            : {};
          await service.saveNote({ ...input, ...link });
        }
        await r.refresh();
      },
    });
  const changeView = (next: typeof tab) => {
    if (next === tab) return;
    const navigate = () => {
      if (next === "composer") setLearningContext(initialContext ?? { kind: "question" });
      setSourceMessage(null);
      setTab(next);
    };
    if (message.trim())
      confirmAction(
        "Leave this draft?",
        "Your unsent text will be discarded.",
        () => {
          setMessage("");
          navigate();
        },
      );
    else navigate();
  };
  const leave = () =>
    confirmAction(
      preview ? "Exit interface preview?" : "Close Tutor?",
      preview
        ? "All preview chats and notes will disappear."
        : "Unsent text will be discarded. Saved chats remain subject to your privacy preference.",
      exit,
    );
  const composerVisible =
    tab === "chat" &&
    !!active &&
    (!active.chat.nextTurn?.completed || learningContext.kind === "explain");
  return (
    <Page
      title="Flo Tutor"
      back={false}
      footer={initialContext ? "none" : "navigator"}
      scrollRef={chatScrollRef}
      action={
        composerVisible
          ? {
              label: a.busy ? "Waiting for Flo…" : failedText === message.trim() ? "Retry send" : "Send",
              onPress: () => send(),
              disabled: a.busy || !message.trim(),
            }
          : undefined
      }
    >
      {preview && <Text style={ui.error}>PREVIEW · These example chats are not saved to your account.</Text>}
      <View style={ui.row}>
        <Button label="Exit" disabled={a.busy} onPress={leave} />
        {(["chat", "scenarios", "composer", "history", "notes", "privacy"] as const).map((t) => (
          <Button
            key={t}
            label={tabLabels[t]}
            primary={t === tab}
            disabled={a.busy}
            onPress={() => changeView(t)}
          />
        ))}
        <Button
          label="Refresh"
          disabled={a.busy || r.loading}
          onPress={() =>
            void a.run(async () => {
              setSourceMessage(null);
              if (active) setActive(await service.chat(active.chat.id));
              await r.refresh();
            }, "")
          }
        />
      </View>
      {r.data?.status?.available === false && <Card>
        <Heading>Tutor unavailable</Heading>
        <Copy>Flo cannot reply right now. You can still read saved chats and notes. Tap Refresh to check again.</Copy>
      </Card>}
      <ActionState action={a} />
      <ResourceState resource={r} />
      {r.error && (
        <Card>
          <Heading>Tutor unavailable</Heading>
          <Copy>
            Try refreshing Tutor. Your saved conversations will be available when the connection returns.
          </Copy>
        </Card>
      )}
      {r.data && (
        <>
          {tab === "privacy" && <>
          <View style={ui.row}>
            <Copy>Save future chat history</Copy>
            <Switch
              accessibilityLabel="Save future tutor history"
              value={r.data.privacy}
              disabled={a.busy}
              onValueChange={(value) =>
                void a.run(
                  async () => {
                    await service.setPrivacy(value);
                    await r.refresh();
                  },
                  value
                    ? "Future history saving enabled."
                    : "Future history saving disabled.",
                )
              }
            />
          </View>
          {r.data.tutorPrivacy && service.setPrivacyPreferences && ([
            ["useChatsForPersonalization", "Use chats for personalization"],
            ["includePersonalDetails", "Include personal details"],
          ] as const).map(([key, label]) => <View key={key} style={ui.row}>
            <Copy>{label}</Copy><Switch accessibilityLabel={label} value={r.data!.tutorPrivacy![key]} disabled={a.busy}
              onValueChange={value => void a.run(async () => { await service.setPrivacyPreferences!({ [key]: value }); await r.refresh(); }, "")} />
          </View>)}
          {r.data.tutorPrivacy && <Copy>Personalization uses earlier messages from this conversation only. Personal details means your name, starting level and learning language.</Copy>}
          <Text style={ui.small}>
            This preference applies when starting new chats. Turning it off does
            not delete earlier saved chats. Use Clear history to remove them.{" "}
            {preview
              ? "Preview data disappears on exit regardless of this switch."
              : "Voice recordings remain on your device."}
          </Text>
          </>}
          {tab === "chat" && (
            <>
              {active ? (
                <>
                  <Card>
                    <Heading translate={false}>{active.chat.title}</Heading>
                    <View style={ui.row}>
                      <Copy>Save this conversation</Copy>
                      <Switch
                        accessibilityLabel="Save this conversation"
                        value={active.chat.saveHistory}
                        disabled={
                          a.busy ||
                          (!active.chat.saveHistory && !r.data.privacy)
                        }
                        onValueChange={(value) => {
                          const update = () =>
                            void a.run(
                              async () => {
                                const result = await service.setChatSaving(
                                  active.chat.id,
                                  value,
                                  active.chat.version,
                                );
                                setActive((current) =>
                                  current?.chat.id === active.chat.id
                                    ? applyChatMetadata(current, result.chat)
                                    : current,
                                );
                                await r.refresh();
                              },
                              value
                                ? "Conversation saved."
                                : "Conversation removed from saved history.",
                            );
                          if (value) update();
                          else
                            confirmAction(
                              "Stop saving this conversation?",
                              "This conversation will become temporary, with a 60-minute inactivity limit. Saved notes are kept.",
                              update,
                            );
                        }}
                      />
                    </View>
                    <Copy>
                      {active.chat.saveHistory
                        ? "Saved history"
                        : "Not saved to history"}
                    </Copy>
                    <View style={ui.row}>
                      <Button
                        label="New conversation"
                        disabled={a.busy}
                        onPress={() =>
                          confirmAction(
                            "Close this conversation?",
                            active.chat.saveHistory
                              ? "You can reopen it from history. Unsent text will be discarded."
                              : "This conversation is not saved to history. Unsent text will be discarded.",
                            () => {
                              setActive(null);
                              setMessage("");
                            },
                          )
                        }
                      />
                      <Button
                        label="Rename"
                        disabled={a.busy}
                        onPress={() =>
                          setEditor({
                            title: "Rename chat",
                            fields: [
                              {
                                key: "title",
                                label: "Title",
                                value: active.chat.title,
                                required: true,
                                      max: 60,
                              },
                            ],
                            save: async (v) => {
                              const result = await service.rename(
                                active.chat.id,
                                v.title,
                                active.chat.version,
                              );
                              setActive((value) =>
                                value?.chat.id === active.chat.id
                                  ? applyChatMetadata(value, result.chat)
                                  : value,
                              );
                              await r.refresh();
                            },
                          })
                        }
                      />
                    </View>
                  </Card>
                  {active.nextCursor && <Button label="Load older messages" disabled={a.busy} onPress={() => void a.run(async () => {
                    const current = active;
                    const older = await service.chat(current.chat.id, current.nextCursor ?? undefined);
                    if (older.chat.version !== current.chat.version) throw new Error("The conversation changed. Refresh the chat first.");
                    setActive(value => value?.chat.id === current.chat.id ? { ...value, messages: [...new Map([...older.messages, ...value.messages].map(item => [item.id, item])).values()], nextCursor: older.nextCursor } : value);
                  }, "")} />}
                  {active.messages.map((m) => (
                    <View key={m.id} style={[styles.bubble, m.role === "user" ? styles.learnerBubble : styles.floBubble]}>
                      <View style={ui.row}>
                        {m.role === "tutor" && <Image accessible={false} source={require("../../assets/fluora-flo-sprout.png")} style={{ width: 24, height: 24 }} />}
                        <Text style={ui.small}>{m.role === "user" ? "YOU" : "FLO"}</Text>
                        <Text translate={false} style={ui.small}>{formatUiDate(m.createdAt, language, { timeStyle: "short" })}</Text>
                      </View>
                      <Copy translate={false}>{m.content}</Copy>
                      {m.provenance?.source === "local_rules" && <Copy>Rule-based reply</Copy>}
                      {m.provenance?.source === "llm" && <Copy>AI-generated reply</Copy>}
                      {m.provenance?.source === "seed_example" && <Copy>Example reply</Copy>}
                      {m.provenance?.source === "curated_exercise_hint" && <Copy>Guided exercise hint.</Copy>}
                      {m.feedback && (
                        <>
                          <Heading>Feedback</Heading>
                          {m.feedback.source && <Copy>{m.feedback.source === "curated_roleplay" ? "Based on the scenario choices." : "Based on your submitted exercise answer."}</Copy>}
                          {!preview && <Button label="Explain feedback" disabled={a.busy} onPress={() => {
                            const explain = () => {
                              setLearningContext({ kind: "explain", messageId: m.id });
                              setMessage("Explain this feedback.");
                            };
                            if (message.trim()) confirmAction("Replace your draft?", "Your unsent text will be replaced by a feedback question.", explain);
                            else explain();
                          }} />}
                          <Copy translate={false}>{m.feedback.summary}</Copy>
                          {m.feedback.explanation && (
                            <Copy translate={false}>{m.feedback.explanation}</Copy>
                          )}
                          {m.feedback.hints
                            ?.slice(0, hintSteps[m.id] ?? 0)
                            .map((hint, i) => (
                              <Copy key={i}>
                                {i + 1}. {hint}
                              </Copy>
                            ))}
                          {!!m.feedback.hints?.length && (
                            <Button
                              label="Next hint"
                              disabled={
                                (hintSteps[m.id] ?? 0) >=
                                m.feedback.hints.length
                              }
                              onPress={() =>
                                setHintSteps((v) => ({
                                  ...v,
                                  [m.id]: (v[m.id] ?? 0) + 1,
                                }))
                              }
                            />
                          )}
                        </>
                      )}
                      <View style={ui.row}>
                        <Button
                          label="Save note"
                          disabled={a.busy}
                          onPress={() => noteEditor(undefined, m)}
                        />
                        {m.role === "user" && m.canEdit !== false && (
                          <>
                            <Button label="Regenerate reply" disabled={a.busy} onPress={() => confirmAction(
                              "Regenerate reply?", "Flo will respond again to this message.",
                              () => void a.run(() => regenerate(active, m, m.content), "Reply updated."),
                            )} />
                            <Button
                              label="Edit"
                              disabled={a.busy}
                              onPress={() =>
                                setEditor({
                                  title: "Edit your message",
                                  fields: [
                                    {
                                      key: "message",
                                      label: "Message",
                                      value: m.content,
                                      required: true,
                                      max: 1000,
                                      multiline: true,
                                    },
                                  ],
                                  save: async (v) => {
                                    await regenerate(active, m, v.message);
                                  },
                                })
                              }
                            />
                            <Button
                              label="Delete"
                              danger
                              disabled={a.busy}
                              onPress={() =>
                                confirmAction(
                                  "Delete message?",
                                  "Its linked response will also be removed. Later role-play turns may be reset to keep the branch consistent.",
                                  () =>
                                    void a.run(async () => {
                                      await service.deleteMessage(
                                        active.chat.id,
                                        m.id,
                                        active.chat.version,
                                      );
                                      setActive(
                                        await service.chat(active.chat.id),
                                      );
                                      setHintSteps({});
                                      setLiveHints({});
                                      await r.refresh();
                                    }, "Message and linked response removed."),
                                )
                              }
                            />
                          </>
                        )}
                      </View>
                    </View>
                  ))}
                  {active.chat.nextTurn && (
                    <Card>
                      <Heading>
                        {active.chat.nextTurn.completed
                          ? "Role-play complete ✓"
                          : "Your next turn"}
                      </Heading>
                      <Copy translate={false}>{active.chat.nextTurn.prompt}</Copy>
                      {active.chat.nextTurn.choices.map((choice) => (
                        <Button
                          key={choice.id}
                          label={failedText === choice.label ? (language === "vi" ? "Gửi lại: " : "Retry: ") + choice.label : choice.label}
                          disabled={a.busy}
                          onPress={() => send(choice)}
                        />
                      ))}
                      {!preview && !active.chat.nextTurn.completed && (
                        <>
                          {turnHints.map((hint, index) => (
                            <Copy key={`${active.chat.id}-hint-${index}`}>
                              Hint {index + 1}: {hint.text}
                            </Copy>
                          ))}
                          <Button
                            label="Next hint"
                            disabled={a.busy || !service.hint || turnHints.at(-1)?.lastStep === true}
                            onPress={() =>
                              void a.run(async () => {
                                if (!service.hint) return;
                                const step = turnHints.length + 1;
                                const hint = await service.hint(active.chat.id, step);
                                if (hint.chatVersion !== undefined && hint.chatVersion !== active.chat.version) throw new Error("The conversation changed. Refresh before using another hint.");
                                if (hint.step !== step || (hint.turnKey && hint.turnKey !== active.chat.nextTurn?.id)) throw new Error("The conversation changed. Refresh before using another hint.");
                                setLiveHints((v) => ({
                                  ...v,
                                  [hintKey]: [...(v[hintKey] ?? []), { text: hint.text, lastStep: hint.lastStep }],
                                }));
                              }, "Hint ready.")
                            }
                          />
                        </>
                      )}
                    </Card>
                  )}
                  {(!active.chat.nextTurn?.completed || learningContext.kind === "explain") && (
                    <>
                      {["explain", "exercise", "mistake"].includes(learningContext.kind) ? <View style={ui.row}><Copy>{learningContext.kind === "exercise" ? "Current exercise attached" : learningContext.kind === "mistake" ? "Submitted answer attached" : "Feedback attached"}</Copy><Button label="Remove context" onPress={() => setLearningContext({ kind: "question" })} /></View> : !active.chat.scenarioId && <View style={ui.row}>
                        <Button label={learningContext.kind === "question" ? "✓ General question" : "General question"} onPress={() => setLearningContext({ kind: "question" })} />
                        <Button label={learningContext.kind === "grammar" ? "✓ Grammar question" : "Grammar question"} onPress={() => setLearningContext({ kind: "grammar" })} />
                      </View>}
                      {!active.chat.scenarioId && <TextInput
                        accessibilityLabel="Prompt context"
                        placeholder="Optional topic to focus your question on"
                        value={topic}
                        onChangeText={setTopic}
                        maxLength={200}
                        style={ui.input}
                        editable={!a.busy}
                      />}
                      <TextInput
                        accessibilityLabel="Message to Flo"
                        placeholder="Write to Flo…"
                        multiline
                        value={message}
                        onChangeText={setMessage}
                        onFocus={() => {
                          messageFieldFocused.current = true;
                          setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 350);
                        }}
                        onBlur={() => { messageFieldFocused.current = false; }}
                        maxLength={1000}
                        style={ui.input}
                        editable={!a.busy}
                      />
                    </>
                  )}
                </>
              ) : (
                <>
                  <Card>
                    <Heading>What would you like to practice?</Heading>
                    <Copy>
                      Ask about grammar, vocabulary, or a phrase from your
                      lesson.
                    </Copy>
                    <Button
                      label="Start a chat"
                      disabled={a.busy}
                      onPress={() => start()}
                    />
                  </Card>

                </>
              )}
            </>
          )}
          {tab === "scenarios" && <>
                  <Heading>Role-play scenarios</Heading>
                  {!r.data.scenarios.length && (
                    <Empty text="No scenarios are available yet." />
                  )}
                  {r.data.scenarios.map((s) => (
                    <Card key={s.id}>
                      <Heading>{s.title}</Heading>
                      <Copy>{s.description}</Copy>
                      <Button
                        label="Practice this scenario"
                        disabled={a.busy}
                        onPress={() => start(s.id)}
                      />
                    </Card>
                  ))}
          </>}
          {tab === "composer" && <Card>
            <Heading>Build a prompt</Heading>
            {initialContext ? <Copy>{initialContext.kind === "exercise" ? "Current exercise attached" : "Submitted answer attached"}</Copy> :
              <View style={ui.row}>
                <Button label={learningContext.kind === "grammar" ? "✓ Grammar question" : "Grammar question"} onPress={() => setLearningContext({ kind: "grammar" })} />
                <Button label={learningContext.kind === "question" ? "✓ General question" : "General question"} onPress={() => setLearningContext({ kind: "question" })} />
              </View>}
            <TextInput accessibilityLabel="Message to Flo" placeholder="Write to Flo…" value={message} onChangeText={setMessage}
              multiline editable={!a.busy} maxLength={1000} style={ui.input} />
            <Button label="Review before sending" disabled={a.busy || !message.trim()} onPress={() => start(undefined, message.trim())} />
          </Card>}
          {tab === "history" && (
            <>
              <Heading>Your conversations</Heading>
              {r.data.nextChatsCursor && <Button label="Load older chats" disabled={r.loading || a.busy} onPress={() => setChatPages(value => value + 1)} />}
              <Button
                label="Clear history"
                danger
                disabled={a.busy || (!r.data.chats.length && !active)}
                onPress={() =>
                  confirmAction(
                    language === "vi" ? "Xóa toàn bộ lịch sử Flo Tutor?" : "Clear all tutor history?",
                    language === "vi" ? "Các cuộc trò chuyện và tin nhắn sẽ bị xóa. Bạn vẫn giữ được ghi chú đã lưu." : "Your chats and messages will be deleted. Your saved notes will be kept.",
                    () =>
                      void a.run(async () => {
                        await service.clearHistory();
                        setSourceMessage(null);
                        setActive(null);
                        setMessage("");
                        await r.refresh();
                      }, "Chat history cleared."),
                  )
                }
              />
              {!r.data.chats.length && (
                <Empty text="No conversations yet. Start a chat with Flo." />
              )}
              {r.data.chats.map((c, index, chats) => {
                const date = c.createdAt && formatUiDate(c.createdAt, language, { dateStyle: "long" });
                const previous = chats[index - 1]?.createdAt;
                return <View key={c.id}>
                  {date && (!previous || date !== formatUiDate(previous, language, { dateStyle: "long" })) && <Heading translate={false}>{date}</Heading>}
                  <Card>
                  <Heading translate={false}>{c.title}</Heading>
                  <Copy>{c.saveHistory ? "Saved history" : "Temporary conversation"}</Copy>
                  <View style={ui.row}>
                    <Button
                      label="Open"
                      disabled={a.busy}
                      onPress={() => open(c.id)}
                    />
                    <Button
                      label="Rename"
                      disabled={a.busy}
                      onPress={() =>
                        setEditor({
                          title: "Rename chat",
                          fields: [
                            {
                              key: "title",
                              label: "Title",
                              value: c.title,
                              required: true,
                              max: 60,
                            },
                          ],
                          save: async (v) => {
                            const result = await service.rename(c.id, v.title, c.version);
                            setActive((current) =>
                              current?.chat.id === c.id
                                ? applyChatMetadata(current, result.chat)
                                : current,
                            );
                            await r.refresh();
                          },
                        })
                      }
                    />
                    <Button
                      label="Delete chat"
                      danger
                      disabled={a.busy}
                      onPress={() =>
                        confirmAction(
                          "Delete chat?",
                          c.title,
                          () =>
                            void a.run(async () => {
                              await service.deleteChat(c.id);
                              if (active?.chat.id === c.id) {
                                setActive(null);
                                setMessage("");
                              }
                              await r.refresh();
                            }, "Chat deleted."),
                        )
                      }
                    />
                  </View>
                </Card></View>;
              })}
            </>
          )}
          {tab === "notes" && (
            <>
              <Heading>Saved learning notes</Heading>

              {r.data.nextNotesCursor && <Button label="Load older notes" disabled={r.loading || a.busy} onPress={() => setNotePages(value => value + 1)} />}
              <Button label="Add a note" onPress={() => noteEditor()} />
              {!r.data.notes.length && (
                <Empty text="Save a useful phrase and add your own example." />
              )}
              {r.data.notes.map((n) => (
                <Card key={n.id}>
                  <Heading translate={false}>{n.phrase}</Heading>
                  <Copy translate={false}>{n.pattern}</Copy>
                  {n.chatId && n.messageId && <Button label="View original message" disabled={a.busy} onPress={() => void a.run(async () => {
                    setSourceMessage(null);
                    if (service.noteSource) {
                      const result = await service.noteSource(n.id);
                      setSourceMessage({ noteId: n.id, content: result.source.content, changed: result.sourceChanged });
                    } else {
                      const source = await readNoteSource(service, n.chatId!, n.messageId!);
                      setSourceMessage({ noteId: n.id, content: source.content, changed: Boolean(n.sourceChanged) });
                    }
                  }, "")} />}
                  {n.chatId && n.messageId && sourceMessage?.noteId === n.id && <View><Heading>Original message</Heading>
                    <Copy translate={false}>{sourceMessage.content}</Copy><Button label="Close" onPress={() => setSourceMessage(null)} /></View>}
                  {(sourceMessage?.noteId === n.id ? sourceMessage.changed : n.sourceChanged) && <Copy>Original reply has changed. Your saved note is unchanged.</Copy>}
                  <Copy translate={!n.personalExample}>{n.personalExample || "No personal example yet."}</Copy>
                  <View style={ui.row}>
                    <Button
                      label="Edit"
                      disabled={a.busy}
                      onPress={() => noteEditor(n)}
                    />
                    <Button
                      label="Delete note"
                      danger
                      disabled={a.busy}
                      onPress={() =>
                        confirmAction(
                          "Delete note?",
                          n.phrase,
                          () =>
                            void a.run(async () => {
                              await service.deleteNote(n.id);
                              await r.refresh();
                            }, "Note deleted."),
                        )
                      }
                    />
                  </View>
                </Card>
              ))}
            </>
          )}
        </>
      )}
      <Editor spec={editor} close={() => setEditor(null)} />
    </Page>
  );
}
