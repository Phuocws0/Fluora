import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import { Page, GardenSubtitle } from "../../profile/garden-ui";
import { Button, SessionGate } from "../../shared/feature-ui";
import { SkillBaselineSection } from "./SkillBaselineSection";
import { MisconceptionMapSection } from "./MisconceptionMapSection";
import { CanDoEvidenceSection } from "./CanDoEvidenceSection";
import { WeeklyAnalyticsSection } from "./WeeklyAnalyticsSection";
const sections = {
  baseline: "Skill baseline radar",
  misconceptions: "Your mistake patterns",
  evidence: "What can you do now?",
  analytics: "Look how far you've grown!",
} as const;
type Section = keyof typeof sections;
export function LearningInsightsScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { user } = useAuth();
  return (
    <SessionGate>
      {() => (
        <Insights
          key={user?.id}
          initial={
            section && section in sections ? (section as Section) : "baseline"
          }
        />
      )}
    </SessionGate>
  );
}
function Insights({ initial }: { initial: Section }) {
  const [section, setSection] = useState<Section>(initial);
  const router = useRouter();
  return (
    <Page
      title={sections[section]}
      eyebrow={section === "baseline" ? "DIAGNOSTIC" : "YOUR LEARNING RECORD"}
      activeTab="Learn"
    >
      <GardenSubtitle>
        {section === "evidence"
          ? "Attach a learning sample to each personal goal."
          : section === "misconceptions"
            ? "Group recurring errors before choosing what to revisit."
            : "Your recorded learning, without sample scores."}
      </GardenSubtitle>
      {section === "baseline" && <SkillBaselineSection />}
      {section === "misconceptions" && <MisconceptionMapSection />}
      {section === "evidence" && <CanDoEvidenceSection />}
      {section === "analytics" && <WeeklyAnalyticsSection />}
      <View style={{ gap: 8, marginTop: 24 }}>
        {(Object.entries(sections) as [Section, string][])
          .filter(([key]) => key !== section)
          .map(([key, label]) => (
            <Button key={key} label={label} onPress={() => setSection(key)} />
          ))}
        <Button
          label="Learning calendar"
          onPress={() => router.push("/learning/calendar")}
        />
        <Button
          label="Weekly planner"
          onPress={() => router.push("/planner")}
        />
      </View>
    </Page>
  );
}
