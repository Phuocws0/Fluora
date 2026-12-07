import { useLiveResource } from "./useLiveResource";
import { useCallback, useState } from "react";
import { router } from "expo-router";
import { useWindowDimensions, View } from "react-native";
import { community } from "./community.service";
import {
  ActionState,
  Button,
  Copy,
  Editor,
  Empty,
  Heading,
  Page,
  ResourceState,
  ui,
  useAction,
  type EditorSpec,
} from "../shared/feature-ui";
import { LocalizedTextInput as TextInput } from "../i18n/i18n";
export default function GroupsScreen() {
  const { width, fontScale } = useWindowDimensions();
  const columns = width / Math.max(1, fontScale) >= 350;
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [mine, setMine] = useState(false);
  const [editor, setEditor] = useState<EditorSpec | null>(null);
  const r = useLiveResource(
    useCallback(() => community.groups(search, mine), [search, mine]),
  );
  const a = useAction();
  return (
    <Page activeTab="League" title="Study groups" back>
      <Copy>Share a goal. Make progress together.</Copy>
      <TextInput
        accessibilityLabel="Search by group name"
        placeholder="Search by group name"
        style={ui.input}
        value={query}
        onChangeText={setQuery}
        maxLength={60}
      />
      <View style={ui.row}>
        <Button label="Search" onPress={() => setSearch(query.trim())} />
        <Button
          label={mine ? "✓ My groups" : "All groups"}
          onPress={() => setMine(!mine)}
        />
        <Button
          label="Refresh"
          disabled={r.loading}
          onPress={() => void r.refresh()}
        />
        <Button
          label="Create group"
          onPress={() =>
            setEditor({
              title: "Create a study group",
              fields: [
                { key: "name", label: "Name", required: true, min: 3, max: 60 },
                { key: "goal", label: "Shared goal", max: 200, required: true },
                {
                  key: "topic",
                  label: "Topic (e.g. english)",
                  required: true,
                  max: 50,
                },
                {
                  key: "visibility",
                  label: "Visibility",
                  choices: ["public", "private"],
                },
              ],
              save: async (v) => {
                const result = await community.createGroup(v);
                setEditor(null);
                router.push({
                  pathname: "/community/groups/[groupId]",
                  params: { groupId: result.group.id },
                });
              },
            })
          }
        />
      </View>
      <ResourceState resource={r} />
      <ActionState action={a} />
      {r.data && (
        <>
          {!r.data.groups.length && (
            <Empty text="No matching groups. Create one to get started." />
          )}
          <View style={{ flexDirection: columns ? "row" : "column", flexWrap: "wrap", gap: 10 }}>
          {r.data.groups.map((g, i) => (
            <View key={g.id} style={{ width: columns ? "48%" : "100%", borderRadius: 16, padding: 14, backgroundColor: i % 2 ? "#eaf4ff" : "#eaf8de" }}>
              <Heading translate={false}>{g.name}</Heading>
              <Copy translate={false}>{g.goal}</Copy>
              <Copy>
                {g.memberCount} members · {g.visibility} ·{" "}
                {g.myRole ?? "not joined"}
              </Copy>
              <View style={ui.row}>
                <Button
                  label="Open group"
                  onPress={() =>
                    router.push({
                      pathname: "/community/groups/[groupId]",
                      params: { groupId: g.id },
                    })
                  }
                />
                {!g.myRole && g.visibility === "public" && (
                  <Button
                    label="Join"
                    disabled={a.busy}
                    onPress={() =>
                      void a.run(async () => {
                        await community.joinGroup(g.id);
                        await r.refresh();
                      }, "Joined group.")
                    }
                  />
                )}
              </View>
            </View>
          ))}
          </View>
        </>
      )}
      <Editor spec={editor} close={() => setEditor(null)} />
    </Page>
  );
}
