import { useLiveResource } from "./useLiveResource";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { community } from "./community.service";
import type { BoardNote, Task } from "./community.types";
import {
  ActionState,
  Button,
  Card,
  Copy,
  Editor,
  Empty,
  Heading,
  Page,
  ResourceState,
  confirmAction,
  ui,
  useAction,
  type EditorSpec,
} from "../shared/feature-ui";
import { LocalizedText as Text, LocalizedPressable as Pressable } from "../i18n/i18n";
const laneLabels = { todo: "To do", doing: "In progress", done: "Done" };
const colors = {
  yellow: "#fff4bb",
  green: "#eaf8de",
  blue: "#e0f0ff",
  pink: "#ffe4ef",
};
export default function BoardScreen({ groupId }: { groupId: string }) {
  const r = useLiveResource(
    useCallback(
      async () => ({
        ...(await community.tasks(groupId)),
        ...(await community.notes(groupId)),
      }),
      [groupId],
    ),
  );
  const a = useAction();
  const { width, fontScale } = useWindowDimensions();
  const laneWidth = width >= 375 && fontScale <= 1 ? Math.floor((width - 72) / 3) : 250;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = r.data?.tasks.find(task => task.id === selectedId);
  const [showNotes, setShowNotes] = useState(false);
  const [editor, setEditor] = useState<EditorSpec | null>(null);
  useEffect(() => { if (r.error && !r.data) setEditor(null); }, [r.error, r.data]);
  const [noteHeights, setNoteHeights] = useState<Record<string, number>>({});
  const [moving, setMoving] = useState<BoardNote | null>(null);
  useEffect(() => {
    if (!moving || !r.data) {
      if (!r.data) setMoving(null);
      return;
    }
    const current = r.data.notes.find(note => note.id === moving.id);
    if (!current?.canEdit) setMoving(null);
  }, [r.data, moving]);
  const moveNote = (note: BoardNote, x: number, y: number) => void a.run(async () => {
    try {
      await community.updateNote(groupId, note.id, { x, y, expectedVersion: note.version });
    } finally {
      setMoving(null);
      await r.refresh();
    }
  }, "Note moved.");
  const taskEditor = (task?: Task) =>
    setEditor({
      title: task ? "Rename task" : "Add task",
      fields: [
        {
          key: "title",
          label: "Task",
          value: task?.title,
          max: 120,
          required: true,
        },
      ],
      save: async (v) => {
        if (task) await community.updateTask(groupId, task.id, { ...v, expectedVersion: task.version });
        else await community.createTask(groupId, v);
        await r.refresh();
      },
    });
  const noteEditor = (note?: BoardNote) =>
    setEditor({
      title: note ? "Edit / move note" : "Add note",
      fields: [
        {
          key: "text",
          label: "Note",
          value: note?.text,
          max: 280,
          required: true,
          multiline: true,
        },
        {
          key: "x",
          label: "X position (0–4000)",
          value: String(note?.x ?? 20),
          numeric: true,
        },
        {
          key: "y",
          label: "Y position (0–4000)",
          value: String(note?.y ?? 20),
          numeric: true,
        },
        {
          key: "color",
          label: "Color",
          value: note?.color,
          choices: Object.keys(colors),
        },
      ],
      save: async (v) => {
        const x = Number(v.x),
          y = Number(v.y);
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x > 4000 || y < 0 || y > 4000)
          throw new Error("Positions must be between 0 and 4000.");
        const body = { text: v.text, color: v.color, x, y, ...(note ? { expectedVersion: note.version } : {}) };
        if (note) await community.updateNote(groupId, note.id, body);
        else await community.createNote(groupId, body);
        await r.refresh();
      },
    });
  return (
    <Page title={showNotes ? "Shared whiteboard" : "Group plan"} activeTab="League" back>
      <ResourceState resource={r} />
      <ActionState action={a} />
      <View style={ui.row}>
        <Button
          label="Refresh"
          disabled={a.busy || r.loading}
          onPress={() => void r.refresh()}
        />
        {r.data && <>
          <Button label={showNotes ? "Group plan" : "Open shared board"} onPress={() => { setMoving(null); setShowNotes(!showNotes); }} />
          {showNotes ? <Button label="Add note" onPress={() => noteEditor()} /> : <Button label="Add task" onPress={() => taskEditor()} />}
        </>}
      </View>
      {r.data && (
        <>
          {!showNotes ? <><ScrollView horizontal nestedScrollEnabled contentContainerStyle={{ gap: 12, alignItems: "flex-start" }}>
          {(["todo", "doing", "done"] as const).map((lane) => (
            <View key={lane} style={{ width: laneWidth, padding: 8, backgroundColor: lane === "done" ? "#eaf8de" : lane === "doing" ? "#eaf4ff" : "#f5f8f4", borderRadius: 16 }}>
              <Heading>{laneLabels[lane]}</Heading>
              {!r.data?.tasks.some((t) => t.lane === lane) && (
                <Empty text="No tasks in this lane." />
              )}
              {r.data?.tasks
                .filter((t) => t.lane === lane)
                .map((t) => (
                  <Button key={t.id} label={t.title} translateLabel={false}
                    onPress={() => setSelectedId(selectedId === t.id ? null : t.id)} />
                ))}
            </View>
          ))}
          </ScrollView>
          {selected && <Card>
            <Heading translate={false}>{selected.title}</Heading>
                    <Text style={ui.small}>
                      By {selected.createdBy.displayName ?? "Learner"}
                    </Text>
                    <View style={ui.row}>
                      {(["todo", "doing", "done"] as const)
                        .filter((l) => l !== selected.lane)
                        .map((target) => (
                          <Button
                            key={target}
                            label={laneLabels[target]}
                            disabled={a.busy}
                            onPress={() =>
                              void a.run(async () => {
                                await community.updateTask(groupId, selected.id, {
                                  lane: target, expectedVersion: selected.version,
                                });
                                await r.refresh();
                              }, "Task moved.")
                            }
                          />
                        ))}
                      <Button
                        label="Move to top"
                        disabled={a.busy}
                        onPress={() =>
                          void a.run(async () => {
                            await community.updateTask(groupId, selected.id, {
                              order: 0, expectedVersion: selected.version,
                            });
                            await r.refresh();
                          }, "Task order updated.")
                        }
                      />
                      {selected.canEdit && (
                        <Button label="Rename" onPress={() => taskEditor(selected)} />
                      )}
                      {selected.canDelete && (
                        <Button
                          label="Delete"
                          danger
                          disabled={a.busy}
                          onPress={() =>
                            confirmAction(
                              "Delete task?",
                              selected.title,
                              () =>
                                void a.run(async () => {
                                  try {
                                    await community.deleteTask(groupId, selected.id, selected.version);
                                  } finally {
                                    await r.refresh();
                                  }
                                }),
                            )
                          }
                        />
                      )}
                    </View>
          </Card>}
          </> : <>
          <Copy>
            Scroll the board. Use Edit / move to change your note's text,
            position or color.
          </Copy>
          {moving && <Card><Copy translate={false}>{moving.text}</Copy>
            <Copy>Tap an empty spot on the board to place the note.</Copy>
            <Button label="Cancel move" disabled={a.busy} onPress={() => setMoving(null)} />
          </Card>}
          {!r.data.notes.length && <Empty text="No notes yet." />}
          <ScrollView horizontal nestedScrollEnabled>
            <View
              style={{
                width: Math.max(moving ? 4240 : 340, ...r.data.notes.map((n) => n.x + 240)),
                height: Math.max(moving ? 4200 : 200, ...r.data.notes.map((n) => n.y + (noteHeights[n.id] ?? 200) + 12)),
                backgroundColor: "#f5f8f4",
                borderRadius: 12,
              }}
            >
              {moving && <Pressable accessible={false} disabled={a.busy}
                style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
                onPress={({ nativeEvent }) => moveNote(moving, Math.min(4000, Math.max(0, Math.round(nativeEvent.locationX))), Math.min(4000, Math.max(0, Math.round(nativeEvent.locationY))))} />}
              {r.data.notes.map((n) => (
                <View
                  key={n.id}
                  onLayout={({ nativeEvent }) => {
                    const height = Math.ceil(nativeEvent.layout.height);
                    setNoteHeights(previous => previous[n.id] === height ? previous : { ...previous, [n.id]: height });
                  }}
                  style={{
                    position: "absolute",
                    left: n.x,
                    top: n.y,
                    width: 220,
                    padding: 12,
                    backgroundColor: colors[n.color],
                    borderRadius: 12,
                  }}
                >
                  <Copy translate={false}>{n.text}</Copy>
                  {n.canEdit && !moving && <Button label="Move note" disabled={a.busy} onPress={() => setMoving(n)} />}
                  <Text style={ui.small}>
                    {n.author.displayName ?? "Learner"}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
          {r.data.notes.map((n) => (
            <Card key={n.id}>
              <Copy translate={false}>{n.text}</Copy>
              <Copy>
                {n.color} · ({n.x}, {n.y})
              </Copy>
              <View style={ui.row}>
                {n.canEdit && (
                  <Button label="Edit / move" onPress={() => noteEditor(n)} />
                )}
                {n.canDelete && (
                  <Button
                    label="Delete note"
                    danger
                    disabled={a.busy}
                    onPress={() =>
                      confirmAction(
                        "Delete note?",
                        n.text,
                        () =>
                          void a.run(async () => {
                            try {
                              await community.deleteNote(groupId, n.id, n.version);
                            } finally {
                              await r.refresh();
                            }
                          }),
                      )
                    }
                  />
                )}
              </View>
            </Card>
          ))}
          </>}
        </>
      )}
      <Editor spec={editor} close={() => setEditor(null)} />
    </Page>
  );
}
