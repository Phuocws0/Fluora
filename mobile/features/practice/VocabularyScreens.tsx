import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useSpeechPrompt } from "../learning/audio/useSpeechPrompt";
import { practiceApi } from "./practice.service";
import type { Deck, WordCard } from "./practice.types";
import {
  ActionState,
  Button,
  Card,
  Choice,
  Editor,
  Empty,
  Field,
  GardenSubtitle,
  LinkCard,
  PracticePage,
  ResourceState,
  confirmAction,
  s,
  useAction,
  useResource,
} from "./practice-ui";
import type { EditorSpec } from "./practice-ui";
import { font, garden } from "../shared/garden-tokens";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "../i18n/i18n";

export function Flashcards({
  cards,
  close,
  onRate,
  restoreRating,
}: {
  cards: Array<{
    id: string;
    front: string;
    back: string;
    example?: string | null;
  }>;
  close: () => void;
  onRate?: (id: string, correct: boolean) => Promise<void>;
  restoreRating?: (id: string) => Promise<boolean | null>;
}) {
  const [sessionCards] = useState(() => [...cards]);
  const [results, setResults] = useState<boolean[]>([]);
  const pendingRating = useRef<boolean | null>(null);
  const [index, setIndex] = useState(0),
    [flipped, setFlipped] = useState(false);
  const action = useAction();
  const { speak, stop } = useSpeechPrompt();
  const card = sessionCards[index];
  const cardId = card?.id;
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoredRating, setRestoredRating] = useState<{
    cardId: string;
    attempt: number;
    error: string | null;
  } | null>(null);
  useEffect(() => {
    if (!cardId || !restoreRating) return;
    let active = true;
    void restoreRating(cardId).then((correct) => {
      if (!active) return;
      pendingRating.current = correct;
      setRestoredRating({ cardId, attempt: restoreAttempt, error: null });
    }).catch((cause: unknown) => {
      if (!active) return;
      setRestoredRating({ cardId, attempt: restoreAttempt, error: cause instanceof Error ? cause.message : "The pending recall result could not be restored." });
    });
    return () => { active = false; };
  }, [cardId, restoreRating, restoreAttempt]);
  const restored = restoredRating?.cardId === cardId && restoredRating?.attempt === restoreAttempt;
  const restoreError = restored ? restoredRating?.error : null;
  const ratingReady = !restoreRating || (restored && !restoreError);
  const exit = (destination?: Href) => {
    if (action.busy) return;
    const done = () => {
      stop();
      close();
      if (destination) router.dismissTo(destination);
    };
    if (card)
      confirmAction(
        "Leave this practice?",
        onRate
          ? "Saved answers stay saved. Unanswered cards stay in your queue."
          : "This deck session is not saved to spaced review.",
        done,
      );
    else done();
  };
  const next = async (correct: boolean) => {
    if (!ratingReady || action.busy) return;
    if (pendingRating.current !== null && pendingRating.current !== correct)
      return;
    pendingRating.current = correct;
    if (
      await action.run(async () => {
        if (onRate && card) await onRate(card.id, correct);
      }, "")
    ) {
      stop();
      pendingRating.current = null;
      setResults((r) => [...r, correct]);
      setFlipped(false);
      setIndex((i) => i + 1);
    }
  };
  return (
    <Modal visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => exit()}>
      <PracticePage
        title={card && flipped ? card.front : card ? "Do you remember?" : "Practice complete"}
        translateTitle={!card || !flipped}
        onBack={() => exit()}
        onTabPress={destination => exit(destination)}
        action={
          card && !flipped
            ? { label: "Reveal meaning", onPress: () => setFlipped(true) }
            : !card
              ? { label: "Return to practice", onPress: () => exit() }
              : { label: pendingRating.current === true ? "Retry: I remembered" : "I remembered", disabled: !ratingReady || action.busy || pendingRating.current === false, onPress: () => void next(true) }
        }
      >
        {card ? (
          <>
            <Text style={flashcardStyles.subtitle}>
              {`FLASHCARD ${String(index + 1).padStart(2, "0")} / ${String(sessionCards.length).padStart(2, "0")}`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={flipped ? "Show word" : "Reveal meaning"}
              onPress={() => setFlipped(!flipped)}
              style={flashcardStyles.card}
            >
              <Text
                style={flashcardStyles.word}
                translate={false}
              >
                {flipped ? card.back : card.front}
              </Text>
              {flipped && card.example ? (
                <Text style={flashcardStyles.cardBody} translate={false}>
                  {card.example}
                </Text>
              ) : null}
              <Text style={flashcardStyles.cardBody}>
                Tap to {flipped ? "show word" : "flip"}
              </Text>
            </Pressable>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: sessionCards.length, now: index + 1 }} style={flashcardStyles.progress}><View style={[flashcardStyles.progressFill, { width: `${100 * (index + 1) / sessionCards.length}%` }]} /></View>
            <Button label="Listen" onPress={() => speak(card.front)} />
            {flipped && (
              <View style={s.wrap}>
                <Button
                  label={pendingRating.current === false ? "Retry: Practice again" : "Practice again"}
                  disabled={!ratingReady || action.busy || pendingRating.current === true}
                  onPress={() => void next(false)}
                />
              </View>
            )}
            {restoreError && (
              <>
                <Text style={s.error}>{restoreError}</Text>
                <Button label="Retry" onPress={() => setRestoreAttempt((value) => value + 1)} />
              </>
            )}
            {onRate && (
              <Text style={s.caption}>
                Remembered: next review in 24 hours. Practice again: 10 minutes.
              </Text>
            )}
          </>
        ) : (
          <>
            <Card>
              <Text style={s.cardTitle}>
                {results.filter(Boolean).length} remembered ·{" "}
                {results.filter((r) => !r).length} to practice again
              </Text>
              <Text style={s.caption}>
                {results.length} / {sessionCards.length} cards completed
              </Text>
            </Card>
            <GardenSubtitle>
              {onRate
                ? "Your self-assessed recall results were saved. Return to refresh the schedule."
                : "These are results for this session only. Add independent copies to spaced review to save future recall outcomes."}
            </GardenSubtitle>
          </>
        )}
        <ActionState action={action} />
      </PracticePage>
    </Modal>
  );
}

