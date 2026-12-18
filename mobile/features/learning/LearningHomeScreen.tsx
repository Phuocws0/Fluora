import { LearningText as Text } from "../../components/LearningText";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { OriginalSvg } from "../../components/OriginalSvg";
import { ContentState } from "../../components/ContentState";
import { ScreenContainer } from "../../components/ScreenContainer";
import { useAuth } from "../auth/AuthContext";
import { getCourse, getCourses } from "./learning.service";
import { getHomeSummary } from "./activity.service";
import { firstUnfinishedLesson } from "./next-lesson";
import type { CourseOverview, HomeSummary } from "../../types/learning";
import { font, garden } from "../shared/garden-tokens";
import { GardenButton } from "../shared/GardenButton";
import { LocalizedPressable as Pressable, translateCopy, useAppLanguage } from "../i18n/i18n";

type NextLessonInfo = {
  id: string;
  title: string;
  skill: string;
  level: string;
  durationMinutes: number;
};

export function LearningHomeScreen() {
  const { user } = useAuth();
  return <LearningHomeContent key={user?.id ?? "guest"} />;
}

function LearningHomeContent() {
  const { language } = useAppLanguage();
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const [courseDetail, setCourseDetail] = useState<CourseOverview | null>(null);
  const [homeSummary, setHomeSummary] = useState<HomeSummary | null>(null);
  const [nextLesson, setNextLesson] = useState<NextLessonInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toolsExpanded, setToolsExpanded] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = isAuthenticated ? await getHomeSummary() : null;
      setHomeSummary(summary);
      const activeCourseId = summary ? summary.course?.id : (await getCourses())[0]?.id;
      if (!activeCourseId) {
        setCourseDetail(null);
        setNextLesson(null);
        return;
      }

      const detail = await getCourse(activeCourseId);
      setCourseDetail(detail);
      const allLessons = detail.units.flatMap((unit) =>
        unit.lessons.map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          skill: lesson.skill,
          level: lesson.level,
          durationMinutes: lesson.durationMinutes,
        })),
      );
      setNextLesson(firstUnfinishedLesson(allLessons, summary?.progress.completedLessonIds ?? []));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load courses.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useFocusEffect(useCallback(() => { void loadData(); }, [loadData]));

  const currentUnit = useMemo(
    () => courseDetail?.units.find((unit) => unit.lessons.some((lesson) => lesson.id === nextLesson?.id)) ?? courseDetail?.units[0] ?? null,
    [courseDetail, nextLesson?.id],
  );
  const completedIds = new Set(homeSummary?.progress.completedLessonIds ?? []);
  const completedInUnit = currentUnit?.lessons.filter((lesson) => completedIds.has(lesson.id)).length ?? 0;
  const lessonCount = courseDetail?.units.reduce((total, unit) => total + unit.lessons.length, 0) ?? 0;
  const courseComplete = lessonCount > 0 && nextLesson === null;
  const selection = homeSummary?.selection;
  const selectedPath = selection?.available ? courseDetail?.learningPaths.find(path => path.id === selection.pathId) : undefined;
  const learnerName = (user?.displayName || user?.email.split("@")[0] || "there").trim().split(/\s+/)[0];

  const openCourse = () => {
    const courseId = courseDetail?.id;
    if (courseId) router.push({ pathname: "/course/[courseId]", params: { courseId } });
  };
  const startLesson = () => {
    if (courseComplete) router.push("/(tabs)/practice");
    else if (nextLesson) router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: nextLesson.id } });
    else if (courseDetail) router.push({ pathname: "/course/[courseId]/units", params: { courseId: courseDetail.id } });
  };

  return (
    <ScreenContainer contentTopPadding={28} aboveTabs fixedFooter={!loading && !error && courseDetail ? <GardenButton label={courseComplete ? "Practice what you learned" : nextLesson ? "Start next lesson" : "Explore units"} onPress={startLesson} /> : undefined}>
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <Pressable accessibilityRole="button" accessibilityLabel="Browse courses" hitSlop={8} onPress={() => router.push("/courses")}><OriginalSvg source={require("../../assets/learning/home-browse-courses.svg")} /></Pressable>
          <Text style={styles.brandText}>YOUR LEARNING GARDEN</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/tutor")} style={styles.floButton}>
          <Text style={styles.floText}>Flo AI</Text>
        </Pressable>
      </View>

      <Text style={styles.greeting}>Hi, {learnerName}!</Text>
      <Text style={styles.subtitle}>Let’s grow your learning habit this week.</Text>

      {!loading && !error && selection?.available === false &&
        <ContentState title="Selection unavailable" message="Your selected course or learning path is unavailable."
          actionLabel="Choose another path" onAction={() => router.push("/learning-paths")} />}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={garden.green} size="large" />
          <Text style={styles.loadingText}>Loading your learning garden…</Text>
        </View>
      ) : error ? (
        <ContentState title="Content is unavailable" message={error} actionLabel="Try again" onAction={() => void loadData()} />
      ) : courseDetail ? (
        <>
          {selectedPath ? <SecondaryAction label={`Your path: ${selectedPath.title}`} onPress={() => router.push({ pathname: "/learning-paths/[pathId]", params: { pathId: selectedPath.id } } as unknown as Href)} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${courseDetail.title}`} onPress={openCourse} style={styles.courseCard}>
            <View style={styles.courseCopy}>
              <Text style={styles.courseEyebrow}>{courseComplete ? `COURSE COMPLETE · ${courseDetail.level}` : currentUnit ? `UNIT ${String(currentUnit.order).padStart(2, "0")} · ${courseDetail.level}` : `${courseDetail.language} · ${courseDetail.level}`}</Text>
              <Text style={styles.courseTitle} translate={false}>{currentUnit?.title ?? courseDetail.title}</Text>
            </View>
            <View style={styles.mascot} accessibilityLabel={translateCopy("Flo, the Fluora garden mascot", language)}><OriginalSvg source={require("../../assets/learning/home-sprout.svg")} /></View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${currentUnit?.lessons.length ? Math.min(100, Math.round((completedInUnit / currentUnit.lessons.length) * 100)) : 0}%` }]} /></View>
            <Text style={styles.progressCaption}>
              {currentUnit ? `${completedInUnit} of ${currentUnit.lessons.length} lessons complete` : `${courseDetail.units.length} units · ${courseDetail.units.reduce((sum, unit) => sum + unit.lessons.length, 0)} lessons`}
            </Text>
          </Pressable>

          <View style={styles.statsRow}>
            <View style={[styles.statCard, styles.statPeach]}><Text style={styles.statValue}>{homeSummary?.streak ?? 0}</Text><Text style={styles.statLabel}>streak</Text></View>
            <View style={[styles.statCard, styles.statBlue]}><Text style={styles.statValue}>{homeSummary?.wallet.gems ?? 0}</Text><Text style={styles.statLabel}>gems</Text></View>
            <View style={[styles.statCard, styles.statMint]}><Text style={styles.statValue}>{homeSummary?.progress.xp ?? 0}</Text><Text style={styles.statLabel}>XP</Text></View>
          </View>

          <Text style={styles.sectionTitle}>{courseComplete ? "Review your lessons" : "Your next little steps"}</Text>
          <View style={styles.steps}>
            {(currentUnit?.lessons ?? []).slice(0, 3).map((lesson, index) => {
              const complete = completedIds.has(lesson.id);
              const active = lesson.id === nextLesson?.id;
              return (
                <Pressable key={lesson.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: lesson.id } })} style={styles.stepRow}>
                  <View style={[styles.stepMarker, complete && styles.stepComplete, active && styles.stepActive]}>
                    <Text style={[styles.stepNumber, (complete || active) && styles.stepNumberActive]}>{complete ? "✓" : String(index + 1)}</Text>
                  </View>
                  <Text style={styles.stepLabel} translate={false}>{lesson.title}</Text>
                </Pressable>
              );
            })}
            {(currentUnit?.lessons.length ?? 0) < 3 && <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/practice")} style={styles.stepRow}>
              <View style={styles.stepMarker}><Text style={styles.stepNumber}>{(currentUnit?.lessons.length ?? 0) + 1}</Text></View>
              <Text style={styles.stepLabel}>Practice</Text>
            </Pressable>}
          </View>

          <Pressable accessibilityRole="button" accessibilityState={{ expanded: toolsExpanded }} onPress={() => setToolsExpanded(value => !value)} style={styles.toolsToggle}>
            <Text style={styles.toolsToggleText}>More learning tools</Text>
          </Pressable>
          {toolsExpanded && <View style={styles.secondaryActions}>
            <SecondaryAction label="Browse courses" onPress={() => router.push("/courses" as Href)} />
            {isAuthenticated && !selectedPath && selection?.available !== false &&
              <SecondaryAction label="Choose a learning path" onPress={() => router.push("/learning-paths")} />}
            {courseComplete && <SecondaryAction label="Review course" onPress={openCourse} />}
            <SecondaryAction label="Find a lesson" onPress={() => router.push("/lessons/search")} />
            <SecondaryAction label="Compare learning paths" onPress={() => router.push("/learning-paths")} />
            <SecondaryAction label="Study planner" onPress={() => router.push("/planner")} />
            <SecondaryAction label="Mission passport" onPress={() => router.push("/missions/passport")} />
            <SecondaryAction label="Learning insights" onPress={() => router.push("/learning/insights")} />
          </View>}
        </>
      ) : (
        <ContentState title="No courses yet" message="Published courses will appear here when they are available."
          actionLabel="Browse courses" onAction={() => router.push("/courses" as Href)} />
      )}
    </ScreenContainer>
  );
}

