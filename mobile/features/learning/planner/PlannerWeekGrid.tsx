import { useState } from "react";
import { View } from "react-native";
import { Button } from "../../shared/feature-ui";
import { garden } from "../../shared/garden-tokens";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "../../i18n/i18n";
import type { PlannerEntry } from "../../../types/learning";
import { entriesInSlot, plannerWeek } from "./planner-data";
export function PlannerWeekGrid({
  entries,
  today,
  choose,
}: {
  entries: PlannerEntry[];
  today: string;
  choose: (date: string, time: string, entry?: PlannerEntry) => void;
}) {
  const [offset, setOffset] = useState(0),
    week = plannerWeek(today, offset);
  const times = ["08:00", "12:00", "16:00", "18:00", "20:00"];
  return (
    <View style={{ gap: 16, marginBottom: 24 }}>
      <Text>MAKE SPACE TO PRACTICE</Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Button label="Previous week" onPress={() => setOffset(offset - 1)} />
        <Button label="Next week" onPress={() => setOffset(offset + 1)} />
      </View>
      <Text>
        {week[0]} — {week[6]} · Planned sessions
      </Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {week.map((date, i) => (
          <View key={date} style={{ flex: 1, gap: 12, alignItems: "stretch" }}>
            <Text style={{ textAlign: "center" }}>
              {["M", "T", "W", "T", "F", "S", "S"][i]}
            </Text>
            {times.map((time, slot) => {
              const records = entriesInSlot(entries, date, slot);
              return (
                <Pressable
                  key={time}
                  accessibilityRole="button"
                  accessibilityLabel={
                    date +
                    " " +
                    time +
                    ", " +
                    records.length +
                    " planned sessions"
                  }
                  onPress={() => choose(date, time, records[0])}
                  style={{
                    minHeight: 42,
                    borderRadius: 8,
                    backgroundColor: records.length ? garden.green : "#f7faf5",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Text>{records.length || ""}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Text>
        {entries.filter((e) => week.includes(e.date)).length} sessions scheduled
        this week
      </Text>
      <Text>
        Rows: before 10:00 · 10–14 · 14–18 · 18–20 · after 20:00. Tap a slot to
        add or edit; every session is listed below.
      </Text>
    </View>
  );
}