const flashcardStyles = StyleSheet.create({
  subtitle: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24, marginBottom: 16 },
  card: { minHeight: 300, borderRadius: 28, backgroundColor: garden.mint, justifyContent: "center", alignItems: "center", padding: 16, gap: 8 },
  word: { fontFamily: font.heavy, fontSize: 32, lineHeight: 40, color: garden.forest, textAlign: "center" },
  cardBody: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: garden.forest, textAlign: "center" },
  progress: { height: 10, backgroundColor: garden.line, borderRadius: 5, marginVertical: 16, overflow: "hidden" },
  progressFill: { height: 10, borderRadius: 5, backgroundColor: garden.green },
});

export function DeckListScreen() {
  const resource = useResource(practiceApi.decks),
    action = useAction();
  const [query, setQuery] = useState("");
  const visible = (resource.data ?? []).filter((deck) =>
    deck.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const [editor, setEditor] = useState<EditorSpec | null>(null);
  const edit = (deck?: Deck) =>
    setEditor({
      title: deck ? "Rename deck" : "Create a deck",
      fields: [
        {
          key: "name",
          label: "Deck name",
          value: deck?.name,
          required: true,
          max: 120,
        },
      ],
      save: async (v) => {
        if (deck) await practiceApi.renameDeck(deck.id, v.name);
        else await practiceApi.createDeck(v.name);
        await resource.refresh();
      },
    });
  return (
    <PracticePage
      title="My vocabulary"
      action={{ label: "Create a word deck", onPress: () => edit() }}
    >
      <GardenSubtitle>
        Collect useful words and build your daily practice.
      </GardenSubtitle>
      <Card>
        <Text style={s.cardTitle}>
          {resource.data?.reduce(
            (total, deck) => total + (deck._count?.cards ?? 0),
            0,
          ) ?? 0}{" "}
          words · {resource.data?.length ?? 0} collections
        </Text>
        <Text style={s.caption}>
          Deck cards and review copies are independent. Saved recall is
          available in your review queue.
        </Text>
      </Card>
      <Field label="Find a collection" value={query} onChange={setQuery} />
      <Button
        label="View saved recall and schedule"
        onPress={() =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "review" },
          })
        }
      />
      <Button
        label="Import CSV / JSON"
        onPress={() =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "import" },
          })
        }
      />
      <ResourceState resource={resource} />
      <ActionState action={action} />
      {resource.data?.length === 0 && (
        <Empty text="Create your first personal deck. Curated lessons stay read-only." />
      )}
      {resource.data && resource.data.length > 0 && !visible.length && (
        <Empty text="No collections match your search." />
      )}
      {visible.map((deck) => (
        <Card key={deck.id}>
          <LinkCard
            translateTitle={false}
            title={deck.name}
            detail={`${deck._count?.cards ?? 0} cards`}
            onPress={() =>
              router.push({
                pathname: "/practice/decks/[deckId]",
                params: { deckId: deck.id },
              })
            }
          />
          <View style={s.wrap}>
            <Button label="Rename" onPress={() => edit(deck)} />
            <Button
              label="Delete deck"
              danger
              disabled={action.busy}
              onPress={() =>
                confirmAction(
                  "Delete deck and all cards?",
                  "This permanently removes your personal cards.",
                  () =>
                    void action.run(async () => {
                      await practiceApi.deleteDeck(deck.id);
                      await resource.refresh();
                    }, "Deck deleted."),
                )
              }
            />
          </View>
        </Card>
      ))}
      <Editor spec={editor} close={() => setEditor(null)} />
    </PracticePage>
  );
}

