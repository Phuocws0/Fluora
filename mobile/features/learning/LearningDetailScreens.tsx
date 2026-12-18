import { LearningText as Text } from "../../components/LearningText";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { ActivityIndicator, StyleSheet, View, useWindowDimensions } from "react-native";
import { useState } from "react";
import { OriginalSvg } from "../../components/OriginalSvg";
import { useAuth } from "../auth/AuthContext";
import { getHomeSummary } from "./activity.service";
import { ContentState } from "../../components/ContentState";
import { LearningCard } from "../../components/LearningCard";
import { ScreenContainer } from "../../components/ScreenContainer";
import { SectionTitle } from "../../components/SectionTitle";
import { font, garden, GardenSubtitle, Page } from "../profile/garden-ui";
import { getCourse, getLesson, getUnit } from "./learning.service";
import { CourseSelection } from "./CourseSelection";
import { useLearningResource } from "./useLearningResource";
import { LocalizedPressable as Pressable, translateCopy, useAppLanguage } from "../i18n/i18n";

const loadCourseProgress = (owner: string) => owner === "guest" ? Promise.resolve(null) : getHomeSummary();

function DetailHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string | null }) {
  const router = useRouter();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>‹  Back</Text>
      </Pressable>
      <Text style={styles.eyebrow}>{eyebrow.toLocaleUpperCase()}</Text>
      <Text style={styles.title} translate={false}>{title}</Text>
      {description ? <Text style={styles.description} translate={false}>{description}</Text> : null}
    </>
  );
}

function ResourceStatus({ loading, error, refresh }: { loading: boolean; error: string | null; refresh: () => void }) {
  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#58cc02" />
        <Text style={styles.loadingText}>Loading learning content…</Text>
      </View>
    );
  }
  if (error) return <ContentState title="Content is unavailable" message={error} actionLabel="Try again" onAction={refresh} />;
  return null;
}

