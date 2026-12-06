import { Ionicons } from "@expo/vector-icons";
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

const previews = [
  { language: "Japanese", icon: "leaf-outline", tint: "#fceceb" },
  { language: "Korean", icon: "home-outline", tint: garden.blue },
  { language: "French", icon: "business-outline", tint: garden.mint },
] as const;

export function CourseCatalogScreen() {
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
        {courses?.map(course => <Pressable key={course.id} accessibilityRole="button" onPress={() => openCourse(course.id)}
          style={[styles.card, course.id === english?.id && styles.featured]}>
          <View style={[styles.icon, { backgroundColor: garden.mint }]}><Ionicons name="book-outline" size={28} color={garden.forest} /></View>
          <View style={styles.copy}>
            <Text style={styles.title} translate={false}>{course.title}</Text>
            <Text style={styles.detail}>{course.language} · {course.level}</Text>
            <Text style={styles.detail}>{course.unitCount} units · {course.lessonCount} lessons</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={garden.forest} />
        </Pressable>)}
        {previews.filter(({ language }) => !courses?.some(course => course.language.toLowerCase() === language.toLowerCase())).map(({ language, icon, tint }) =>
          <Pressable key={language} accessibilityRole="button" onPress={() => setPreview(language)} style={styles.card}>
            <View style={[styles.icon, { backgroundColor: tint }]}><Ionicons name={icon} size={28} color={garden.forest} /></View>
            <View style={styles.copy}><Text style={styles.title}>{language}</Text><Text style={styles.detail}>Unavailable in this demo</Text></View>
            <Ionicons name="chevron-forward" size={20} color={garden.forest} />
          </Pressable>)}
      </>}
    <Modal transparent visible={preview !== null} animationType="fade" onRequestClose={dismiss}>
      <View style={styles.backdrop}>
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

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 100, padding: 15, marginBottom: 16, borderRadius: 20, borderWidth: 1, borderColor: garden.line },
  featured: { backgroundColor: garden.mint },
  icon: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1 },
  title: { color: garden.ink, fontFamily: font.heavy, fontSize: 16 },
  detail: { color: garden.muted, fontFamily: font.body, fontSize: 13, marginTop: 3 },
  backdrop: { flex: 1, justifyContent: "center", backgroundColor: garden.ink, padding: 24 },
  dialog: { backgroundColor: garden.canvas, borderRadius: 24, padding: 24, gap: 16 },
  dialogTitle: { color: garden.ink, fontFamily: font.heavy, fontSize: 24, lineHeight: 32 },
  dialogCopy: { color: garden.ink, fontFamily: font.body, fontSize: 16, lineHeight: 24 },
});