function SecondaryAction({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>{label}</Text><Ionicons name="chevron-forward" size={16} color={garden.forest} /></Pressable>;
}

const styles = StyleSheet.create({
  topBar: { alignItems: "center", flexDirection: "row", gap: 8, minHeight: 32, marginBottom: 12 },
  brand: { alignItems: "center", flexDirection: "row", gap: 8, flexShrink: 1 },
  brandText: { color: garden.muted, fontFamily: font.bold, fontSize: 10, lineHeight: 16, width: 210, flexShrink: 1 },
  floButton: { alignItems: "center", backgroundColor: garden.mint, borderRadius: 12, justifyContent: "center", minWidth: 74, paddingHorizontal: 3, paddingVertical: 5 },
  floText: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  greeting: { color: garden.ink, fontFamily: font.heavy, fontSize: 30, lineHeight: 38 },
  subtitle: { color: garden.muted, fontFamily: font.body, fontSize: 14, lineHeight: 22, marginTop: 12, marginBottom: 12 },
  courseCard: { backgroundColor: garden.mint, borderColor: garden.line, borderRadius: 20, borderWidth: 1, minHeight: 176, marginBottom: 12, overflow: "hidden", padding: 20, position: "relative" },
  courseCopy: { maxWidth: "68%", minHeight: 88 },
  courseEyebrow: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  courseTitle: { color: garden.ink, fontFamily: font.heavy, fontSize: 24, lineHeight: 30, marginTop: 6 },
  mascot: { height: 102.9, position: "absolute", right: 6.2, top: 20, width: 107.8 },
  progressTrack: { backgroundColor: "#ffffff", borderRadius: 4, height: 7, marginTop: 7, overflow: "hidden" },
  progressFill: { backgroundColor: garden.green, borderRadius: 4, height: 7 },
  progressCaption: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 16, marginTop: 8 },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  statCard: { alignItems: "center", borderRadius: 18, flex: 1, minHeight: 66, paddingVertical: 8, gap: 2, justifyContent: "center" },
  statPeach: { backgroundColor: "#FFF0EF" },
  statBlue: { backgroundColor: garden.blue },
  statMint: { backgroundColor: "#FFFFFF" },
  statValue: { color: garden.forest, fontFamily: font.heavy, fontSize: 24, lineHeight: 29 },
  statLabel: { color: garden.muted, fontFamily: font.bold, fontSize: 11, lineHeight: 16 },
  sectionTitle: { color: garden.ink, fontFamily: font.heavy, fontSize: 18, lineHeight: 23, marginBottom: 12 },
  steps: { gap: 6 },
  stepRow: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 48, paddingHorizontal: 8 },
  stepMarker: { alignItems: "center", backgroundColor: garden.line, borderRadius: 22, height: 44, justifyContent: "center", width: 44 },
  stepActive: { backgroundColor: garden.green },
  stepComplete: { backgroundColor: garden.green },
  stepNumber: { color: garden.muted, fontFamily: font.heavy, fontSize: 16.5, lineHeight: 22 },
  stepNumberActive: { color: garden.ink },
  stepLabel: { color: garden.ink, flex: 1, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  secondaryActions: { gap: 4, marginTop: 18 },
  toolsToggle: { backgroundColor: garden.blue, borderRadius: 16, minHeight: 40, paddingHorizontal: 14, paddingVertical: 10, alignSelf: "flex-end", marginTop: 12 },
  toolsToggleText: { color: garden.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  secondaryAction: { alignItems: "center", borderBottomColor: garden.line, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", justifyContent: "space-between", minHeight: 48, paddingHorizontal: 4 },
  secondaryActionText: { color: garden.forest, fontFamily: font.bold, fontSize: 14, lineHeight: 20 },
  loading: { alignItems: "center", backgroundColor: garden.mint, borderRadius: 20, justifyContent: "center", minHeight: 176, padding: 24 },
  loadingText: { color: garden.muted, fontFamily: font.body, fontSize: 14, marginTop: 12 },
});