export function CourseScreen() {
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const { user } = useAuth();
  const progress = useLearningResource(user?.id ?? "guest", loadCourseProgress);
  const { language } = useAppLanguage();
  const { courseId = "" } = useLocalSearchParams<{ courseId: string }>();
  const router = useRouter();
  const { data: course, loading, error, refresh } = useLearningResource(courseId, getCourse);

  const lessonCount = course?.units.reduce((count, unit) => count + unit.lessons.length, 0) ?? 0;
  const outcomes = [...new Set(course?.learningPaths.flatMap(path => path.outcomes) ?? [])];
  const levels = [...new Set([course?.level, ...course?.units.flatMap(unit => unit.lessons.map(lesson => lesson.level)) ?? []].filter(Boolean))];
  const completed = new Set(progress.data?.progress.completedLessonIds ?? []);
  const completedCount = course?.units.reduce((count, unit) => count + unit.lessons.filter(lesson => completed.has(lesson.id)).length, 0) ?? 0;
  const completionPercent = lessonCount ? Math.round(completedCount / lessonCount * 100) : 0;
  return <Page title={course?.title ?? "Course"} translateTitle={!course} eyebrow="LEARN EVERY DAY" activeTab="Learn" headerGap={12} titleBottomSpacing={12}
    action={course ? { label: "Explore units", onPress: () => router.push({ pathname: "/course/[courseId]/units", params: { courseId: course.id } }) } : undefined}>
    <ResourceStatus loading={loading} error={error} refresh={() => void refresh()} />
    {course ? <>
      <View style={styles.courseSubtitleGap}><GardenSubtitle translate={!course.description} numberOfLines={1}>{course.description || "From your first hello to confident conversations."}</GardenSubtitle></View>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/course/[courseId]/units", params: { courseId: course.id } })} style={styles.courseHero}>
        <View style={styles.courseCopy}>
          <Text style={styles.courseEyebrow}>{course.language.toLocaleUpperCase()} · {course.level}</Text>
          <Text style={styles.courseTitle} translate={false}>{course.title}</Text>
          <Text style={styles.courseMeta}>{lessonCount} lessons · {course.units.length} units</Text>
          <Text style={styles.courseAvailability}>{course.estimatedMinutes} min total</Text>
        </View>
        <View style={styles.courseMascot} accessibilityLabel={translateCopy("Flo, the Fluora garden mascot", language)}><OriginalSvg source={require("../../assets/learning/course-sprout.svg")} /></View>
      </Pressable>
      {outcomes.length > 0 && <>
        <Text style={styles.outcomesLabel}>WHAT YOU WILL BE ABLE TO DO</Text>
        <View style={styles.outcomeRow}>{outcomes.slice(0, 2).map((outcome, index) =>
          <View key={outcome} style={[styles.outcomeCard, index % 2 ? styles.outcomeMint : styles.outcomeBlue]}>
            <Text style={styles.outcomeTitle}>{index === 0 ? "Goal 1" : "Goal 2"}</Text>
            <Text style={styles.outcomeCopy} translate={false}>{outcome}</Text>
          </View>)}</View>
      </>}
      <Text style={styles.roadmapTitle}>Course roadmap</Text>
      <View accessibilityRole="progressbar" accessibilityLabel="Course progress" accessibilityValue={progress.data ? { min: 0, max: 100, now: completionPercent } : undefined} style={styles.roadmapTrack}><View style={[styles.roadmapFill, { width: `${completionPercent}%` }]} /></View>
      {progress.error && <Text style={styles.outcomeCopy}>Progress is unavailable.</Text>}
      <View style={styles.levelLabels}>{levels.map(level => <Text key={level} style={styles.levelLabel}>{level}</Text>)}</View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsExpanded }} onPress={() => setDetailsExpanded(value => !value)} style={styles.detailsToggle}><Text style={styles.detailsToggleCopy}>Course details</Text></Pressable>
      {detailsExpanded && <>
      {!!course.description && <Text style={styles.expandedDescription} translate={false}>{course.description}</Text>}
      {outcomes.slice(2).map(outcome => <View key={outcome} style={styles.outcomeExtra}><Text style={styles.outcomeCopy} translate={false}>{outcome}</Text></View>)}
      {course.learningPaths.length > 0 && <SectionTitle>Learning paths</SectionTitle>}
      {course.learningPaths.map(path => <LearningCard key={path.id} title={path.title} subtitle={path.careerGoal} translateContent={false}
        onPress={() => router.push({ pathname: "/learning-paths/[pathId]", params: { pathId: path.id } } as unknown as Href)} />)}
      <CourseSelection key={course.id} courseId={course.id} defaultPathId={course.learningPaths[0]?.id} />
      </>}
    </> : !loading && !error ? <ContentState title="Course not found" message="This course may have been removed or is no longer published." /> : null}
  </Page>;
}

