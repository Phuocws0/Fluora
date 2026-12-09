import { View } from "react-native";
import { LearningText as Text } from "../../../components/LearningText";
import { getWeeklyLearningAnalytics } from "../activity.service";
import { ResourceState, useResource, Card } from "../../shared/feature-ui";
import { font, garden } from "../../shared/garden-tokens";
export function WeeklyAnalyticsSection() {
  const resource = useResource(getWeeklyLearningAnalytics),
    data = resource.data;
  const peak = Math.max(1, ...(data?.days.map((d) => d.xp) ?? []));
  return (
    <View style={{ gap: 16 }}>
      <ResourceState resource={resource} />
      {data && (
        <>
          <Text>
            LAST 7 DAYS · UTC · {data.days[0]?.date} — {data.days.at(-1)?.date}
          </Text>
          <View
            style={{
              height: 200,
              backgroundColor: garden.mint,
              borderRadius: 24,
              padding: 16,
              flexDirection: "row",
              gap: 12,
              alignItems: "flex-end",
            }}
          >
            {data.days.map((d) => (
              <View
                key={d.date}
                style={{ flex: 1, alignItems: "center", gap: 8 }}
              >
                <View
                  accessibilityLabel={d.date + ", " + d.xp + " XP"}
                  style={{
                    height: (d.xp / peak) * 144,
                    width: "80%",
                    borderRadius: 8,
                    backgroundColor: garden.green,
                  }}
                />
                <Text style={{ fontSize: 11, color: garden.forest }}>
                  {d.date.slice(8)}
                </Text>
              </View>
            ))}
          </View>
          {[
            { value: data.summary.xp + " XP", label: "Earned this week" },
            {
              value: data.summary.answers + " answers",
              label: "Submitted practice",
            },
            {
              value: data.summary.completedLessons + " lessons",
              label: "Completed this week",
            },
          ].map((row) => (
            <Card key={row.label}>
              <Text
                style={{
                  fontFamily: font.bold,
                  fontSize: 17,
                  color: garden.ink,
                }}
              >
                {row.value}
              </Text>
              <Text>{row.label}</Text>
            </Card>
          ))}
          <Text>
            Only persisted activity is shown. Learning duration is not measured.
          </Text>
        </>
      )}
    </View>
  );
}
