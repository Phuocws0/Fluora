import { LearningText } from "../../components/LearningText";
import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { LessonAudioPrompt } from "../learning/player/components/LessonAudioPrompt";
import { useSpeechPrompt } from "../learning/audio/useSpeechPrompt";
import { practiceApi } from "./practice.service";
import { parseReading } from "./reading";
import { ComprehensionBranch } from "./ComprehensionBranch";
import { DictionaryPanel } from "./DictionaryPanel";
import { isConnectionError, offlineStory } from "./downloads";
import { readDraft, writeDraft } from "./offline.storage";
import type { Bookmark, ReadingProgress } from "./practice.types";
import { ActionState, Button, Card, Choice, Editor, Empty, Field, font, GardenSubtitle, LinkCard, PracticePage, ResourceState, Section, confirmAction, garden, s, useAction, useResource } from "./practice-ui";
import type { EditorSpec } from "./practice-ui";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";

export function StoryLibraryScreen() {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / Math.max(1, fontScale) < 320;
  const resource = useResource(practiceApi.stories);
  const stories = resource.data ?? [];
  const featured = stories[0];
  const shortReads = stories.slice(1, 3);
  const openStory = (storyId: string) => router.push({ pathname: "/stories/[storyId]", params: { storyId } });
  return <PracticePage title="Learn through stories" action={featured ? { label: "Read first story", onPress: () => openStory(featured.id) } : undefined}>
    <GardenSubtitle>Read something fun. Learn language naturally.</GardenSubtitle>
    <ResourceState resource={resource} />
    {resource.connectionError && <Button label="Open offline downloads" onPress={() => router.push("/practice/downloads")} />}
    {resource.data && !featured && <Empty text="No published stories are available yet." />}
    {featured && <View style={storyStyles.layout}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Featured story: ${featured.title}`} onPress={() => openStory(featured.id)} style={storyStyles.featured}>
        <Text style={storyStyles.featuredLabel}>FEATURED / {featured.kind.toUpperCase()}</Text>
        <Text style={storyStyles.featuredTitle} translate={false}>{featured.title}</Text>
        <Text style={storyStyles.featuredDescription}>A short {featured.kind} to practice your English.</Text>
        <Text style={storyStyles.featuredMeta}>OPEN STORY · ENGLISH</Text>
      </Pressable>
      {shortReads.length > 0 && <Text style={storyStyles.sectionTitle}>SHORT READS FOR YOUR DAY</Text>}
      <View style={[storyStyles.shortReads, stacked && { flexDirection: "column" }]}>
        {shortReads.map((story, index) => <Pressable key={story.id} accessibilityRole="button" accessibilityLabel={`Read ${story.title}`} onPress={() => openStory(story.id)} style={[storyStyles.shortRead, stacked && { flex: 0 }, index % 2 === 0 ? storyStyles.shortReadBlue : storyStyles.shortReadMint]}>
          <Text style={storyStyles.shortReadTitle} translate={false}>{story.title}</Text>
          <Text style={storyStyles.shortReadMeta}>{story.kind.toUpperCase()} · READ</Text>
        </Pressable>)}
        {!stacked && shortReads.length === 1 && <View style={storyStyles.shortReadPlaceholder} />}
      </View>
      {stories.length > 3 && <View style={storyStyles.moreStories}>
        <Section>MORE STORIES</Section>
        {stories.slice(3).map(story => <LinkCard key={story.id} title={story.title} detail={story.kind} onPress={() => openStory(story.id)} />)}
      </View>}
    </View>}
  </PracticePage>;
}

const storyStyles = StyleSheet.create({
  layout: { minHeight: 450, position: "relative", width: "100%" },
  featured: { backgroundColor: "#236c19", borderRadius: 16, minHeight: 220, overflow: "hidden", padding: 14, width: "100%" },
  featuredLabel: { color: "#eaf8de", fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  featuredTitle: { color: "#ffffff", fontFamily: font.heavy, fontSize: 32, lineHeight: 40, marginTop: 6, maxWidth: 260 },
  featuredDescription: { color: "#ffffff", fontFamily: font.bold, fontSize: 15, lineHeight: 22, marginTop: 6, maxWidth: 270 },
  featuredMeta: { color: "#eaf8de", fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 6 },
  sectionTitle: { color: "#65766c", fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 26, width: "100%" },
  shortReads: { flexDirection: "row", gap: 12, marginTop: 16, width: "100%" },
  shortRead: { borderRadius: 16, minHeight: 136, padding: 14, flex: 1 },
  shortReadBlue: { backgroundColor: "#eaf4ff" },
  shortReadMint: { backgroundColor: "#eaf8de" },
  shortReadTitle: { color: "#236c19", fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  shortReadMeta: { color: "#65766c", fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 6 },
  shortReadPlaceholder: { flex: 1 },
  path: { borderLeftWidth: 2, borderLeftColor: garden.mint, paddingLeft: 12, marginTop: 10 },
  moreStories: { marginTop: 24 },
});

type LocalProgress = ReadingProgress & { dirty: boolean; contentVersion?: number; reset?: boolean };
export function StoryReaderScreen() {
  const { storyId = "", offline } = useLocalSearchParams<{ storyId: string; offline?: string }>();
  const { user } = useAuth();
  return <Reader key={`${user?.id ?? "guest"}:${storyId}:${offline}`} id={storyId} forceOffline={offline === "1"} />;
}
function Reader({ id, forceOffline }: { id: string; forceOffline: boolean }) {
  const scrollRef = useRef<ScrollViewInstance | null>(null), paragraphOffsets = useRef<Record<number, number>>({});
  const { user, token } = useAuth(), action = useAction(), { speak, stop, isSpeaking, speechError } = useSpeechPrompt();
  const [mode, setMode] = useState("article"), [position, setPosition] = useState(0), [progressReady, setProgressReady] = useState(false), [pending, setPending] = useState<LocalProgress | null>(null), [progressError, setProgressError] = useState("");
  const [word, setWord] = useState<string | null>(null);
  const [reflection, setReflection] = useState("");
  const resource = useResource(useCallback(async () => {
    if (!forceOffline) try { return { story: await practiceApi.story(id), offline: false }; } catch (cause) { if (!isConnectionError(cause)) throw cause; }
    const story = user ? await offlineStory(user.id, id) : null;
    if (!story) throw new Error(forceOffline ? "This story is not downloaded. Connect to Fluora or download it first." : "Could not connect to Fluora and no downloaded copy of this story is available. Reconnect and try again.");
    return { story, offline: true };
  }, [id, forceOffline, user?.id]));
  const marks = useResource(useCallback(() => user && resource.data && !resource.data.offline ? practiceApi.bookmarks() : Promise.resolve([] as Bookmark[]), [user?.id, resource.data]));
  const content = parseReading(resource.data?.story.content);
  const bookmark = marks.data?.find(m => m.targetType === "story" && m.targetId === id);
  useEffect(() => {
    if (progressReady && (mode === "article" || mode === "dialogue")) scrollRef.current?.scrollTo({ y: paragraphOffsets.current[position] ?? 0, animated: true });
  }, [position, progressReady, mode]);
  useEffect(() => {
    let alive = true;
    if (!resource.data) return;
    const loaded = resource.data;
    setMode(resource.data.story.kind === "dialogue" ? "dialogue" : "article"); setProgressReady(false);
    void (async () => {
      try {
        let progress: ReadingProgress | null = null;
        if (user) {
          const saved = await readDraft(user.id, `reflection-${id}-${loaded.story.contentVersion ?? 0}`);
          if (alive) setReflection(typeof saved === "string" ? saved : "");
        }
        const local = user ? await readDraft(user.id, `reading-${id}`) as LocalProgress | null : null;
        if (local?.dirty || loaded.offline) { progress = local; if (alive) setPending(local?.dirty ? local : null); }
        else if (user) {
          progress = await practiceApi.reading(id, token ?? undefined);
          if (alive) writeDraft(user.id, `reading-${id}`, progress && { ...progress, dirty: false });
        }
        if (alive) { setPosition(Math.min(Math.max(0, progress?.position ?? 0), Math.max(0, content.paragraphs.length - 1))); setProgressError(""); }
      } catch (cause) { if (alive) setProgressError(cause instanceof Error ? cause.message : "Could not restore your reading position."); }
      finally { if (alive) setProgressReady(true); }
    })();
    return () => { alive = false; };
  }, [resource.data, user?.id, id]);
  const pendingVersionConflict = !!pending && (pending.contentVersion === undefined || pending.contentVersion !== resource.data?.story.contentVersion);
  const save = (next: number, completed = false) => void action.run(async () => {
    stop();
    if (!user) { setPosition(next); return; }
    const local: LocalProgress = { position: next, completed, dirty: true, contentVersion: resource.data?.story.contentVersion };
    writeDraft(user.id, `reading-${id}`, local); setPosition(next); setPending(local);
    if (!resource.data?.offline && !pending) {
      try { await practiceApi.saveReading(id, next, completed, token ?? undefined); writeDraft(user.id, `reading-${id}`, { ...local, dirty: false }); setPending(null); }
      catch (cause) { if (!isConnectionError(cause)) throw cause; }
    }
  }, user ? "Reading position saved." : "Reading position updated for this visit.");
  const sync = () => void action.run(async () => {
    if (!user || !pending) return;
    const current = await practiceApi.story(id);
    if (pending.contentVersion === undefined || pending.contentVersion !== current.contentVersion) throw new Error("The saved position belongs to another story version. Use the server position to continue.");
    if (pending.reset) await practiceApi.resetReading(id, token ?? undefined); else await practiceApi.saveReading(id, pending.position, pending.completed, token ?? undefined);
    writeDraft(user.id, `reading-${id}`, { ...pending, dirty: false }); setPending(null);
  }, "Reading progress synchronized.");
  const reset = () => confirmAction("Reset reading progress?", "This removes your saved position for this story.", () => void action.run(async () => {
    stop();
    if (user) {
      const local: LocalProgress = { position: 0, completed: false, dirty: true, reset: true, contentVersion: resource.data?.story.contentVersion };
      writeDraft(user.id, `reading-${id}`, local); setPending(local);
      if (!resource.data?.offline && !pending) {
        try {
          await practiceApi.resetReading(id, token ?? undefined);
          writeDraft(user.id, `reading-${id}`, { ...local, dirty: false });
          setPending(null);
        } catch (cause) {
          if (!isConnectionError(cause)) throw cause;
        }
      }
    }
    setPosition(0);
  }, "Reading position reset."));
  const readerTitle = mode === "path" ? "Reading path" : mode === "comprehension" ? "Comprehension tree" : resource.data?.story.title;
  const readerAction = mode === "comprehension"
    ? { label: "Open my shelf", onPress: () => router.push("/practice/bookmarks") }
    : { label: mode === "path" ? "Answer a question" : "Check understanding", onPress: () => { stop(); setMode("comprehension"); } };
  return <PracticePage title={readerTitle ?? "Your story"} translateTitle={mode === "path" || mode === "comprehension" || !resource.data?.story.title}
    action={resource.data ? readerAction : undefined} scrollRef={scrollRef}>
    <ResourceState resource={resource} />
    {resource.error && <Button label="Open offline downloads" onPress={() => router.push("/practice/downloads")} />}
    {resource.data && <>
      {resource.data.offline && <Text style={s.caption}>OFFLINE COPY · Reading progress stays on this device until you sync.</Text>}
      {resource.data.offline && <Button label="Reopen online" onPress={() => forceOffline ? router.replace({ pathname: "/stories/[storyId]", params: { storyId: id } }) : void resource.refresh()} />}
      {speechError && <Text style={s.error}>{speechError}</Text>}
      {progressError ? <Text style={s.error}>{progressError}</Text> : null}
      {pending && <Card>{pendingVersionConflict && <Text style={s.error}>The saved position belongs to another story version. Use the server position to continue.</Text>}<Text style={s.caption}>Reading position is saved on this device and pending sync.</Text><Button label="Sync saved position" disabled={action.busy || pendingVersionConflict} onPress={() => confirmAction("Replace server progress?", "Syncing applies this device’s position or reset over the current server progress.", sync)} />
        <Button label="Use server position" disabled={action.busy} onPress={() => void action.run(async () => {
          if (!user) return;
          const server = await practiceApi.reading(id, token ?? undefined);
          writeDraft(user.id, `reading-${id}`, server && { ...server, dirty: false });
          setPending(null); setPosition(Math.max(0, Math.min(server?.position ?? 0, content.paragraphs.length - 1)));
        }, "Reading position restored.")} /></Card>}
      <Choice value={mode} options={[{ id: "path", label: "Reading path" }, { id: "article", label: "Article" }, { id: "dialogue", label: "Dialogue comic" }, { id: "comprehension", label: "Check meaning" }]} onChange={v => { stop(); setMode(v); }} />
      {mode === "path" && <Card>
        <Section>YOUR READING PATH</Section>
        <Text style={s.cardTitle} translate={false}>{resource.data.story.title}</Text>
        <View style={storyStyles.path}>
        <View style={s.linkCard}><Text style={s.cardTitle}>Before reading</Text>
          <Text style={s.body} translate={false}>{content.paragraphs[0]?.text}</Text></View>
        <LinkCard title="Read together" detail="Follow the story" onPress={() => setMode(resource.data?.story.kind === "dialogue" ? "dialogue" : "article")} />
        <LinkCard title="Check meaning" detail={String(content.questions.length)} onPress={() => setMode("comprehension")} />
        <Field label="Reflect · What did you learn?" value={reflection} onChange={setReflection} multiline maxLength={1000} />
        </View>
        {user && <Button label="Save reflection on this device" disabled={action.busy} onPress={() => void action.run(async () => {
          writeDraft(user.id, `reflection-${id}-${resource.data?.story.contentVersion ?? 0}`, reflection);
        }, "Reflection saved on this device.")} />}
      </Card>}
      {!content.paragraphs.length && <Empty text="This published story has no readable paragraphs." />}
      {(mode === "article" || mode === "dialogue") && <>
        <Text style={s.caption}>Paragraph {content.paragraphs.length ? position + 1 : 0} / {content.paragraphs.length} · Tap a word to explore its meaning</Text>
        {content.paragraphs.map((paragraph, i) => <View key={i} onLayout={event => { paragraphOffsets.current[i] = event.nativeEvent.layout.y; if (progressReady && i === position) scrollRef.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: false }); }} style={{ backgroundColor: mode === "dialogue" ? i % 2 ? "#EAF4FF" : "#EAF8DE" : paragraph.quote ? "#EAF8DE" : "white", borderWidth: i === position ? 1 : 0, borderColor: "#58CC02", borderRadius: 18, padding: 16, marginVertical: 7, marginLeft: mode === "dialogue" && i % 2 ? 28 : 0 }}>
          {paragraph.imageUrl && <Image source={{ uri: paragraph.imageUrl }} resizeMode="contain" style={{ width: "100%", height: 160 }} />}
          {paragraph.speaker && <Text style={s.label} translate={false}>{paragraph.speaker}</Text>}
          <LearningText style={s.body} translate={false}>{paragraph.text.split(/(\s+)/).map((token, index) => <Text key={index} onPress={token.trim() ? () => setWord(token.replace(/[^\p{L}'-]/gu, "").toLowerCase()) : undefined}>{token}</Text>)}</LearningText>
          {paragraph.audioUrl && <LessonAudioPrompt content={paragraph} prompt={paragraph.text} />}
          <Button label={isSpeaking && i === position ? "Stop reading aloud" : "Read aloud"} onPress={() => { setPosition(i); if (isSpeaking && i === position) stop(); else speak(paragraph.text); }} />
        </View>)}
        <View style={s.wrap}><Button label="Previous" disabled={!progressReady || pendingVersionConflict || action.busy || position === 0} onPress={() => save(position - 1)} /><Button label="Next / save position" disabled={!progressReady || pendingVersionConflict || action.busy || position >= content.paragraphs.length - 1} onPress={() => save(position + 1)} /><Button label="Mark read" disabled={!progressReady || pendingVersionConflict || action.busy || !content.paragraphs.length} onPress={() => save(Math.max(0, content.paragraphs.length - 1), true)} /></View>
      </>}
      {mode === "comprehension" && <>
        <GardenSubtitle>Choose an answer and find evidence.</GardenSubtitle>
        {content.questions.map(question => <ComprehensionBranch key={`${id}:${resource.data!.story.contentVersion}:${question.index}`} storyId={id}
          version={resource.data!.story.contentVersion} question={question} paragraphs={content.paragraphs}
          online={!!user && !resource.data!.offline} reload={() => void resource.refresh()} />)}
        {!content.questions.length && <Empty text="No comprehension prompts are published for this story." />}
        {content.challenge && <Button primary label={resource.data.offline ? "Connect to open the graded challenge" : "Open graded challenge in lesson player"} disabled={resource.data.offline} onPress={() => { stop(); router.push({ pathname: "/lesson/[lessonId]", params: { ...content.challenge! } }); }} />}
      </>}
      {user && <><ResourceState resource={marks} /><Button label={bookmark ? "Remove story bookmark" : "Save story bookmark"} disabled={action.busy || marks.loading || Boolean(marks.error) || resource.data.offline} onPress={() => void action.run(async () => { if (bookmark) await practiceApi.removeBookmark(bookmark.id); else await practiceApi.bookmark("story", id); await marks.refresh(); }, "Bookmarks updated.")} /></>}
      <Button label="Reset reading position" disabled={action.busy || !progressReady || pendingVersionConflict} danger onPress={reset} />
      <ActionState action={action} />
    </>}
    {word !== null && <Modal visible animationType="slide" onRequestClose={() => setWord(null)}><PracticePage title="A word in context" onBack={() => setWord(null)}><Button label="Back to reading" onPress={() => setWord(null)} />{resource.data?.offline ? <Empty text="Connect to look up this word or change bookmarks." /> : <DictionaryPanel initialWord={word} />}</PracticePage></Modal>}
  </PracticePage>;
}

export function BookmarkShelfScreen() {
  const resource = useResource(practiceApi.bookmarks), stories = useResource(practiceApi.stories), action = useAction();
  const [filter, setFilter] = useState("all"), [editor, setEditor] = useState<EditorSpec | null>(null), [word, setWord] = useState<string | null>(null);
  const edit = (bookmark: Bookmark) => setEditor({ title: "Edit bookmark", fields: [{ key: "note", label: "Note", value: bookmark.note ?? "", max: 1000, multiline: true }, { key: "tag", label: "Tag", value: bookmark.tag ?? "", max: 100 }], save: async v => { await practiceApi.editBookmark(bookmark.id, v.note || null, v.tag || null); await resource.refresh(); } });
  const visible = resource.data?.filter(mark => filter === "all" || mark.targetType === filter) ?? [];
  return <PracticePage title="Your reading shelf"><GardenSubtitle>Saved stories and words, with your own notes and tags.</GardenSubtitle><Choice value={filter} options={[{ id: "all", label: "All" }, { id: "story", label: "Stories" }, { id: "word", label: "Words" }]} onChange={setFilter} /><ResourceState resource={resource} /><ActionState action={action} />
    {resource.data && !visible.length && <Empty text="Save a story or a dictionary word to see it here." />}
    {visible.map(mark => <Card key={mark.id}><LinkCard title={mark.targetType === "story" ? stories.data?.find(story => story.id === mark.targetId)?.title ?? "Saved story" : mark.targetId} detail={mark.note ?? mark.tag ?? mark.targetType} onPress={() => mark.targetType === "story" ? router.push({ pathname: "/stories/[storyId]", params: { storyId: mark.targetId } }) : setWord(mark.targetId)} translateTitle={mark.targetType === "story" && !stories.data?.some(story => story.id === mark.targetId)} translateDetail={false} /><View style={s.wrap}><Button label="Edit note / tag" onPress={() => edit(mark)} /><Button label="Remove" danger disabled={action.busy} onPress={() => confirmAction("Remove bookmark?", "The original story or dictionary word is unchanged.", () => void action.run(async () => { await practiceApi.removeBookmark(mark.id); await resource.refresh(); }, "Bookmark removed."))} /></View></Card>)}
    <Editor spec={editor} close={() => setEditor(null)} />
    {word && <Modal visible onRequestClose={() => setWord(null)}><PracticePage title="Saved word" onBack={() => setWord(null)}><Button label="Close" onPress={() => setWord(null)} /><DictionaryPanel initialWord={word} /></PracticePage></Modal>}
  </PracticePage>;
}
