import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "../../i18n/i18n";
import {
  ActionState,
  Button,
  Choice,
  Field,
  GardenSubtitle,
  PracticePage,
  ResourceState,
  Section,
  confirmAction,
  garden,
  s,
} from "../practice-ui";
import type { Tool, WritingAnnotation } from "../practice.types";
import type { WritingContent } from "./content";
import { ToolAsset } from "./ToolAsset";
import { useWritingWorkspace } from "./useWritingWorkspace";
import { versionAssessment } from "./writing-state";

const modes = [
  { id: "canvas", label: "Writing canvas" },
  { id: "annotated", label: "Annotated draft" },
  { id: "compare", label: "Rewrite comparison" },
  { id: "rubric", label: "Writing rubric" },
];
export function WritingTool({
  tool,
  content,
  initialMode,
}: {
  tool: Tool;
  content: WritingContent;
  initialMode?: string;
}) {
  const workspace = useWritingWorkspace();
  const { buffer, draft, version, persist, action } = workspace;
  const [view, setView] = useState(
      modes.some((row) => row.id === initialMode) ? initialMode! : "canvas",
    ),
    [libraryOpen, setLibraryOpen] = useState(false);
  const savedGuide =
    version?.review?.source === "guided_sample" &&
    version.review.version === version.version
      ? version.review
      : null;
  const guide =
    savedGuide ?? (buffer.text === content.sample.text ? content.sample : null);
  const assessment = versionAssessment(version);
  const rubricComplete = content.rubric.every(
    (key) => buffer.rubric[key] !== undefined,
  );
  const dirty = buffer.text !== buffer.baseText;
  const select = (id: string, selectedVersion?: number) => {
    const run = () =>
      void action.run(async () => {
        await workspace.select(id, selectedVersion);
        setView("canvas");
      }, "Writing version opened.");
    if (dirty)
      confirmAction(
        "Replace the local working buffer?",
        "Your saved account versions stay unchanged. Unsaved edits in this buffer will be replaced.",
        run,
      );
    else run();
  };
  const replace = (sample = false) => {
    if (action.busy) return;
    confirmAction(
      sample ? "Open a separate guided example?" : "Start a new local draft?",
      "This replaces the local working buffer. Existing account drafts stay unchanged.",
      () => {
        workspace.newLocal(
          sample ? content.sample.text : "",
          sample ? "Guided writing example" : "My writing",
        );
        setView("canvas");
      },
    );
  };
  const primary =
    view === "canvas"
      ? { label: "Review this draft", onPress: () => setView("annotated") }
      : view === "annotated"
        ? { label: "Compare revision", onPress: () => setView("compare") }
        : view === "compare"
          ? { label: "View rubric", onPress: () => setView("rubric") }
          : { label: "Return to Explore", onPress: () => router.back() };
  if (!workspace.ready)
    return (
      <PracticePage title="Writing workspace">
        <Text style={workspace.localError ? s.error : s.body}>
          {workspace.localError || "Restoring your private writing buffer…"}
        </Text>
        {workspace.localError && (
          <>
            <Button
              label="Retry restoring local buffer"
              onPress={workspace.retryRestore}
            />
            <Button
              label="Replace unreadable buffer with a new local draft"
              onPress={() => replace()}
            />
          </>
        )}
      </PracticePage>
    );
  return (
    <PracticePage
      title={modes.find((row) => row.id === view)!.label}
      action={{ ...primary, disabled: !workspace.ready || action.busy }}
    >
      <GardenSubtitle>
        {view === "canvas"
          ? "Write freely with a clear prompt."
          : view === "annotated"
            ? "Guidance stays attached to the exact source text."
            : view === "compare"
              ? "Compare this draft with its own revision."
              : "Assess the same saved writing version."}
      </GardenSubtitle>
      <Text style={s.caption}>
        {draft
          ? `${draft.title} · v${buffer.selectedVersion}${dirty ? " · unsaved edits" : ""}`
          : "Local working draft"}
      </Text>
      <Choice
        value={view}
        options={modes}
        disabled={!workspace.ready || action.busy}
        onChange={(value) => {
          setView(value);
          action.reset();
        }}
      />
      <Button
        label="Account drafts / versions"
        onPress={() => setLibraryOpen(!libraryOpen)}
        disabled={action.busy}
      />
      {libraryOpen && (
        <>
          <ResourceState resource={workspace.library} />
          {workspace.library.data?.length === 0 && (
            <Text style={s.caption}>
              No account drafts yet. Your local buffer is saved only when you
              choose Save to account.
            </Text>
          )}
          {workspace.library.data?.map((row) => (
            <Button
              key={row.id}
              translateLabel={false}
              label={`${row.title} · v${row.version}`}
              disabled={action.busy}
              onPress={() => select(row.id)}
            />
          ))}
          {draft?.versions && (
            <Choice
              value={String(buffer.selectedVersion)}
              options={draft.versions.map((row) => ({
                id: String(row.version),
                label: `Version ${row.version}`,
              }))}
              disabled={action.busy}
              onChange={(value) => select(draft.id, Number(value))}
            />
          )}
        </>
      )}
      {view === "canvas" && (
        <>
          <Section>A PLACE TO WRITE</Section>
          <View
            style={{
              backgroundColor: "#F7FAF5",
              borderRadius: 16,
              borderWidth: 1,
              borderColor: garden.line,
              padding: 16,
              minHeight: 343,
            }}
          >
            <Text style={s.label} translate={false}>
              {content.prompt}
            </Text>
            <Field
              label="Writing title"
              value={buffer.title}
              maxLength={120}
              editable={workspace.ready && !action.busy}
              onChange={(title) => persist({ ...buffer, title })}
            />
            <Field
              label="Your writing"
              value={buffer.text}
              maxLength={5000}
              multiline
              editable={workspace.ready && !action.busy}
              onChange={(text) => {
                persist({ ...buffer, text, revision: "", rubric: {} });
                action.reset();
              }}
            />
          </View>
          <View style={s.wrap}>
            <Text
              style={[
                s.caption,
                { backgroundColor: garden.mint, padding: 10, borderRadius: 16 },
              ]}
            >
              {buffer.text.trim() ? buffer.text.trim().split(/\s+/).length : 0}{" "}
              words
            </Text>
            <Text
              style={[
                s.caption,
                { backgroundColor: garden.blue, padding: 10, borderRadius: 16 },
              ]}
            >
              {workspace.localError
                ? "Local save needs attention"
                : workspace.ready
                  ? "Working buffer saved on this device"
                  : "Restoring…"}
            </Text>
          </View>
          <Button
            label={
              draft ? "Save as a new account version" : "Save to my account"
            }
            disabled={!workspace.ready || action.busy || !buffer.title.trim()}
            onPress={() => void workspace.save()}
          />
          {draft && buffer.editBaseVersion !== draft.version && (
            <Button
              label="Save my writing as a new copy"
              disabled={action.busy || !buffer.title.trim()}
              onPress={() => void workspace.save(true)}
            />
          )}
          <Button
            label="New local draft"
            disabled={action.busy}
            onPress={() => replace()}
          />
          <Button
            label="Open guided example"
            disabled={action.busy}
            onPress={() => replace(true)}
          />
          {draft && (
            <Button
              danger
              label="Delete account draft and all versions"
              disabled={action.busy}
              onPress={() =>
                confirmAction(
                  "Delete this account draft?",
                  "Every saved version and its assessment will be removed. This cannot be undone.",
                  () => void workspace.remove(),
                )
              }
            />
          )}
        </>
      )}
      {view === "annotated" && (
        <>
          <Section>EDIT WITH GUIDANCE</Section>
          <View
            style={{
              minHeight: 240,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: garden.line,
              padding: 16,
            }}
          >
            <AnnotatedText
              text={buffer.text}
              annotations={guide?.annotations ?? []}
            />
          </View>
          {guide ? (
            <>
              <Text style={s.caption}>
                {savedGuide
                  ? `Saved guided review · this draft v${version!.version}`
                  : `Curated reference preview v${tool.contentVersion} · exact sample text only`}
              </Text>
              {guide.annotations.map((annotation, index) => (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  onPress={() => setView("compare")}
                  style={{
                    padding: 16,
                    borderRadius: 18,
                    backgroundColor: index % 2 ? garden.mint : "#FFF0EF",
                    marginVertical: 8,
                  }}
                >
                  <Text style={s.cardTitle} translate={false}>
                    {buffer.text.slice(annotation.start, annotation.end)} →{" "}
                    {annotation.replacement}
                  </Text>
                  <Text style={s.body} translate={false}>
                    {annotation.explanation}
                  </Text>
                </Pressable>
              ))}
              {version && !version.review && (
                <Button
                  label="Save guided review for this version"
                  disabled={action.busy}
                  onPress={() => void workspace.review("guided_sample")}
                />
              )}
            </>
          ) : (
            <>
              <Text style={s.body}>
                Automatic annotations are unavailable for this personal text. No
                sample corrections have been applied to it. Write your own
                revision and use the self-assessment rubric.
              </Text>
              <Button
                label="Open a separate guided example"
                onPress={() => replace(true)}
              />
            </>
          )}
        </>
      )}
      {view === "compare" && (
        <>
          <Section>SEE THE REVISION</Section>
          <View
            style={{
              backgroundColor: "#FFF0EF",
              borderRadius: 18,
              padding: 16,
              minHeight: 125,
            }}
          >
            <Text style={s.label}>BEFORE · CURRENT SOURCE TEXT</Text>
            <Text style={s.body} translate={false}>
              {buffer.text || "Your draft is empty."}
            </Text>
          </View>
          <Text
            style={[
              s.cardTitle,
              { textAlign: "center", fontSize: 30, marginVertical: 16 },
            ]}
          >
            ↓
          </Text>
          <View
            style={{
              backgroundColor: garden.mint,
              borderRadius: 18,
              padding: 16,
              minHeight: 125,
            }}
          >
            <Text style={s.label}>
              {guide
                ? "AFTER · GUIDED REVISION"
                : "AFTER · YOUR PROPOSED REVISION"}
            </Text>
            {guide ? (
              <Text style={s.body} translate={false}>
                {guide.revision}
              </Text>
            ) : (
              <Field
                label="Your proposed revision"
                editable={!action.busy}
                value={buffer.revision}
                maxLength={5000}
                multiline
                onChange={(revision) => persist({ ...buffer, revision })}
              />
            )}
          </View>
          <Text style={s.caption}>
            {guide
              ? `${guide.annotations.length} curated changes for this exact source text`
              : "This revision is written by you; it has no automatic correction score."}
          </Text>
          <Text style={s.caption}>
            The rubric reviews the current source version. Apply and save a
            revision first to assess the revised text.
          </Text>
          <Button
            label="Use this revision in my working draft"
            disabled={
              action.busy || !(guide?.revision ?? buffer.revision).trim()
            }
            onPress={() =>
              confirmAction(
                "Use this revision?",
                "Your saved source version stays unchanged. Save again to create a new account version.",
                () => {
                  persist({
                    ...buffer,
                    text: guide?.revision ?? buffer.revision,
                    revision: "",
                    rubric: {},
                  });
                  setView("canvas");
                  action.reset();
                },
              )
            }
          />
        </>
      )}
      {view === "rubric" && (
        <>
          <Section>WRITING FEEDBACK RUBRIC · SELF-ASSESSED</Section>
          <Text style={s.caption}>
            {version
              ? `Bound to ${draft!.title} · v${version.version}`
              : "Save this exact text as an account version before saving its rubric."}
          </Text>
          {content.rubric.map((key) => {
            const score = assessment?.rubric[key] ?? buffer.rubric[key];
            return (
              <View key={key} style={{ marginVertical: 18 }}>
                <Text style={s.cardTitle}>{key}</Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  {[1, 2, 3, 4].map((value) => (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityLabel={`Rate ${key} ${value} of 4`}
                      disabled={Boolean(assessment) || action.busy}
                      onPress={() =>
                        persist({
                          ...buffer,
                          rubric: { ...buffer.rubric, [key]: value },
                        })
                      }
                      style={{
                        minWidth: 44,
                        minHeight: 44,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ToolAsset
                        kind={
                          score !== undefined && score >= value
                            ? "full"
                            : "empty"
                        }
                      />
                    </Pressable>
                  ))}
                  <Text style={s.caption}>
                    {score === undefined ? "Unrated" : `${score}/4`}
                  </Text>
                  <Button
                    label="0"
                    disabled={Boolean(assessment) || action.busy}
                    onPress={() =>
                      persist({
                        ...buffer,
                        rubric: { ...buffer.rubric, [key]: 0 },
                      })
                    }
                  />
                </View>
              </View>
            );
          })}
          <Text
            style={[
              s.cardTitle,
              { backgroundColor: garden.mint, borderRadius: 16, padding: 16 },
            ]}
          >
            {assessment
              ? assessment.score
              : rubricComplete
                ? Object.values(buffer.rubric).reduce(
                    (sum, value) => sum + value,
                    0,
                  )
                : "Unrated"}{" "}
            {assessment || rubricComplete ? "/ 16 · " : " · "}
            {assessment ? "Saved self-assessment" : "Your selected ratings"}
          </Text>
          <Button
            label="Save rubric for this version"
            disabled={
              !version ||
              Boolean(assessment) ||
              action.busy ||
              content.rubric.some((key) => buffer.rubric[key] === undefined)
            }
            onPress={() => void workspace.review("self_assessment")}
          />
          {assessment && (
            <Text style={s.caption}>
              This saved assessment is immutable. Save a new writing version to
              assess again.
            </Text>
          )}
        </>
      )}
      {workspace.localError && (
        <>
          <Text style={s.error}>{workspace.localError}</Text>
          {buffer.draftId && !draft && (
            <Button
              label="Keep this text as a new local draft"
              disabled={action.busy}
              onPress={() => workspace.newLocal(buffer.text, buffer.title)}
            />
          )}
          {buffer.draftId && (
            <Button
              label="Reload account draft and version"
              disabled={action.busy}
              onPress={() =>
                select(buffer.draftId!, buffer.selectedVersion ?? undefined)
              }
            />
          )}
          <Button
            label="Replace buffer with a new local draft"
            disabled={action.busy}
            onPress={() => replace()}
          />
        </>
      )}
      {action.error && draft && (
        <Button
          label="Reload saved account version"
          onPress={() => select(draft.id)}
        />
      )}
      <ActionState action={action} />
      <Text style={s.caption}>
        Typing saves a private device buffer. Save to account sends that
        version; reviews never silently move to another draft or changed text.
      </Text>
    </PracticePage>
  );
}

function AnnotatedText({
  text,
  annotations,
}: {
  text: string;
  annotations: WritingAnnotation[];
}) {
  const chunks = [];
  let cursor = 0;
  for (const [index, annotation] of [...annotations]
    .sort((a, b) => a.start - b.start)
    .entries()) {
    chunks.push(
      <Text key={`plain-${index}`} translate={false}>
        {text.slice(cursor, annotation.start)}
      </Text>,
    );
    chunks.push(
      <Text
        key={`mark-${index}`}
        translate={false}
        style={{
          textDecorationLine: "underline",
          textDecorationColor: garden.error,
        }}
      >
        {text.slice(annotation.start, annotation.end)}
      </Text>,
    );
    cursor = annotation.end;
  }
  chunks.push(
    <Text key="tail" translate={false}>
      {text.slice(cursor)}
    </Text>,
  );
  return (
    <Text style={s.body} translate={false}>
      {chunks}
    </Text>
  );
}
