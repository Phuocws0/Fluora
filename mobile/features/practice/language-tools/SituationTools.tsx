import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useSpeechPrompt } from "../../learning/audio/useSpeechPrompt";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "../../i18n/i18n";
import {
  Button,
  Choice,
  GardenSubtitle,
  PracticePage,
  ResourceState,
  Section,
  garden,
  s,
  useResource,
} from "../practice-ui";
import { practiceApi } from "../practice.service";
import type { Tool } from "../practice.types";
import type { CafeContent, CityContent, TransitContent } from "./content";
import { useToolSession } from "./useToolSession";
import { SessionActions } from "./SessionActions";
import { ToolAsset } from "./ToolAsset";

const openTool = (toolId: string) =>
  router.push({ pathname: "/practice/tools/[toolId]", params: { toolId } });
export function CityTool({
  tool,
  content,
}: {
  tool: Tool;
  content: CityContent;
}) {
  const state = useToolSession(tool, "directions"),
    speech = useSpeechPrompt();
  const [destination, setDestination] = useState(content.places[0]);
  const points = [
    { x: "8%" as const, y: 72 },
    { x: "62%" as const, y: 141 },
    { x: "32%" as const, y: 246 },
  ];
  return (
    <PracticePage
      title="City mission map"
      action={{ label: "Order at a café", onPress: () => openTool("cafe") }}
    >
      <GardenSubtitle>Use language to find your way.</GardenSubtitle>
      <Section>FIND YOUR WAY IN THE CITY</Section>
      <View
        style={{
          height: 348,
          borderRadius: 18,
          backgroundColor: "#F7FAF5",
          marginVertical: 16,
          overflow: "hidden",
        }}
      >
        {[50, 125, 205, 285].map((top) => (
          <View
            key={top}
            style={{
              position: "absolute",
              top,
              height: 9,
              left: 0,
              right: 0,
              backgroundColor: "white",
            }}
          />
        ))}
        {["20%", "50%", "79%"].map((left) => (
          <View
            key={left}
            style={{
              position: "absolute",
              left: left as `${number}%`,
              width: 9,
              top: 0,
              bottom: 0,
              backgroundColor: "white",
            }}
          />
        ))}
        {content.places.map((place, index) => (
          <Pressable
            key={place}
            accessibilityRole="button"
            accessibilityState={{ selected: destination === place }}
            disabled={state.action.busy}
            onPress={() => {
              setDestination(place);
              state.invalidate();
            }}
            style={{
              position: "absolute",
              left: points[index]?.x ?? "8%",
              top: points[index]?.y ?? 72,
              alignItems: "center",
              minWidth: 70,
              minHeight: 60,
              borderRadius: 14,
              borderWidth: destination === place ? 2 : 0,
              borderColor: garden.forest,
            }}
          >
            <ToolAsset kind={place === "Station" ? "pinGreen" : "pinBlue"} />
            <Text style={s.caption} translate={false}>
              {place}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.label}>Destination: {destination}</Text>
      <Text style={s.caption}>
        Curated language diagram. Travel time, location and live routing are not
        measured.
      </Text>
      <Button
        label="Check and save directions practice"
        disabled={state.action.busy}
        onPress={() => state.save({ destination })}
      />
      {state.session && (
        <Button
          label="Listen to these guided directions"
          onPress={() =>
            speech.speak(
              `Where is the ${destination}? ${state.session!.result.instructions ?? content.instructions}`,
            )
          }
        />
      )}
      <Button
        label="Stop voice"
        disabled={!speech.isSpeaking}
        onPress={speech.stop}
      />
      {speech.error && <Text style={s.error}>{speech.error}</Text>}
      <SessionActions
        state={state}
        reset={() => {
          setDestination(content.places[0]);
          speech.stop();
        }}
        restore={(input) => {
          if (
            typeof input.destination === "string" &&
            content.places.includes(input.destination)
          )
            setDestination(input.destination);
        }}
      />
    </PracticePage>
  );
}
export function CafeTool({
  tool,
  content,
}: {
  tool: Tool;
  content: CafeContent;
}) {
  const state = useToolSession(tool, "order"),
    speech = useSpeechPrompt(),
    stories = useResource(practiceApi.stories);
  const [order, setOrder] = useState<string[]>([]);
  const dialogue = stories.data?.find(
    (story) => story.slug === "a-conversation-at-the-cafe",
  );
  return (
    <PracticePage
      title="Café menu"
      action={{
        label: "See the dialogue",
        onPress: () => {
          if (dialogue)
            router.push({
              pathname: "/stories/[storyId]",
              params: { storyId: dialogue.id },
            });
        },
        disabled: !dialogue,
      }}
    >
      <GardenSubtitle>Choose a practice order and say it aloud.</GardenSubtitle>
      <Section>ORDER IN A REAL SITUATION</Section>
      <View
        style={{
          borderRadius: 14,
          borderWidth: 1,
          borderColor: garden.line,
          backgroundColor: "#F7FAF5",
          padding: 24,
          minHeight: 351,
          marginVertical: 12,
        }}
      >
        <Text style={[s.cardTitle, { fontSize: 22, textAlign: "center" }]}>
          THE GARDEN CAFÉ
        </Text>
        <View
          style={{
            height: 2,
            backgroundColor: garden.forest,
            marginVertical: 24,
          }}
        />
        {content.menu.map((item) => (
          <Pressable
            key={item.name}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: order.includes(item.name) }}
            disabled={state.action.busy}
            onPress={() => {
              setOrder((current) =>
                current.includes(item.name)
                  ? current.filter((name) => name !== item.name)
                  : [...current, item.name],
              );
              state.invalidate();
            }}
            style={{
              flexDirection: "row",
              gap: 8,
              minHeight: 54,
              alignItems: "center",
              backgroundColor: order.includes(item.name)
                ? garden.mint
                : undefined,
              borderRadius: 12,
              paddingHorizontal: 4,
            }}
          >
            <Text style={[s.cardTitle, { flex: 1 }]} translate={false}>
              {order.includes(item.name) ? "✓ " : ""}
              {item.name}
            </Text>
            <Text style={s.label} translate={false}>
              {item.price} {content.currency}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text
        style={[
          s.label,
          { borderRadius: 16, padding: 12, backgroundColor: garden.mint },
        ]}
      >
        My order · <Text translate={false}>{order.length ? order.join(" + ") : ""}</Text>{!order.length ? "Choose an item" : ""}
      </Text>
      <Button
        label="Check and save my practice order"
        disabled={!order.length || state.action.busy}
        onPress={() => state.save({ items: order })}
      />
      <Button
        label="Say my order"
        disabled={!order.length}
        onPress={() =>
          speech.speak(
            `Could I have ${order.join(" and ").toLowerCase()}, please?`,
          )
        }
      />
      <Button
        label="Stop voice"
        disabled={!speech.isSpeaking}
        onPress={speech.stop}
      />
      {speech.error && <Text style={s.error}>{speech.error}</Text>}
      <Text style={s.caption}>
        Language practice only. No purchase, payment or live restaurant order is
        made.
      </Text>
      <ResourceState resource={stories} />
      {stories.data && !dialogue && (
        <Text style={s.caption}>
          The curated café dialogue is not currently published.
        </Text>
      )}
      <SessionActions
        state={state}
        reset={() => {
          setOrder([]);
          speech.stop();
        }}
        restore={(input) => {
          if (Array.isArray(input.items))
            setOrder(
              input.items.filter(
                (value): value is string =>
                  typeof value === "string" &&
                  content.menu.some((item) => item.name === value),
              ),
            );
        }}
      />
      <Button
        label="Open transit planner"
        onPress={() => openTool("transit")}
      />
    </PracticePage>
  );
}
export function TransitTool({
  tool,
  content,
}: {
  tool: Tool;
  content: TransitContent;
}) {
  const state = useToolSession(tool, "journey"),
    speech = useSpeechPrompt();
  const [start, setStart] = useState(content.stops[0].name),
    [end, setEnd] = useState(content.stops.at(-1)!.name);
  const valid =
    content.stops.findIndex((row) => row.name === start) <
    content.stops.findIndex((row) => row.name === end);
  return (
    <PracticePage
      title="Transit planner"
      action={{
        label: "View passport",
        onPress: () => router.push("/missions/passport"),
      }}
    >
      <GardenSubtitle>Read stations, times and directions.</GardenSubtitle>
      <Section>PLAN A SIMPLE JOURNEY</Section>
      <View style={{ marginVertical: 16 }}>
        {content.stops.map((stop, index) => (
          <View
            key={stop.name}
            style={{
              flexDirection: "row",
              gap: 16,
              minHeight: 97,
              alignItems: "flex-start",
              paddingLeft: 28,
            }}
          >
            <View
              style={{
                position: "absolute",
                left: 40,
                width: 6,
                top: 0,
                bottom: index === content.stops.length - 1 ? 67 : 0,
                backgroundColor: garden.green,
              }}
            />
            <View style={{ zIndex: 1 }}>
              <ToolAsset
                kind={
                  index === 0
                    ? "stopFirst"
                    : index === content.stops.length - 1
                      ? "stopLast"
                      : "stopMiddle"
                }
              />
            </View>
            <Text style={[s.cardTitle, { flex: 1 }]} translate={false}>
              {stop.name}
            </Text>
            <Text style={s.caption} translate={false}>
              {stop.time}
            </Text>
          </View>
        ))}
      </View>
      <Text style={s.label}>From</Text>
      <Choice
        value={start}
        options={content.stops.map((row) => ({
          id: row.name,
          label: row.name,
          translate: false,
        }))}
        disabled={state.action.busy}
        onChange={(value) => {
          setStart(value);
          state.invalidate();
        }}
      />
      <Text style={s.label}>To</Text>
      <Choice
        value={end}
        options={content.stops.map((row) => ({
          id: row.name,
          label: row.name,
          translate: false,
        }))}
        disabled={state.action.busy}
        onChange={(value) => {
          setEnd(value);
          state.invalidate();
        }}
      />
      {!valid && (
        <Text style={s.error}>
          Choose a destination after your starting stop in this outbound
          timetable.
        </Text>
      )}
      <Button
        label="Check and save my journey"
        disabled={!valid || state.action.busy}
        onPress={() => state.save({ start, end })}
      />
      <Button
        label="Practice the question"
        disabled={!valid}
        onPress={() =>
          speech.speak(`What time does the train arrive at ${end}?`)
        }
      />
      <Button
        label="Stop voice"
        disabled={!speech.isSpeaking}
        onPress={speech.stop}
      />
      {speech.error && <Text style={s.error}>{speech.error}</Text>}
      <Text style={s.caption}>
        Curated outbound timetable; times are reference examples, not live
        transport data. Practice does not award mission stamps.
      </Text>
      <SessionActions
        state={state}
        reset={() => {
          setStart(content.stops[0].name);
          setEnd(content.stops.at(-1)!.name);
          speech.stop();
        }}
        restore={(input) => {
          if (
            typeof input.start === "string" &&
            content.stops.some((row) => row.name === input.start)
          )
            setStart(input.start);
          if (
            typeof input.end === "string" &&
            content.stops.some((row) => row.name === input.end)
          )
            setEnd(input.end);
        }}
      />
    </PracticePage>
  );
}
