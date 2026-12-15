import { LessonAudioPrompt } from "../learning/player/components/LessonAudioPrompt";
import { LearningText } from "../../components/LearningText";
import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { addNetworkStateListener, getNetworkStateAsync } from "expo-network";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { useSpeechPrompt } from "../learning/audio/useSpeechPrompt";
import { practiceApi } from "./practice.service";
import { ApiError } from "../../services/api";
import { StoryQuestion } from "./StoryQuestion";
import { readingCondition, recoverLegacyProgress, resumePosition, type LocalProgress } from "./reader-progress";
import { parseReading } from "./reading";
import { DictionaryPanel } from "./DictionaryPanel";
import { isConnectionError, offlineStory } from "./downloads";
import { readDraft, writeDraft } from "./offline.storage";
import type { Bookmark, ReadingProgress } from "./practice.types";
import { ActionState, Button, Card, Choice, Editor, Empty, Field, font, GardenSubtitle, LinkCard, PracticePage, ResourceState, Section, confirmAction, s, useAction, useResource } from "./practice-ui";
import type { EditorSpec } from "./practice-ui";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "../i18n/i18n";

export function StoryLibraryScreen() {
  const resource = useResource(practiceApi.stories);
  const stories = resource.data ?? [];
  const featured = stories[0];
  const shortReads = stories.slice(1, 3);
  const openStory = (storyId: string) => router.push({ pathname: "/stories/[storyId]", params: { storyId } });
  return <PracticePage title="Learn through stories" action={featured ? { label: "Read first story", onPress: () => openStory(featured.id) } : undefined}>
    <GardenSubtitle>Read something fun. Learn language naturally.</GardenSubtitle>
    <ResourceState resource={resource} />
    {resource.connectionError && <Button label="Open downloads" onPress={() => router.push({ pathname: "/practice/[section]", params: { section: "downloads" } })} />}
    {resource.data && !featured && <Empty text="No published stories are available yet." />}
    {featured && <View style={storyStyles.layout}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Featured story: ${featured.title}`} onPress={() => openStory(featured.id)} style={storyStyles.featured}>
        <Text style={storyStyles.featuredLabel}>FEATURED / {featured.kind.toUpperCase()}</Text>
        <Text style={storyStyles.featuredTitle} translate={false}>{featured.title}</Text>
        <Text style={storyStyles.featuredDescription}>A short {featured.kind} to practice your English.</Text>
        <Text style={storyStyles.featuredMeta}>OPEN STORY · ENGLISH</Text>
      </Pressable>
      <Text style={storyStyles.sectionTitle}>SHORT READS FOR YOUR DAY</Text>
      <View style={storyStyles.shortReads}>
        {shortReads.map((story, index) => <Pressable key={story.id} accessibilityRole="button" accessibilityLabel={`Read ${story.title}`} onPress={() => openStory(story.id)} style={[storyStyles.shortRead, index % 2 === 0 ? storyStyles.shortReadBlue : storyStyles.shortReadMint]}>
          <Text style={storyStyles.shortReadTitle} translate={false}>{story.title}</Text>
          <Text style={storyStyles.shortReadMeta}>{story.kind.toUpperCase()} · READ</Text>
        </Pressable>)}
        {shortReads.length === 1 && <View style={storyStyles.shortReadPlaceholder} />}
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
  moreStories: { marginTop: 24 },
});


export function StoryReaderScreen() {
  const { storyId = "", offline } = useLocalSearchParams<{ storyId: string; offline?: string }>();
  const { user } = useAuth();
  return <Reader key={`${user?.id ?? "guest"}:${storyId}:${offline}`} id={storyId} forceOffline={offline === "1"} />;
}
function Reader({ id, forceOffline }: { id: string; forceOffline: boolean }) {
  const scrollRef = useRef<ScrollViewInstance | null>(null), paragraphOffsets = useRef<Record<number, number>>({});
  const { user, token } = useAuth(), action = useAction(), { speak, stop, isSpeaking, error: speechError } = useSpeechPrompt();
  const [mode, setMode] = useState("reader"), [position, setPosition] = useState(0), [progressReady, setProgressReady] = useState(false), [pending, setPending] = useState<LocalProgress | null>(null), [progressError, setProgressError] = useState("");
  const [word, setWord] = useState<string | null>(null);
  const [audioIndex, setAudioIndex] = useState<number | null>(null);
  const [reflection, setReflection] = useState("");
  const [conflict, setConflict] = useState(false);
  const serverTimestamp = useRef<string | undefined>(undefined);
  const resource = useResource(useCallback(async () => {
    if (!forceOffline) try { return { story: await practiceApi.story(id), offline: false }; } catch (cause) { if (!isConnectionError(cause)) throw cause; }
    const story = user ? await offlineStory(user.id, id) : null;
    if (!story) throw new ApiError(forceOffline ? "This story is not downloaded. Connect to Fluora or download it first." : "Could not connect to Fluora and no downloaded copy of this story is available. Reconnect and try again.");
    return { story, offline: true };
  }, [id, forceOffline, user?.id]));
  const marks = useResource(useCallback(() => user && resource.data && !resource.data.offline ? practiceApi.bookmarks() : Promise.resolve([] as Bookmark[]), [user?.id, resource.data]));
  const content = parseReading(resource.data?.story.content);
  const bookmark = marks.data?.find(m => m.targetType === "story" && m.targetId === id);
  useEffect(() => {
    if (progressReady && (mode === "reader" || mode === "article" || mode === "dialogue")) scrollRef.current?.scrollTo({ y: paragraphOffsets.current[position] ?? 0, animated: true });
  }, [position, progressReady, mode]);
  useEffect(() => {
    let alive = true;
    if (!resource.data) return;
    const loaded = resource.data;
    setConflict(false); setReflection(""); setAudioIndex(null);
    setMode("reader"); setProgressReady(false);
    void (async () => {
      try {
        let progress: ReadingProgress | null = null;
        const local = user ? await readDraft(user.id, `reading-${id}`) as LocalProgress | null : null;
        if (!alive) return;
        if (user) {
          const note = await readDraft(user.id, `reflect-${id}-${loaded.story.contentVersion}`);
          if (!alive) return;
          setReflection(typeof note === "string" ? note : "");
        }
        setPending(null);
        if (local?.dirty && (!local.contentVersion || local.contentVersion !== loaded.story.contentVersion)) setConflict(true);
        if (local?.dirty || loaded.offline) { progress = local; if (alive) setPending(local?.dirty ? local : null); }
        else if (user) {
          progress = await practiceApi.reading(id);
          if (alive) writeDraft(user.id, `reading-${id}`, progress && { ...progress, dirty: false });
        }
        if (alive) { serverTimestamp.current = progress?.updatedAt; setPosition(resumePosition(progress, loaded.story.contentVersion, content.paragraphs.length)); setProgressError(""); }
      } catch (cause) { if (alive) setProgressError(cause instanceof Error ? cause.message : "Could not restore your reading position."); }
      finally { if (alive) setProgressReady(true); }
    })();
    return () => { alive = false; };
  }, [resource.data, user?.id, id]);
  async function persist(local: LocalProgress) {
    if (!user) return;
    try {
      const condition = readingCondition(local);
      let saved: ReadingProgress | null = null;
      if (local.reset) await practiceApi.resetReading(id, condition, token);
      else saved = (await practiceApi.saveReading(id, local.position, local.completed, condition, token)).progress;
      serverTimestamp.current = saved?.updatedAt;
      writeDraft(user.id, `reading-${id}`, saved && { ...saved, dirty: false });
      setPending(null);
      setConflict(false);
    } catch (cause) {
      if (!local.contentVersion || (cause instanceof ApiError && cause.status === 409)) setConflict(true);
      throw cause;
    }
  }
  const save = (next: number, completed = false, reset = false) => void action.run(async () => {
    stop();
    if (!resource.data) return;
    if (!user) { setPosition(next); return; }
    const local: LocalProgress = { position: next, completed, reset, dirty: true,
      contentVersion: resource.data.story.contentVersion, updatedAt: serverTimestamp.current };
    writeDraft(user.id, `reading-${id}`, local);
    setPosition(next); setPending(local);
    if (!resource.data.offline) {
      try { await persist(local); } catch (cause) { if (!isConnectionError(cause)) throw cause; }
    }
  }, "Reading position saved.");
  const sync = () => void action.run(async () => { if (pending) await persist(pending); }, "Reading progress synchronized.");
  const onReconnect = useRef<() => void>(() => {});
  useEffect(() => {
    onReconnect.current = () => { if (pending && !conflict && progressReady && !action.busy) sync(); };
  });
  useFocusEffect(useCallback(() => {
    if (!pending || conflict || !progressReady) return;
    let focused = true;
    const connected = (state: { isConnected?: boolean; isInternetReachable?: boolean }) => {
      if (focused && state.isConnected && state.isInternetReachable !== false) onReconnect.current();
    };
    const subscription = addNetworkStateListener(connected);
    // The device may have reconnected before this draft was restored after a cold start.
    void getNetworkStateAsync().then(connected).catch(() => { /* Manual sync remains available. */ });
    return () => { focused = false; subscription.remove(); };
  }, [pending, conflict, progressReady]));
  const reset = () => confirmAction("Reset reading progress?", "This removes your saved position for this story.", () => save(0, false, true));
  const recover = () => void action.run(async () => {
    if (!user || !pending || !resource.data || resource.data.offline) return;
    const saved = await practiceApi.reading(id);
    const recovered = recoverLegacyProgress(pending, resource.data.story.contentVersion, content.paragraphs.length, saved?.updatedAt);
    confirmAction("Apply pending reading position?", "This applies your pending position to the current story and replaces its saved server position. Cancel keeps your pending position on this device.", () => void action.run(async () => {
      writeDraft(user.id, `reading-${id}`, recovered);
      setPending(recovered); setPosition(recovered.position); setConflict(false);
      await persist(recovered);
    }, "Reading progress synchronized."));
  }, "");
  const restore = () => confirmAction("Use current server position?", "Discard the pending position on this device?", () => void action.run(async () => {
    if (!user) return;
    const saved = await practiceApi.reading(id);
    writeDraft(user.id, `reading-${id}`, saved && { ...saved, dirty: false });
    setPending(null); setConflict(false);
    if (forceOffline) router.replace({ pathname: "/stories/[storyId]", params: { storyId: id } });
    else await resource.refresh();
  }, ""));
  const headings: Record<string, string> = { path: "Reading path", comprehension: "Comprehension tree", article: "Article reader", dialogue: "Dialogue comic" };
  const heading = headings[mode];
  const readerAction = mode === "comprehension"
    ? { label: "Open my shelf", onPress: () => router.push({ pathname: "/practice/[section]", params: { section: "bookmarks" } }) }
    : mode === "article" ? { label: "Look up a word", onPress: () => setWord("") }
    : mode === "dialogue" ? { label: "Plan a route", onPress: () => router.push({ pathname: "/practice/tools/[toolId]", params: { toolId: "transit" } }) }
    : mode === "reflect" ? { label: "Reading path", onPress: () => setMode("path") }
    : { label: mode === "path" ? "Answer a question" : "Check understanding", onPress: () => { stop(); setMode("comprehension"); } };
  return <PracticePage title={heading ?? resource.data?.story.title ?? "Your story"} translateTitle={Boolean(heading) || !resource.data?.story.title}
    action={resource.data ? readerAction : undefined} scrollRef={scrollRef}>
    <ResourceState resource={resource} />
    {resource.connectionError && <Button label="Open downloads" onPress={() => router.push({ pathname: "/practice/[section]", params: { section: "downloads" } })} />}
    {resource.data && <>
      {resource.data.offline && <Card><Text style={s.caption}>OFFLINE COPY · Reading progress stays on this device until you sync.</Text>
        <Button label="Open current online story" disabled={action.busy} onPress={() => {
          if (forceOffline) router.replace({ pathname: "/stories/[storyId]", params: { storyId: id } });
          else void resource.refresh();
        }} /></Card>}
      {speechError && <Text style={s.error}>{speechError}</Text>}
      {progressError ? <Card><Text style={s.error}>{progressError}</Text><Button label="Retry" onPress={() => void resource.refresh()} /></Card> : null}
      {pending && <Card><Text style={s.caption}>Reading position is saved on this device and pending sync.</Text>{conflict ? <><Text style={s.error}>The story or its saved position has changed. Connect to load the current version.</Text>
        {pending.contentVersion == null && <Button label="Recover pending reading position" disabled={action.busy || resource.data.offline} onPress={recover} />}
        <Button label="Use current server position" disabled={action.busy} onPress={restore} /></> :
        <Button label="Sync saved position" disabled={action.busy} onPress={sync} />}</Card>}
      <Choice value={mode} options={[{ id: "reader", label: "Story reader" }, { id: "path", label: "Reading path" }, { id: "article", label: "Article" }, { id: "dialogue", label: "Dialogue comic" }, { id: "comprehension", label: "Check meaning" }]} onChange={v => { stop(); setMode(v); }} />
      {!content.paragraphs.length && <Empty text="This published story has no readable paragraphs." />}
      {mode === "path" && <>
        <GardenSubtitle>Move from preview to reflection.</GardenSubtitle>
        <Section>Your reading path</Section>
        {[
          { title: "Before reading", detail: resource.data.story.title, step: "preview" },
          { title: "Read together", detail: "Follow the story", step: resource.data.story.kind === "dialogue" ? "dialogue" : "article" },
          { title: "Check meaning", detail: "Choose an answer and its evidence", step: "comprehension" },
          { title: "Reflect", detail: "Say what you learned", step: "reflect" },
        ].map(({ title, detail, step }, index) => <View key={step} style={{ flexDirection: "row", alignItems: "stretch" }}>
          <View accessible={false} style={{ width: 36, alignItems: "center", justifyContent: "center" }}>
            <View style={{ position: "absolute", width: 3, backgroundColor: "#EAF8DE", top: index === 0 ? "50%" : 0, bottom: index === 3 ? "50%" : 0 }} />
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: index === 0 || (index === 1 && position > 0) ? "#58CC02" : "#C5D8C0" }} />
          </View>
          <View style={{ flex: 1 }}><LinkCard title={title} detail={detail} translateDetail={step !== "preview"} onPress={() => setMode(step)} /></View>
        </View>)}
      </>}
      {mode === "preview" && <Card><Text style={s.cardTitle} translate={false}>{resource.data.story.title}</Text>
        <Text style={s.body} translate={false}>{content.paragraphs[0]?.text}</Text>
        <Button label="Read together" onPress={() => setMode(resource.data?.story.kind === "dialogue" ? "dialogue" : "article")} /></Card>}
      {mode === "reflect" && <Card><Field label="Say what you learned" value={reflection} onChange={setReflection} maxLength={1000} multiline />
        {user && <Button label="Save reflection on this device" disabled={action.busy || !progressReady} onPress={() => void action.run(async () => {
          writeDraft(user.id, `reflect-${id}-${resource.data!.story.contentVersion}`, reflection);
        }, "Reflection saved.")} />}</Card>}
      {(mode === "reader" || mode === "article" || mode === "dialogue") && <>
        {mode !== "reader" && <Text style={s.cardTitle} translate={false}>{resource.data.story.title}</Text>}
        <Text style={s.caption}>Paragraph {content.paragraphs.length ? position + 1 : 0} / {content.paragraphs.length} · Tap a word to explore its meaning</Text>
        {content.paragraphs.map((paragraph, i) => <View key={i} onLayout={event => { paragraphOffsets.current[i] = event.nativeEvent.layout.y; if (progressReady && i === position) scrollRef.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: false }); }} style={{ backgroundColor: mode === "dialogue" ? i % 2 ? "#EAF4FF" : "#EAF8DE" : paragraph.quote ? "#EAF8DE" : "white", borderWidth: i === position ? 1 : 0, borderColor: "#58CC02", borderRadius: 18, padding: 16, marginVertical: 7, marginLeft: mode === "dialogue" && i % 2 ? 28 : 0, marginRight: mode === "dialogue" && i % 2 === 0 ? 28 : 0 }}>
          {paragraph.speaker && <Text style={s.label} translate={false}>{paragraph.speaker}</Text>}
          <LearningText style={s.body} translate={false}>{paragraph.text.split(/(\s+)/).map((token, index) => <Text key={index} translate={false} onPress={token.trim() ? () => setWord(token.replace(/[^\p{L}'-]/gu, "").toLowerCase()) : undefined}>{token}</Text>)}</LearningText>
          {paragraph.audioUrl && (audioIndex === i
            ? <LessonAudioPrompt content={{ audioUrl: paragraph.audioUrl }} prompt={paragraph.text} exerciseType="story" />
            : <Button label="Open story audio" onPress={() => { stop(); setAudioIndex(i); }} />)}
          <Button label={isSpeaking && i === position ? "Stop reading aloud" : "Read aloud"} onPress={() => { setPosition(i); if (isSpeaking && i === position) stop(); else speak(paragraph.text); }} />
        </View>)}
        <View style={s.wrap}><Button label="Previous" disabled={conflict || Boolean(progressError) || !progressReady || action.busy || position === 0} onPress={() => save(position - 1)} /><Button label="Next / save position" disabled={conflict || Boolean(progressError) || !progressReady || action.busy || position >= content.paragraphs.length - 1} onPress={() => save(position + 1)} /><Button label="Mark read" disabled={conflict || Boolean(progressError) || !progressReady || action.busy || !content.paragraphs.length} onPress={() => save(Math.max(0, content.paragraphs.length - 1), true)} /></View>
      </>}
      {mode === "comprehension" && <>
        <GardenSubtitle>Choose an answer and the passage that supports it.</GardenSubtitle>
        {content.questions.map(question => <StoryQuestion key={`${id}:${resource.data!.story.contentVersion}:${question.sourceIndex}`}
          story={resource.data!.story} question={question} paragraphs={content.paragraphs}
          canSubmit={Boolean(user) && !resource.data!.offline} />)}
        {!content.questions.length && <Empty text="No comprehension prompts are published for this story." />}
        {content.challenge && <Button primary label={resource.data.offline ? "Connect to open the graded challenge" : "Open graded challenge in lesson player"} accessibilityLabel={resource.data.offline ? "Connect to open the graded challenge" : "Open graded challenge in lesson player"} disabled={resource.data.offline} onPress={() => { stop(); router.push({ pathname: "/lesson/[lessonId]", params: { ...content.challenge! } }); }} />}
      </>}
      {user && <><ResourceState resource={marks} /><Button label={bookmark ? "Remove story bookmark" : "Save story bookmark"} disabled={action.busy || marks.loading || Boolean(marks.error) || resource.data.offline} onPress={() => void action.run(async () => { if (bookmark) await practiceApi.removeBookmark(bookmark.id); else await practiceApi.bookmark("story", id); await marks.refresh(); }, "Bookmarks updated.")} /></>}
      <Button label="Reset reading position" disabled={conflict || Boolean(progressError) || action.busy || !progressReady} danger onPress={reset} />
      <ActionState action={action} />
    </>}
    {word !== null && <Modal visible animationType="slide" onRequestClose={() => setWord(null)}><PracticePage title="A word in context" onBack={() => setWord(null)}><Button label="Back to reading" onPress={() => setWord(null)} />{resource.data?.offline
      ? <Card><Text style={s.cardTitle} translate={false}>{word}</Text><Text style={s.body}>Connect to look up this word or save a bookmark.</Text></Card>
      : <DictionaryPanel initialWord={word} />}</PracticePage></Modal>}
  </PracticePage>;
}

export function BookmarkShelfScreen() {
  const resource = useResource(practiceApi.bookmarks), stories = useResource(practiceApi.stories), action = useAction();
  const [filter, setFilter] = useState("all"), [editor, setEditor] = useState<EditorSpec | null>(null), [word, setWord] = useState<string | null>(null);
  const edit = (bookmark: Bookmark) => setEditor({ title: "Edit bookmark", fields: [{ key: "note", label: "Note", value: bookmark.note ?? "", max: 1000, multiline: true }, { key: "tag", label: "Tag", value: bookmark.tag ?? "", max: 100 }], save: async v => { await practiceApi.editBookmark(bookmark.id, v.note || null, v.tag || null); await resource.refresh(); } });
  const visible = resource.data?.filter(mark => filter === "all" || mark.targetType === filter) ?? [];
  return <PracticePage title="Your reading shelf"><GardenSubtitle>Saved stories and words, with your own notes and tags.</GardenSubtitle><Choice value={filter} options={[{ id: "all", label: "All" }, { id: "story", label: "Stories" }, { id: "word", label: "Words" }]} onChange={setFilter} /><ResourceState resource={resource} /><ActionState action={action} />
    {resource.data && !visible.length && <Empty text="Save a story or a dictionary word to see it here." />}
    <ResourceState resource={stories} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
    {visible.map((mark, index) => <View key={mark.id} style={{ flexGrow: 1, flexBasis: "46%", minWidth: 140, marginVertical: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={mark.targetType === "word" ? mark.targetId : stories.data?.find(story => story.id === mark.targetId)?.title ?? "Saved story"} onPress={() => mark.targetType === "story" ? router.push({ pathname: "/stories/[storyId]", params: { storyId: mark.targetId } }) : setWord(mark.targetId)} style={{ minHeight: 155, padding: 16, paddingLeft: 24, borderRadius: 12, borderLeftWidth: 8, borderLeftColor: "#C2DAB7", backgroundColor: ["#EAF8DE", "#EAF4FF", "#F5E8D5"][index % 3], justifyContent: "center" }}>
        <Text style={s.caption}>{mark.targetType === "story" ? "SAVED STORY" : "SAVED WORD"}</Text>
        <Text style={s.cardTitle} translate={false}>{mark.targetType === "word" ? mark.targetId : stories.data?.find(story => story.id === mark.targetId)?.title ?? "Saved story"}</Text>
        {mark.targetType === "story" && <Text style={s.caption}>{mark.readingProgress?.completed ? "Read" : mark.readingProgress ? `Saved at paragraph ${mark.readingProgress.position + 1}` : "Not started"}</Text>}
      </Pressable>
      {!!mark.tag && <Text style={s.label} translate={false}>{mark.tag}</Text>}
      {!!mark.note && <Text style={s.caption} translate={false}>{mark.note}</Text>}
      <View style={s.wrap}><Button label="Edit note / tag" onPress={() => edit(mark)} /><Button label="Remove" danger disabled={action.busy} onPress={() => confirmAction("Remove bookmark?", "The original story or dictionary word is unchanged.", () => void action.run(async () => { await practiceApi.removeBookmark(mark.id); await resource.refresh(); }, "Bookmark removed."))} /></View>
    </View>)}
    </View>
    <Editor spec={editor} close={() => setEditor(null)} />
    {word && <Modal visible onRequestClose={() => setWord(null)}><PracticePage title="Saved word" onBack={() => setWord(null)}><Button label="Close" onPress={() => setWord(null)} /><DictionaryPanel initialWord={word} /></PracticePage></Modal>}
  </PracticePage>;
}
