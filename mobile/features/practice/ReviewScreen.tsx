import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { practiceApi } from "./practice.service";
import type { ReviewItem } from "./practice.types";
import { Flashcards } from "./VocabularyScreens";
import {
  ActionState,
  Button,
  Card,
  Choice,
  Editor,
  Empty,
  GardenSubtitle,
  PracticePage,
  ResourceState,
  confirmAction,
  s,
  useAction,
  useResource,
} from "./practice-ui";
import type { EditorSpec } from "./practice-ui";
import {
  formatUiDate,
  translateCopy,
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  useAppLanguage,
} from "../i18n/i18n";
import { ReviewSchedulePanel } from "./ReviewSchedulePanel";
import { recallState, reviewWindow } from "./review-schedule";
import { pendingReviewRating, saveReviewRating } from "./mutation-intent";
import { useAuth } from "../auth/AuthContext";
import { font, garden } from "../shared/garden-tokens";

export function ReviewScreen() {
  const { language } = useAppLanguage();
  const { user, token } = useAuth();
  const restoreRating = useCallback((itemId: string) => {
    if (!user) return Promise.reject(new Error("Sign in to save recall."));
    return pendingReviewRating(user.id, itemId);
  }, [user?.id]);
  const [now, setNow] = useState(() => new Date());
  const [recall, setRecall] = useState("all");
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [kind, setKind] = useState("all"),
    [studying, setStudying] = useState(false),
    [schedule, setSchedule] = useState("all");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const resource = useResource(
    useCallback(
      () => practiceApi.reviews(kind === "all" ? undefined : kind, true),
      [kind],
    ),
  );
  const visible = (resource.data ?? []).filter(
    (item) =>
      (schedule === "all" ||
        (schedule === "due"
          ? new Date(item.nextReviewAt) <= now
          : reviewWindow(item.nextReviewAt, now) === schedule)) &&
      (recall === "all" || recallState(item) === recall),
  );
  const action = useAction(),
    [editor, setEditor] = useState<EditorSpec | null>(null);
  const edit = (item?: ReviewItem) =>
    setEditor({
      title: item ? "Edit personal review item" : "Add personal review item",
      fields: [
        {
          key: "front",
          label: "Prompt",
          value: item?.front,
          required: true,
          max: 300,
        },
        {
          key: "back",
          label: "Answer / explanation",
          value: item?.back,
          required: true,
          max: 1000,
          multiline: true,
        },
      ],
      save: async (v) => {
        if (item) await practiceApi.updateReview(item.id, v.front, v.back);
        else await practiceApi.createReview(v.front, v.back);
        await resource.refresh();
      },
    });
  const items = resource.data ?? [];
  const dueCount = items.filter(item => new Date(item.nextReviewAt) <= now).length;
  const learnedCount = items.filter(item => ["learned", "mastered"].includes(recallState(item))).length;
  return (
    <PracticePage
      title="My vocabulary"
      headerGap={12}
      titleBottomSpacing={12}
      action={{
        label:
          "Open first flashcard",
        onPress: () => setStudying(true),
        disabled:
          resource.loading || Boolean(resource.error) || !visible.length,
      }}
    >
      <Text style={styles.subtitle}>{`${learnedCount} words learned · ${dueCount} ready for review`}</Text>
      <Text style={styles.collection}>{`${items.length} words in your collection`}</Text>
      <View style={styles.filters}>
        {[
          { id: "all", label: "All", active: schedule === "all" && recall === "all" },
          { id: "due", label: `Due ${dueCount}`, active: schedule === "due" && recall === "all" },
          { id: "mastered", label: "Mastered", active: recall === "mastered" && schedule === "all" },
        ].map(filter => <Pressable key={filter.id} accessibilityRole="radio" accessibilityState={{ checked: filter.active && kind === "all" }} onPress={() => { setKind("all"); setSchedule(filter.id === "due" ? "due" : "all"); setRecall(filter.id === "mastered" ? "mastered" : "all"); }} style={[styles.filter, filter.active && kind === "all" && styles.filterActive]}><Text style={styles.filterText}>{filter.label}</Text></Pressable>)}
      </View>
      <ResourceState resource={resource} />
      <View style={styles.tableHeader}><Text style={[styles.tableCaption, styles.wordColumn]}>WORD</Text><Text style={[styles.tableCaption, styles.topicColumn]}>TOPIC</Text><Text style={[styles.tableCaption, styles.recallColumn]}>RECALL</Text></View>
      {visible.map(item => <View key={item.id} style={styles.tableRow}>
        <Text translate={false} style={[styles.word, styles.wordColumn]}>{item.front}</Text>
        <Text style={[styles.tableCaption, styles.topicColumn, styles.topic]}>{item.kind === "mistake" ? "Mistakes" : "My cards"}</Text>
        <View style={[styles.recallColumn, styles.recallCell]} accessibilityLabel={translateCopy(item.recall?.lastCorrect === true ? "Last recall: remembered" : item.recall?.lastCorrect === false ? "Last recall: practice again" : "Not reviewed", language)}><View style={styles.track}><View style={[styles.fill, { width: item.recall?.lastCorrect === true ? "100%" : "0%" }]} /></View></View>
      </View>)}
      {resource.data && !visible.length && <Empty text="No items match this schedule and recall filter. Remembered items return in 24 hours; missed items return in 10 minutes." />}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: advancedOpen }} onPress={() => setAdvancedOpen(value => !value)} style={styles.options}><Text style={styles.filterText}>Review options</Text></Pressable>
      {advancedOpen && <>
      <GardenSubtitle>
        Personal items are editable. Mistakes come from your answer history;
        dismissing them never edits submitted answers.
      </GardenSubtitle>
      <Choice
        value={kind}
        options={[
          { id: "all", label: "All types" },
          { id: "custom", label: "My cards" },
          { id: "mistake", label: "Mistakes" },
        ]}
        onChange={setKind}
      />
      <Choice
        value={schedule}
        options={[
          { id: "due", label: "Due now" },
          { id: "all", label: "All scheduled items" },
        ]}
        onChange={setSchedule}
      />
      {resource.data && (
        <ReviewSchedulePanel
          items={resource.data}
          selected={schedule}
          select={setSchedule}
          now={now}
        />
      )}
      <Choice
        value={recall}
        options={[
          { id: "all", label: "All recall" },
          { id: "new", label: "Not reviewed" },
          { id: "review", label: "Needs review" },
          { id: "learned", label: "Learned" },
          { id: "mastered", label: "Mastered" },
        ]}
        onChange={setRecall}
      />
      <Text style={s.caption}>
        Recall is self-assessed. Learned: last answer remembered. Mastered:
        three most recent answers remembered. These labels are not a language
        proficiency score.
      </Text>
      <Button label="Add personal item" onPress={() => edit()} />
      <Button
        label="View / restore dismissed mistake patterns"
        onPress={() => router.push({ pathname: "/learning/insights", params: { section: "misconceptions", filter: "dismissed" } })}
      />
      <ResourceState resource={resource} />
      <ActionState action={action} />
      {resource.data && visible.length === 0 && (
        <Empty text="No items match this schedule and recall filter. Remembered items return in 24 hours; missed items return in 10 minutes." />
      )}
      {visible.map((item) => (
        <Card key={item.id}>
          <Text style={s.cardTitle} translate={false}>
            {item.front}
          </Text>
          <Text style={s.caption}>
            {item.kind === "mistake"
              ? `Derived mistake · ${item.mistakeCount ?? 0} errors`
              : "Personal review item"}{" "}
            · Due{" "}
            {formatUiDate(item.nextReviewAt, language, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </Text>
          <Text style={s.caption}>
            {item.recall?.attempts ?? 0} saved recall outcomes ·{" "}
            {recallState(item)}
          </Text>
          <View style={s.wrap}>
            {item.kind === "custom" && (
              <Button label="Edit" onPress={() => edit(item)} />
            )}
            <Button
              label={item.kind === "mistake" ? "Dismiss" : "Delete"}
              danger
              disabled={action.busy}
              onPress={() =>
                confirmAction(
                  item.kind === "mistake"
                    ? "Dismiss this mistake?"
                    : "Delete review item?",
                  item.kind === "mistake"
                    ? "Your original answers remain unchanged. Restore it from Learning Insights."
                    : "This removes your personal review item and its schedule.",
                  () =>
                    void action.run(async () => {
                      await practiceApi.deleteReview(item.id);
                      await resource.refresh();
                    }, "Review queue updated."),
                )
              }
            />
          </View>
        </Card>
      ))}
      </>}
      <Editor spec={editor} close={() => setEditor(null)} />
      {studying && (
        <Flashcards
          key={user?.id}
          cards={visible}
          restoreRating={restoreRating}
          onRate={async (id, correct) => {
            if (!user || !token) throw new Error("Sign in to save recall.");
            await saveReviewRating(
              user.id,
              id,
              correct,
              (key) => practiceApi.answerReview(id, correct, key, token),
            );
          }}
          close={() => {
            setStudying(false);
            setNow(new Date());
            void resource.refresh();
          }}
        />
      )}
    </PracticePage>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontFamily: font.body, color: garden.muted, fontSize: 16, lineHeight: 24, marginBottom: 12 },
  collection: { fontFamily: font.bold, color: garden.forest, fontSize: 18, lineHeight: 25, marginBottom: 17 },
  filters: { flexDirection: "row", gap: 9, marginBottom: 24 },
  filter: { flex: 1, backgroundColor: "#f7faf6", borderRadius: 16, minHeight: 34, padding: 8, justifyContent: "center" },
  filterActive: { backgroundColor: garden.mint },
  filterText: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  tableHeader: { flexDirection: "row", gap: 8, marginBottom: 26 },
  tableCaption: { fontFamily: font.bold, color: garden.muted, fontSize: 12, lineHeight: 18 },
  wordColumn: { flex: 100 },
  topicColumn: { flex: 110 },
  recallColumn: { flex: 106 },
  tableRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, minHeight: 52, paddingBottom: 12 },
  word: { fontFamily: font.bold, color: garden.ink, fontSize: 18, lineHeight: 25 },
  topic: { marginTop: 4 },
  recallCell: { marginTop: 9, paddingRight: 6 },
  track: { height: 7, borderRadius: 4, backgroundColor: garden.line, overflow: "hidden" },
  fill: { height: 7, borderRadius: 4, backgroundColor: garden.green },
  options: { minHeight: 44, marginTop: 24, paddingHorizontal: 12, justifyContent: "center", alignSelf: "flex-start", backgroundColor: garden.blue, borderRadius: 16 },
});