export function CourseUnitCatalogScreen() {
  const { courseId = "" } = useLocalSearchParams<{ courseId: string }>();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { data: course, loading, error, refresh } = useLearningResource(courseId, getCourse);
  const firstUnit = course?.units[0];
  return <Page title="Your learning path" eyebrow="LEARN EVERY DAY" activeTab="Learn" headerGap={12} titleBottomSpacing={12}
    action={firstUnit ? { label: `Open unit ${firstUnit.order}`, onPress: () => router.push({ pathname: "/unit/[unitId]", params: { unitId: firstUnit.id } }) } : undefined}>
    <ResourceStatus loading={loading} error={error} refresh={() => void refresh()} />
    {course ? <>
      <View style={styles.courseSubtitleGap}><GardenSubtitle>Start small and grow one step at a time.</GardenSubtitle></View>
      {course.units.length > 0 && <View style={styles.pathList}>
        {Array.from({ length: Math.ceil(course.units.length / 4) }, (_, blockIndex) => {
          const units = course.units.slice(blockIndex * 4, blockIndex * 4 + 4);
          const nodeY = [4, 95, 197, 312];
          const labelY = [64, 164, 274, 384];
          const centerX = (screenWidth - 48) / 2;
          const offsets = [0, 68, -57, -28];
          return <View key={units[0].id} style={{ height: blockIndex < Math.ceil(course.units.length / 4) - 1 ? 450 : labelY[units.length - 1] + 41 }}>
            {units.length > 1 && <View pointerEvents="none" style={[styles.pathArtClip, { height: nodeY[units.length - 1] + (units.length === 4 ? 56 : 16) }]}>
              <View style={{ position: "absolute", left: centerX - 90.5, top: 20 }}><OriginalSvg source={require("../../assets/learning/unit-path.svg")} /></View>
            </View>}
            {units.map((unit, index) => {
              const active = blockIndex === 0 && index === 0;
              return <Pressable key={unit.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/unit/[unitId]", params: { unitId: unit.id } })} style={[styles.pathRow, { top: nodeY[index], minHeight: labelY[index] - nodeY[index] + 44 }]}>
                <View style={[styles.pathNode, { left: centerX + offsets[index] - 28 }]}>
                  <View style={StyleSheet.absoluteFill} accessible={false}><OriginalSvg source={active ? require("../../assets/learning/unit-active.svg") : require("../../assets/learning/unit-neutral.svg")} /></View>
                  <Text style={styles.pathNumber}>{String(unit.order).padStart(2, "0")}</Text>
                </View>
                <Text numberOfLines={2} style={[styles.pathTitle, { top: labelY[index] - nodeY[index] }]} translate={false}>{unit.title}</Text>
              </Pressable>;
            })}
          </View>;
        })}
      </View>}
      {!!firstUnit && <Text style={styles.pathSummary}>{firstUnit.lessons.length} lessons · Continue your first unit</Text>}
      {!course.units.length && <ContentState title="No units yet" message="Units for this course will appear here when they are available." />}
    </> : !loading && !error ? <ContentState title="Course not found" message="This course may have been removed or is no longer published." /> : null}
  </Page>;
}

export function UnitScreen() {
  const { width } = useWindowDimensions();
  const halfWidth = (width - 60) / 2;
  const { user } = useAuth();
  const progress = useLearningResource(user?.id ?? "guest", loadCourseProgress);
  const { unitId = "" } = useLocalSearchParams<{ unitId: string }>();
  const router = useRouter();
  const { data: unit, loading, error, refresh } = useLearningResource(unitId, getUnit);

  const firstLesson = unit?.lessons[0];
  const secondLesson = unit?.lessons[1];
  const thirdLesson = unit?.lessons[2];
  const skills = [...new Set(unit?.lessons.map(lesson => lesson.skill) ?? [])];
  const firstLessonComplete = !!firstLesson && !!progress.data?.progress.completedLessonIds.includes(firstLesson.id);
  return <Page title={unit?.title ?? "Unit"} translateTitle={!unit} eyebrow="LEARN EVERY DAY" activeTab="Learn" headerGap={12} titleBottomSpacing={12}
    action={firstLesson ? { label: "Start lesson 1", onPress: () => router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: firstLesson.id } }) } : undefined}>
    <ResourceStatus loading={loading} error={error} refresh={() => void refresh()} />
    {unit ? <>
      <Text style={styles.unitKicker}>UNIT {String(unit.order).padStart(2, "0")}{firstLesson ? ` · ${firstLesson.level}` : ""}</Text>
      <Text style={styles.unitMeta}>{unit.lessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0)} min · {unit.lessons.length} lessons</Text>
      <View style={styles.lessonCards}>
        {firstLesson && <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: firstLesson.id } })} style={[styles.lessonCard, styles.lessonCardFeatured]}>
          <Text style={styles.lessonCardTitle}>01 / {capitalize(firstLesson.skill)}</Text><Text style={styles.lessonCardDescription} translate={false}>{firstLesson.title}</Text>
          <View accessibilityRole="progressbar" accessibilityLabel="Lesson completion" accessibilityValue={progress.data ? { min: 0, max: 100, now: firstLessonComplete ? 100 : 0 } : undefined} style={styles.lessonProgressTrack}><View style={[styles.lessonProgressFill, { width: firstLessonComplete ? "100%" : "0%" }]} /></View>
        </Pressable>}
        {[secondLesson, thirdLesson].filter((lesson) => lesson !== undefined).map((lesson, index) => <Pressable key={lesson.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: lesson.id } })} style={[styles.lessonCard, styles.lessonCardSmall, { width: halfWidth }, index === 1 && styles.lessonCardPlain]}>
          <Text style={styles.lessonCardTitle}>{String(index + 2).padStart(2, "0")} / {capitalize(lesson.skill)}</Text><Text style={styles.lessonCardDescription} translate={false}>{lesson.title}</Text>
        </Pressable>)}
      </View>
      {skills.length > 0 && <>
        <Text style={styles.unitSkillsLabel}>SKILLS YOU WILL PRACTICE</Text>
        <View style={styles.unitSkills}>{skills.map(skill => <View key={skill} style={[styles.unitSkill, { width: halfWidth }]}><Text style={styles.unitSkillCopy}>{capitalize(skill)}</Text></View>)}</View>
      </>}
      {unit.lessons.length > 3 && <View style={styles.remainingLessons}><SectionTitle>More lessons</SectionTitle>{unit.lessons.slice(3).map((lesson) => <LearningCard key={lesson.id} translateContent={false} title={lesson.title} subtitle={`${lesson.skill} · ${lesson.level}`} detail={`${lesson.durationMinutes} min`} onPress={() => router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: lesson.id } })} />)}</View>}
      {!unit.lessons.length && <ContentState title="No lessons yet" message="Lessons for this unit will appear here when they are available." />}
    </> : !loading && !error ? <ContentState title="Unit not found" message="This unit may have been removed or is no longer published." /> : null}
  </Page>;
}

