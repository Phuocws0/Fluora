import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../auth/AuthContext";
import { useSpeechPrompt } from "../learning/audio/useSpeechPrompt";
import { ApiError } from "../../services/api";
import { practiceApi } from "./practice.service";
import type { DictionaryEntry } from "./practice.types";
import {
  ActionState,
  Button,
  Card,
  Field,
  GardenSubtitle,
  PracticePage,
  garden,
  s,
  useAction,
} from "./practice-ui";
import { LocalizedText as Text } from "../i18n/i18n";

export function DictionaryPanel({
  initialWord = "",
}: {
  initialWord?: string;
}) {
  const { isAuthenticated, user, token } = useAuth();
  if (!isAuthenticated || !user || !token)
    return (
      <>
        <GardenSubtitle>
          Sign in to use your dictionary and save words.
        </GardenSubtitle>
        <Button label="Sign in" onPress={() => router.push("/(auth)/login")} />
      </>
    );
  return (
    <DictionaryLookup
      key={user.id + ":" + initialWord}
      initialWord={initialWord}
      token={token}
    />
  );
}
function DictionaryLookup({
  initialWord,
  token,
}: {
  initialWord: string;
  token: string;
}) {
  const [query, setQuery] = useState(initialWord),
    [entry, setEntry] = useState<DictionaryEntry | null>(null),
    [bookmarkId, setBookmarkId] = useState<string | null>(null),
    [marksReady, setMarksReady] = useState(false),
    [unsupported, setUnsupported] = useState("");
  const action = useAction(),
    speech = useSpeechPrompt();
  const lookup = (word = query) =>
    void action.run(async () => {
      speech.stop();
      setEntry(null);
      setBookmarkId(null);
      setMarksReady(false);
      setUnsupported("");
      if (!word.trim()) throw new Error("Enter a word.");
      let result: DictionaryEntry;
      try {
        result = await practiceApi.dictionary(word, token);
      } catch (cause) {
        if (cause instanceof ApiError && cause.status === 404) {
          setUnsupported(word.trim());
          return;
        }
        throw cause;
      }
      setEntry(result);
      const marks = await practiceApi.bookmarks(token);
      setBookmarkId(
        marks.find(
          (mark) => mark.targetType === "word" && mark.targetId === result.word,
        )?.id ?? null,
      );
      setMarksReady(true);
    }, "");
  useEffect(() => {
    if (initialWord.trim()) lookup(initialWord);
  }, [initialWord]);
  return (
    <>
      {entry?.word === "lively" && (
        <View
          style={{
            backgroundColor: "#F7FAF5",
            padding: 18,
            borderRadius: 14,
            minHeight: 200,
            borderWidth: 1,
            borderColor: garden.line,
            marginVertical: 16,
          }}
        >
          <Text style={s.body} translate={false}>
            The neighborhood café is always lively in the morning. Friends meet
            there before work.
          </Text>
          <Text
            style={[
              s.label,
              {
                backgroundColor: "#FFB84D",
                alignSelf: "flex-start",
                padding: 10,
                borderRadius: 6,
                marginTop: 16,
              },
            ]}
            translate={false}
          >
            lively
          </Text>
        </View>
      )}
      <Field
        label="Dictionary word"
        value={query}
        editable={!action.busy}
        onChange={(value) => {
          setQuery(value);
          setEntry(null);
          setBookmarkId(null);
          setMarksReady(false);
          setUnsupported("");
          action.reset();
          speech.stop();
        }}
        maxLength={100}
      />
      <Button
        label="Look up word"
        disabled={action.busy || !query.trim()}
        onPress={() => lookup()}
      />
      <Text style={s.caption}>
        Curated reference catalog. Words outside this catalog have no generated
        definition.
      </Text>
      <ActionState action={action} />
      {unsupported && (
        <Card>
          <Text style={s.cardTitle}>No entry in this reference catalog</Text>
          <Text style={s.body} translate={false}>
            {unsupported}
          </Text>
          <Text style={s.body}>
            Try another word, or create a personal vocabulary card with your own
            meaning.
          </Text>
          <Button
            label="Open my vocabulary"
            onPress={() =>
              router.push({
                pathname: "/practice/[section]",
                params: { section: "vocabulary" },
              })
            }
          />
        </Card>
      )}
      {entry && (
        <Card>
          <Text style={[s.cardTitle, { fontSize: 20 }]} translate={false}>
            {entry.word}
            {entry.phonetic ? "  " + entry.phonetic : ""}
          </Text>
          <Text style={s.body} translate={false}>
            {entry.definition}
          </Text>
          <Text style={s.caption} translate={false}>
            {entry.example}
          </Text>
          <Button label="Listen" onPress={() => speech.speak(entry.word)} />
          <Button
            label={bookmarkId ? "Remove saved word" : "Save word"}
            disabled={action.busy || !marksReady}
            onPress={() =>
              void action.run(
                async () => {
                  if (bookmarkId) {
                    await practiceApi.removeBookmark(bookmarkId, token);
                    setBookmarkId(null);
                  } else {
                    const result = await practiceApi.bookmark(
                      "word",
                      entry.word,
                      token,
                    );
                    setBookmarkId(result.bookmark.id);
                  }
                },
                bookmarkId ? "Saved word removed." : "Word saved to bookmarks.",
              )
            }
          />
          {!marksReady && !action.busy && (
            <Button label="Retry saved-word status" onPress={() => lookup()} />
          )}
        </Card>
      )}
      <Button
        label="Stop voice"
        disabled={!speech.isSpeaking}
        onPress={speech.stop}
      />
      {speech.error && <Text style={s.error}>{speech.error}</Text>}
    </>
  );
}
export function DictionaryScreen() {
  return (
    <PracticePage
      title="Inline dictionary"
      action={{
        label: "See reading path",
        onPress: () =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "stories" },
          }),
      }}
    >
      <GardenSubtitle>Open meaning without leaving the text.</GardenSubtitle>
      <DictionaryPanel initialWord="lively" />
    </PracticePage>
  );
}
