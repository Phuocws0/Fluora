import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { PreferenceModal as Modal } from "../../components/PreferenceModal";
import { ContentState } from "../../components/ContentState";
import { LearningText as Text } from "../../components/LearningText";
import { LocalizedPressable as Pressable } from "../i18n/i18n";
import { font, garden, GardenButton, GardenSubtitle, Page } from "../profile/garden-ui";
import { getCourses } from "./learning.service";
import { useLearningResource } from "./useLearningResource";
import { OriginalSvg } from "../../components/OriginalSvg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CourseSummary } from "../../types/learning";

const landmarks = {
  english: require("../../assets/learning/landmark-english.svg"),
  japanese: require("../../assets/learning/landmark-japanese.svg"),
  korean: require("../../assets/learning/landmark-korean.svg"),
  french: require("../../assets/learning/landmark-french.svg"),
};

const previews = [
  { language: "Japanese", source: landmarks.japanese, tint: "#fff0ef" },
  { language: "Korean", source: landmarks.korean, tint: garden.blue },
  { language: "French", source: landmarks.french, tint: garden.canvas },
] as const;

export function CourseCatalogScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(null);
  const { data: courses, loading, error, refresh } = useLearningResource("catalog", getCourses);
  const openCourse = (courseId: string) => router.push({ pathname: "/course/[courseId]", params: { courseId } });
  const english = courses?.find(course => course.language.toLowerCase() === "english");
  const dismiss = () => setPreview(null);

  return <Page title="A world of languages" eyebrow="LEARN EVERY DAY" activeTab="Learn"
    action={!loading && english ? { label: "Explore English", onPress: () => openCourse(english.id) } : undefined}>
    <GardenSubtitle>Find your next language course.</GardenSubtitle>
    {loading ? <ActivityIndicator color={garden.forest} accessibilityLabel="Loading learning content…" /> : error ?
      <ContentState title="Content is unavailable" message={error} actionLabel="Try again" onAction={() => void refresh()} /> : <>
        {!courses?.length && <ContentState title="No courses yet" message="Published courses will appear here." />}
        {courses?.filter(course => !english || course.id === english.id).map(course => <CatalogCourseCard key={course.id} course={course} featured={course.id === english?.id} onPress={() => openCourse(course.id)} />)}
        {previews.filter(({ language }) => !courses?.some(course => course.language.toLowerCase() === language.toLowerCase())).map(({ language, source, tint }) =>
          <Pressable key={language} accessibilityRole="button" onPress={() => setPreview(language)} style={styles.card}>
            <View style={[styles.icon, { backgroundColor: tint }]}><OriginalSvg source={source} /></View>
            <View style={styles.copy}><Text style={styles.title}>{language}</Text><Text style={styles.detail}>Unavailable in this demo</Text></View>
            <View style={styles.arrow} accessible={false}><OriginalSvg source={require("../../assets/onboarding/open-card.svg")} /></View>
          </Pressable>)}
        {english && (courses?.length ?? 0) > 1 && <>
          <Text style={styles.moreCourses}>More courses</Text>
          {courses?.filter(course => course.id !== english.id).map(course => <CatalogCourseCard key={course.id} course={course} onPress={() => openCourse(course.id)} />)}
        </>}
      </>}
    <Modal transparent statusBarTranslucent navigationBarTranslucent visible={preview !== null} animationType="fade" onRequestClose={dismiss}>
      <View style={[styles.backdrop, { paddingBottom: 24 + insets.bottom }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss preview" style={StyleSheet.absoluteFill} onPress={dismiss} />
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.dialogTitle}>{preview} preview</Text>
          <Text style={styles.dialogCopy}>{`This demo includes English lessons. ${preview} lessons are not available in this demo.`}</Text>
          <GardenButton label="Back to courses" variant="secondary" onPress={dismiss} />
        </View>
      </View>
    </Modal>
  </Page>;
}

function CatalogCourseCard({ course, featured = false, onPress }: { course: CourseSummary; featured?: boolean; onPress: () => void }) {
  const landmark = landmarks[course.language.toLowerCase() as keyof typeof landmarks];
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.card, featured && styles.featured]}>
    <View style={[styles.icon, { backgroundColor: garden.mint }]}>{landmark ? <OriginalSvg source={landmark} /> : <Text style={styles.title} translate={false}>{course.language.slice(0, 1)}</Text>}</View>
    <View style={styles.copy}>
      <Text style={styles.title} translate={featured}>{featured ? course.language : course.title}</Text>
      <Text style={styles.detail}><Text translate={false}>{course.level}{" · "}</Text><Text>{`${course.lessonCount} lessons`}</Text></Text>
    </View>
    <View style={styles.arrow} accessible={false}><OriginalSvg source={require("../../assets/onboarding/open-card.svg")} /></View>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", minHeight: 100, paddingLeft: 100, paddingRight: 40, paddingVertical: 14, marginBottom: 16, borderRadius: 20, borderWidth: 1, borderColor: garden.line, backgroundColor: garden.canvas, boxShadow: "0px 5px 8px rgba(35, 108, 25, 0.06)" },
  featured: { backgroundColor: garden.mint },
  icon: { position: "absolute", top: 18, left: 16, width: 64, height: 64, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  arrow: { position: "absolute", top: 39, right: 19 },
  copy: { flex: 1 },
  title: { color: garden.ink, fontFamily: font.bold, fontSize: 17, lineHeight: 24 },
  detail: { color: garden.muted, fontFamily: font.body, fontSize: 14, lineHeight: 20, marginTop: 6 },
  moreCourses: { color: garden.ink, fontFamily: font.bold, fontSize: 18, lineHeight: 25, marginVertical: 12 },
  backdrop: { flex: 1, justifyContent: "center", backgroundColor: "rgba(32,53,43,0.28)", padding: 24 },
  dialog: { backgroundColor: garden.canvas, borderRadius: 24, padding: 24, gap: 16, width: "100%", maxWidth: 342, alignSelf: "center" },
  dialogTitle: { color: garden.ink, fontFamily: font.heavy, fontSize: 24, lineHeight: 32, marginBottom: -8 },
  dialogCopy: { color: garden.ink, fontFamily: font.body, fontSize: 16, lineHeight: 24 },
});