export function LessonScreen() {
  const { lessonId = "" } = useLocalSearchParams<{ lessonId: string }>();
  const router = useRouter();
  const { data: lesson, loading, error, refresh } = useLearningResource(lessonId, getLesson);

  return (
    <ScreenContainer>
      <ResourceStatus loading={loading} error={error} refresh={() => void refresh()} />
      {lesson ? (
        <>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/unit/[unitId]", params: { unitId: lesson.unit.id } })}>
            <Text style={styles.breadcrumb} translate={false}>{lesson.unit.title}  ›</Text>
          </Pressable>
          <DetailHeader eyebrow={`${lesson.skill} · ${lesson.level}`} title={lesson.title} description={lesson.description} />
          <Text style={styles.description}>{lesson.durationMinutes} minutes · {lesson.exercises.length} activities</Text>
          <SectionTitle>Lesson activities</SectionTitle>
          {lesson.exercises.map((exercise, index) => (
            <View key={exercise.id} style={styles.exerciseCard}>
              <Text style={styles.eyebrow}>ACTIVITY {index + 1} · {exercise.type.replaceAll("_", " ")}</Text>
              <Text style={styles.exerciseTitle} translate={false}>{exercise.prompt}</Text>
              {exercise.instruction ? <Text style={styles.description} translate={false}>{exercise.instruction}</Text> : null}
            </View>
          ))}
          <ContentState title="Ready to practice?" message="Activity controls and answer feedback will appear here when lesson practice is available." />
        </>
      ) : !loading && !error ? (
        <ContentState title="Lesson not found" message="This lesson may have been removed or is no longer published." />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backButton: { alignSelf: "flex-start", marginBottom: 22, paddingVertical: 6 },
  backText: { color: garden.forest, fontFamily: font.bold, fontSize: 15, fontWeight: "700" },
  eyebrow: { color: garden.forest, fontFamily: font.bold, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  title: { color: garden.ink, fontFamily: font.heavy, fontSize: 24, fontWeight: "800", lineHeight: 32, marginTop: 7 },
  description: { color: garden.muted, fontFamily: font.body, fontSize: 14, lineHeight: 21, marginTop: 10 },
  breadcrumb: { color: garden.forest, fontFamily: font.bold, fontSize: 13, fontWeight: "700", marginBottom: 12, marginTop: 2 },
  metricRow: { flexDirection: "row", gap: 12, marginTop: 20 },
  metric: { backgroundColor: garden.mint, borderRadius: 12, color: garden.forest, fontFamily: font.bold, fontSize: 12, fontWeight: "800", overflow: "hidden", paddingHorizontal: 14, paddingVertical: 9 },
  loading: { alignItems: "center", backgroundColor: garden.mint, borderRadius: 18, marginTop: 18, padding: 28 },
  loadingText: { color: garden.muted, fontFamily: font.body, fontSize: 14, marginTop: 10 },
  exerciseCard: { backgroundColor: garden.mint, borderRadius: 18, marginBottom: 12, padding: 16 },
  exerciseTitle: { color: garden.ink, fontFamily: font.bold, fontSize: 16, fontWeight: "700", lineHeight: 23, marginTop: 7 },
  courseHero: { backgroundColor: garden.mint, borderRadius: 16, minHeight: 174, padding: 14, position: "relative" },
  courseCopy: { maxWidth: 220, width: "72%" },
  courseEyebrow: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  courseTitle: { color: garden.forest, fontFamily: font.heavy, fontSize: 24, lineHeight: 32, marginTop: 6 },
  courseMeta: { color: garden.muted, fontFamily: font.bold, fontSize: 15, lineHeight: 22, marginTop: 6 },
  courseAvailability: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 6 },
  courseMascot: { height: 88.2, position: "absolute", right: 12.6, top: 56, width: 92.4 },
  outcomeRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 0 },
  courseSubtitleGap: { marginBottom: -4 },
  outcomesLabel: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 28, marginBottom: 12 },
  outcomeCard: { borderRadius: 16, flexGrow: 1, flexBasis: "45%", minHeight: 96, padding: 14 },
  outcomeBlue: { backgroundColor: garden.blue },
  outcomeMint: { backgroundColor: garden.mint },
  outcomeTitle: { color: garden.forest, fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  outcomeCopy: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 6 },
  roadmapTitle: { color: garden.ink, fontFamily: font.bold, fontSize: 18, lineHeight: 25, marginTop: 28 },
  roadmapTrack: { height: 8, borderRadius: 4, backgroundColor: garden.line, marginTop: 17, overflow: "hidden" },
  roadmapFill: { height: 8, borderRadius: 4, backgroundColor: garden.green },
  levelLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  levelLabel: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  detailsToggle: { alignSelf: "flex-end", backgroundColor: garden.blue, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, marginTop: 12 },
  detailsToggleCopy: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  expandedDescription: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24, marginTop: 12 },
  outcomeExtra: { padding: 14, backgroundColor: garden.mint, borderRadius: 16, marginTop: 12 },
  pathList: { position: "relative" },
  pathArtClip: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
  pathRow: { left: 0, position: "absolute", right: 0 },
  pathNode: { alignItems: "center", height: 56, justifyContent: "center", position: "absolute", top: 0, width: 56, zIndex: 1 },
  pathNumber: { color: garden.forest, fontFamily: font.bold, fontSize: 18, lineHeight: 25 },
  pathTitle: { color: garden.forest, fontFamily: font.bold, fontSize: 15, lineHeight: 22, left: 0, maxWidth: 150, position: "absolute" },
  pathSummary: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  lessonCards: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 20 },
  lessonCard: { borderRadius: 16, justifyContent: "flex-start", padding: 14 },
  lessonCardFeatured: { backgroundColor: garden.mint, minHeight: 134, width: "100%" },
  lessonCardSmall: { backgroundColor: garden.blue, minHeight: 122 },
  lessonCardPlain: { backgroundColor: "#ffffff" },
  lessonCardTitle: { color: garden.forest, fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  lessonCardDescription: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 6 },
  lessonProgressTrack: { height: 6, borderRadius: 3, backgroundColor: garden.line, width: "76.43%", marginTop: 22, marginLeft: 6, overflow: "hidden" },
  lessonProgressFill: { height: 6, borderRadius: 3, backgroundColor: garden.green },
  unitKicker: { color: garden.muted, fontFamily: font.body, fontSize: 16, lineHeight: 24 },
  unitMeta: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 12 },
  unitSkillsLabel: { color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18, marginTop: 34, marginBottom: 12 },
  unitSkills: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 8 },
  unitSkill: { minHeight: 34, borderRadius: 16, backgroundColor: garden.mint, padding: 8 },
  unitSkillCopy: { fontFamily: font.bold, fontSize: 12, lineHeight: 18, color: garden.forest },
  remainingLessons: { marginTop: 14 },
});

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase() + value.slice(1);
}