export function DeckDetailScreen() {
  const { deckId = "" } = useLocalSearchParams<{ deckId: string }>();
  return <DeckDetail key={deckId} id={deckId} />;
}
function DeckDetail({ id }: { id: string }) {
  const resource = useResource(useCallback(() => practiceApi.deck(id), [id]));
  const action = useAction();
  const [query, setQuery] = useState(""),
    [tag, setTag] = useState("all"),
    [studying, setStudying] = useState(false);
  const [editor, setEditor] = useState<EditorSpec | null>(null),
    [scheduled, setScheduled] = useState<string[]>([]);
  const cards = resource.data?.cards ?? [];
  const visible = cards.filter(
    (card) =>
      (tag === "all" || card.tag === tag) &&
      `${card.front} ${card.back}`.toLowerCase().includes(query.toLowerCase()),
  );
  const edit = (card?: WordCard) =>
    setEditor({
      title: card ? "Edit card" : "Add a card",
      fields: [
        {
          key: "front",
          label: "Front / word",
          value: card?.front,
          required: true,
          max: 300,
        },
        {
          key: "back",
          label: "Back / meaning",
          value: card?.back,
          required: true,
          max: 1000,
          multiline: true,
        },
        { key: "tag", label: "Topic / tag", value: card?.tag ?? "", max: 100 },
        {
          key: "example",
          label: "Example",
          value: card?.example ?? "",
          max: 1000,
          multiline: true,
        },
      ],
      save: async (v) => {
        const input = {
          front: v.front,
          back: v.back,
          tag: v.tag || null,
          example: v.example || null,
        };
        if (card) await practiceApi.updateCard(card.id, input);
        else
          await practiceApi.createCard(id, {
            ...input,
            tag: v.tag || undefined,
            example: v.example || undefined,
          });
        await resource.refresh();
      },
    });
  return (
    <PracticePage
      title={resource.data?.set.name ?? "Your word deck"}
      translateTitle={!resource.data?.set.name}
      action={{
        label: "Add a card",
        onPress: () => edit(),
        disabled: !resource.data,
      }}
    >
      <ResourceState resource={resource} />
      <GardenSubtitle>
        Editing this deck does not change copies already added to spaced review.
        Each copy has its own text and schedule.
      </GardenSubtitle>
      <Card>
        <Text style={s.cardTitle} translate={false}>
          {resource.data?.set.name}
        </Text>
        <Text style={s.caption}>
          {cards.length} words in this collection · {visible.length} matching
          your filters
        </Text>
      </Card>
      <Button
        label="Import words into this deck"
        onPress={() =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "import", destinationSetId: id },
          })
        }
      />
      <Field label="Find a word" value={query} onChange={setQuery} />
      <Choice
        value={tag}
        onChange={setTag}
        options={[
          { id: "all", label: "All topics" },
          ...Array.from(
            new Set(
              cards.map((c) => c.tag).filter((v): v is string => Boolean(v)),
            ),
          ).map((t) => ({ id: t, label: t, translate: false })),
        ]}
      />
      <Button
        label="Study these cards"
        disabled={!visible.length}
        onPress={() => setStudying(true)}
      />
      <View
        style={{
          flexDirection: "row",
          borderBottomWidth: 1,
          borderBottomColor: "#DCE5D7",
          paddingVertical: 12,
        }}
      >
        <Text style={[s.caption, { flex: 1 }]}>WORD</Text>
        <Text style={[s.caption, { flex: 1 }]}>MEANING / TOPIC</Text>
      </View>
      <ActionState action={action} />
      {resource.data && !visible.length && (
        <Empty
          text={
            cards.length ? "No matching cards." : "Add a word to get started."
          }
        />
      )}
      {visible.map((card) => (
        <Card key={card.id}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Text style={[s.cardTitle, { flex: 1 }]} translate={false}>
              {card.front}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={s.body} translate={false}>
                {card.back}
              </Text>
              <Text style={s.caption} translate={false}>
                {card.tag}
              </Text>
            </View>
          </View>
          {!!card.example && (
            <Text style={s.caption} translate={false}>
              {card.example}
            </Text>
          )}
          <View style={s.wrap}>
            <Button label="Edit" onPress={() => edit(card)} />
            <Button
              label="Delete"
              danger
              disabled={action.busy}
              onPress={() =>
                confirmAction(
                  "Delete this card?",
                  card.front,
                  () =>
                    void action.run(async () => {
                      await practiceApi.deleteCard(card.id);
                      await resource.refresh();
                    }, "Card removed."),
                )
              }
            />
            <Button
              label={
                scheduled.includes(card.id)
                  ? "Added to review"
                  : "Add to spaced review"
              }
              disabled={action.busy || scheduled.includes(card.id)}
              onPress={() =>
                void action.run(async () => {
                  await practiceApi.createReview(card.front, card.back);
                  setScheduled((ids) => [...ids, card.id]);
                }, "Added as a personal review item.")
              }
            />
          </View>
        </Card>
      ))}
      <Editor spec={editor} close={() => setEditor(null)} />
      {studying && (
        <Flashcards cards={visible} close={() => setStudying(false)} />
      )}
    </PracticePage>
  );
}
