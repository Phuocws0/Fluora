import { useState } from "react";
import { View } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { LearningText as Text } from "../../../components/LearningText";
import { getSkillBaseline } from "../activity.service";
import { baselineAxes, confidenceBand } from "./insight-data";
import {
  Button,
  Card,
  ResourceState,
  useResource,
} from "../../shared/feature-ui";
import { font, garden } from "../../shared/garden-tokens";
import { translateCopy, useAppLanguage } from "../../i18n/i18n";
export function SkillBaselineSection() {
  const { language } = useAppLanguage();
  const resource = useResource(getSkillBaseline);
  const [matrix, setMatrix] = useState(false);
  const data = resource.data,
    axes = data ? baselineAxes(data) : [];
  const measured = axes
    .filter((a) => a.value !== null)
    .sort((a, b) => b.value! - a.value!);
  const points = axes
    .map((a, i) =>
      [
        150 + Math.sin((i * Math.PI) / 2) * (a.value ?? 0) * 1.16,
        150 - Math.cos((i * Math.PI) / 2) * (a.value ?? 0) * 1.16,
      ].join(","),
    )
    .join(" ");
  return (
    <View style={{ gap: 16 }}>
      {matrix && (
        <Text
          style={{ fontFamily: font.heavy, fontSize: 24, color: garden.ink }}
        >
          Confidence matrix
        </Text>
      )}
      <ResourceState resource={resource} />
      {data && (
        <>
          <Text>SKILL BASELINE / {data.level ?? "—"}</Text>
          <Text>
            Source:{" "}
            {data.source === "answers"
              ? "Exercise answer history"
              : data.source === "placement"
                ? "Placement test"
                : "No data"}
          </Text>
          {matrix ? (
            <View style={{ gap: 24 }}>
              {["vocabulary", "listening", "speaking", "writing"].map(
                (skill) => {
                  const axis = data.axes.find((a) => a.skill === skill),
                    value = axis?.available ? axis.confidence : null;
                  return (
                    <View
                      key={skill}
                      style={{
                        flexDirection: "row",
                        gap: 8,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ flex: 2 }}>{skill}</Text>
                      {[0, 1, 2, 3].map((band) => (
                        <View
                          key={band}
                          accessibilityLabel={
                            translateCopy(skill, language) +
                            ": " +
                            (value == null ? translateCopy("No data", language) : value + "%")
                          }
                          style={{
                            flex: 1,
                            minHeight: 42,
                            borderRadius: 8,
                            backgroundColor:
                              confidenceBand(value ?? null) === band
                                ? garden.green
                                : "#f7faf5",
                          }}
                        />
                      ))}
                    </View>
                  );
                },
              )}
              <Text>New · Growing · Ready · Strong</Text>
              <Text>
                Empty cells mean no recorded data. These cells do not edit your
                score.
              </Text>
            </View>
          ) : (
            <View style={{ alignItems: "center" }}>
              <Text>Listen</Text>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text>Read</Text>
                <Svg
                  width="76%"
                  height={270}
                  viewBox="0 0 300 300"
                  accessibilityLabel={axes
                    .map(
                      (a) =>
                        translateCopy(a.skill, language) +
                        ": " +
                        (a.value === null ? translateCopy("No data", language) : a.value + "%"),
                    )
                    .join(", ")}
                >
                  {[42, 84, 126].map((r) => (
                    <Polygon
                      key={r}
                      points={[
                        [150, 150 - r],
                        [150 + r, 150],
                        [150, 150 + r],
                        [150 - r, 150],
                      ]
                        .map((p) => p.join(","))
                        .join(" ")}
                      fill="none"
                      stroke={garden.line}
                    />
                  ))}
                  {!!measured.length && (
                    <Polygon
                      points={points}
                      fill={garden.green}
                      stroke={garden.forest}
                    />
                  )}
                </Svg>
                <Text>Speak</Text>
              </View>
              <Text>Write</Text>
              {axes.map((a) => (
                <Text key={a.skill}>
                  {a.skill}: {a.value === null ? "No data" : a.value + "%"}
                </Text>
              ))}
            </View>
          )}
          <Card>
            <Text>
              {measured[0]
                ? "Strongest: " + measured[0].skill
                : "Complete a lesson or placement to establish your baseline."}
            </Text>
            {measured.length > 0 && (
              <Text>Next focus: {measured.at(-1)?.skill}</Text>
            )}
          </Card>
          <Button
            primary
            label={matrix ? "View radar" : "View confidence"}
            onPress={() => setMatrix(!matrix)}
          />
        </>
      )}
    </View>
  );
}
