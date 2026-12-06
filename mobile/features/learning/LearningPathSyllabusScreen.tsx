import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useState } from "react";
import { ContentState } from "../../components/ContentState";
import { LearningCard } from "../../components/LearningCard";
import { LearningText as Text } from "../../components/LearningText";
import { useAuth } from "../auth/AuthContext";
import { font, garden, GardenButton, GardenSubtitle, Page } from "../profile/garden-ui";
import { CourseSelection } from "./CourseSelection";
import { getHomeSummary } from "./activity.service";
import { resolveSyllabus } from "./learning-catalog";
import { getCourse, getLearningPaths } from "./learning.service";
import { useLearningResource } from "./useLearningResource";
import { LocalizedPressable as Pressable } from "../i18n/i18n";

async function getSyllabus(pathId: string) {
  const path = (await getLearningPaths()).find(item => item.id === pathId);
  if (!path) return null;
  const course = await getCourse(path.course.id);
  return { path, weeks: resolveSyllabus(path.syllabus, course.units) };
}

export function LearningPathSyllabusScreen() {
  const { pathId = "" } = useLocalSearchParams<{ pathId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [expandedWeek, setExpandedWeek] = useState<string | null>(null);
  const { data, loading, error, refresh } = useLearningResource(pathId, getSyllabus);
  const progress = useLearningResource(user?.id ?? "", loadProgress);
  const lessonIds = new Set(data?.weeks.flatMap(week => week.lessons.map(lesson => lesson.id)));
  const completed = new Set(progress.loading ? [] : progress.data?.progress.completedLessonIds);
  const compare = () => router.push({ pathname: "/learning-paths", params: { pathId } });
  const selected = user && !progress.loading && progress.data?.selection?.available && progress.data.selection.pathId === pathId;

  return <Page title={data?.path.title ?? "Career learning syllabus"} translateTitle={!data} eyebrow="STUDY TOOLS" activeTab="Learn"
    action={data && !loading ? { label: "Compare learning paths", onPress: compare } : undefined}>
    {loading ? <ActivityIndicator color={garden.forest} accessibilityLabel="Loading learning content…" /> : error ?
      <ContentState title="Content is unavailable" message={error} actionLabel="Try again" onAction={() => void refresh()} /> : !data ?
      <ContentState title="Path is unavailable" message="This learning path is no longer published." actionLabel="Compare learning paths" onAction={() => router.push("/learning-paths")} /> : <>
        <GardenSubtitle compact translate={false}>{data.path.summary}</GardenSubtitle>
        <View style={styles.target}>
          <Text style={styles.heading}>YOUR TARGET</Text>
          <Text style={styles.copy} translate={false}>{data.path.careerGoal}</Text>
        </View>
        {data.weeks.length === 0 && <ContentState title="No weeks yet" message="Weekly deliverables will appear here when available." />}
        {data.weeks.map(week => {
          const weekKey = `${pathId}:${week.week}`;
          const expanded = expandedWeek === weekKey;
          return <View style={styles.row} key={week.week}>
            <Text style={styles.week} accessibilityLabel={`Week ${week.week}`}>{String(week.week).padStart(2, "0")}</Text>
            <View style={styles.weekContent}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`Week ${week.week}: ${week.title}`} accessibilityHint="Show or hide linked lessons" onPress={() => setExpandedWeek(expanded ? null : weekKey)} style={styles.weekCard}>
                <Text style={styles.heading} translate={false}>{week.title}</Text>
                <Text style={styles.copy}>{`Deliver: ${week.deliverable}`}</Text>
              </Pressable>
              {expanded && <View style={styles.lessons}>
                {user && !progress.loading && progress.data && week.lessons.length > 0 &&
                  <Text style={styles.copy}>{week.lessons.filter(lesson => completed.has(lesson.id)).length} of {week.lessons.length} lessons complete</Text>}
                {week.lessons.length === 0 && <Text style={styles.copy}>No lessons are linked to this week yet.</Text>}
                {week.lessons.map(lesson => <LearningCard key={lesson.id} title={lesson.title} subtitle={completed.has(lesson.id) ? `✓ · ${lesson.level}` : lesson.level} translateContent={false}
                  onPress={() => router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: lesson.id } })} />)}
              </View>}
            </View>
          </View>;
        })}
        {user && progress.error && <ContentState title="Progress is unavailable" message={progress.error} actionLabel="Try again" onAction={() => void progress.refresh()} />}
        {user && !progress.loading && progress.data && lessonIds.size > 0 &&
          <Text style={styles.progress}>{[...lessonIds].filter(id => completed.has(id)).length} of {lessonIds.size} lessons complete</Text>}
        <View style={styles.actions}>
          {!!selected && <GardenButton label="Go to Learn" variant="secondary" onPress={() => router.dismissTo("/(tabs)/learn")} />}
          <CourseSelection key={data.path.id} courseId={data.path.course.id} pathId={data.path.id} onSaved={() => void progress.refresh()} />
          <GardenButton label="Explore course" variant="secondary" onPress={() => router.push({ pathname: "/course/[courseId]", params: { courseId: data.path.course.id } })} />
        </View>
        <View style={styles.details}>
          <Text style={styles.copy}>{data.path.targetLanguage} · {data.path.level}</Text>
          <Text style={styles.copy}>{data.path.estimatedMinutes} min total</Text>
          {data.path.estimatedWeeks ? <Text style={styles.copy}>{data.path.estimatedWeeks} weeks</Text> : null}
          {data.path.outcomes.length > 0 && <>
            <Text style={styles.heading}>You will learn to</Text>
            {data.path.outcomes.map(outcome => <Text key={outcome} style={styles.copy} translate={false}>{outcome}</Text>)}
          </>}
        </View>
      </>}
  </Page>;
}

function loadProgress(userId: string) {
  return userId ? getHomeSummary() : Promise.resolve(null);
}

const styles = StyleSheet.create({
  actions: { gap: 8 },
  progress: { color: garden.forest, fontFamily: font.bold, marginBottom: 10 },
  target: { paddingHorizontal: 16, paddingVertical: 14, gap: 8, backgroundColor: garden.mint, borderRadius: 16, marginBottom: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "flex-start", marginBottom: 10 },
  week: { color: garden.forest, backgroundColor: garden.mint, borderRadius: 12, minWidth: 42, textAlign: "center", paddingHorizontal: 8, paddingVertical: 8, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  weekContent: { flex: 1 },
  weekCard: { backgroundColor: "#f7faf5", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  lessons: { paddingTop: 8 },
  details: { marginTop: 16, gap: 8 },
  heading: { color: garden.ink, fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  copy: { color: garden.muted, fontFamily: font.body, fontSize: 14, lineHeight: 20 },
});
