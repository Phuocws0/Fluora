import { useCallback, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { getJson } from "../../../services/api";
import { useAuth } from "../../auth/AuthContext";
import { Page, GardenSubtitle, garden } from "../../profile/garden-ui";
import {
  Card,
  ResourceState,
  SessionGate,
  useResource,
  Button,
} from "../../shared/feature-ui";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "../../i18n/i18n";
import {
  calendarWeeks,
  hasActivity,
  type ActivityCalendar,
} from "./insight-data";
import { getLearningProgress } from "../activity.service";
export function LearningCalendarScreen() {
  return <SessionGate>{(user) => <Calendar key={user.id} />}</SessionGate>;
}
function Calendar() {
  const router = useRouter(),
    { token } = useAuth();
  const resource = useResource(
    useCallback(async () => {
      const [calendar, progress] = await Promise.all([
        getJson<ActivityCalendar>(
          "/learning/calendar?days=91",
          token ?? undefined,
        ),
        getLearningProgress(),
      ]);
      return { calendar, progress };
    }, [token]),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const days = resource.data?.calendar.days ?? [],
    day = days.find((d) => d.date === selected) ?? days.at(-1),
    month = days.at(-1)?.date.slice(0, 7);
  return (
    <Page
      title="Every day counts"
      eyebrow="PRACTICE & EXPLORE"
      activeTab="Practice"
      action={{
        label: "View progress",
        onPress: () => router.push("/learning/insights"),
      }}
    >
      <GardenSubtitle>{month ?? "YOUR ACTIVITY"}</GardenSubtitle>
      <ResourceState resource={resource} />
      {!!days.length && (
        <>
          <Text>YOUR LAST 13 WEEKS · UTC</Text>
          <View style={{ flexDirection: "row", gap: 5, marginVertical: 24 }}>
            {calendarWeeks(days).map((week, i) => (
              <View key={i} style={{ flex: 1, gap: 6 }}>
                {week.map((d) => (
                  <Pressable
                    key={d.date}
                    accessibilityRole="button"
                    accessibilityLabel={
                      d.date +
                      ", " +
                      d.completedLessons +
                      " lessons, " +
                      d.xp +
                      " XP, " +
                      d.answers +
                      " answers, " +
                      d.reviews +
                      " reviews"
                    }
                    accessibilityState={{ selected: day?.date === d.date }}
                    onPress={() => setSelected(d.date)}
                    style={{
                      minHeight: 22,
                      borderRadius: 3,
                      borderWidth: day?.date === d.date ? 2 : 0,
                      borderColor: garden.forest,
                      backgroundColor:
                        d.xp > 0
                          ? garden.green
                          : hasActivity(d)
                            ? garden.mint
                            : garden.line,
                    }}
                  />
                ))}
              </View>
            ))}
          </View>
          <Text>Less ░ ▒ ▓ More · Tap a day for details</Text>
          <View style={{ flexDirection: "row", gap: 12, marginVertical: 24 }}>
            <View style={{ flex: 1 }}>
              <Card>
                <Text>
                  {
                    days.filter(
                      (d) => d.date.startsWith(month ?? "") && hasActivity(d),
                    ).length
                  }{" "}
                  days
                </Text>
                <Text>Active this month</Text>
              </Card>
            </View>
            <View style={{ flex: 1 }}>
              <Card>
                <Text>{resource.data?.progress.currentStreak} days</Text>
                <Text>Current lesson streak</Text>
              </Card>
            </View>
          </View>
          {day && (
            <Card>
              <Text>{day.date} · UTC</Text>
              <Text>
                {day.completedLessons} lessons · {day.xp} XP
              </Text>
              <Text>
                {day.answers} answers · {day.reviews} reviews ·{" "}
                {day.storiesCompleted} stories
              </Text>
              <Text>Learning duration is not measured.</Text>
            </Card>
          )}
          <Text>
            Activity and lesson streaks use UTC, including after local midnight.
            Planned sessions are separate.
          </Text>
          <Button
            label="Open weekly planner"
            onPress={() => router.push("/planner")}
          />
        </>
      )}
    </Page>
  );
}
