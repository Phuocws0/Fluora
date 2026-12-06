import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { ContentState } from "../../components/ContentState";
import { useAuth } from "../auth/AuthContext";
import { GardenButton } from "../shared/GardenButton";
import { getEnrollments, selectCourse } from "./learning.service";
import { useLearningResource } from "./useLearningResource";

const loadEnrollments = (token: string) => token ? getEnrollments(token) : Promise.resolve([]);

type SelectionProps = { courseId: string; pathId?: string; defaultPathId?: string; onSaved?: () => void };

export function CourseSelection(props: SelectionProps) {
  const { token } = useAuth();
  return <CourseSelectionContent key={token} {...props} token={token} />;
}

function CourseSelectionContent({ courseId, pathId, defaultPathId, token, onSaved }: SelectionProps & { token: string | null }) {
  const router = useRouter();
  const { data, loading, refresh } = useLearningResource(token ?? "", loadEnrollments);
  const existing = data?.find(row => row.courseId === courseId);
  const selected = existing?.selected && existing.available && (!pathId || existing.pathId === pathId);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const savingRef = useRef(false);

  const choose = async () => {
    if (!token) {
      router.push("/(auth)/login");
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await selectCourse(courseId, pathId ?? (existing?.available ? existing.pathId : undefined) ?? defaultPathId ?? null, token);
      await refresh();
      onSaved?.();
    } catch {
      setFailed(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const prompt = pathId ? "Choose this path" : "Choose this course";
  const guestPrompt = pathId ? "Sign in to choose a path" : "Sign in to choose a course";
  return <View style={{ gap: 8 }}>
    <GardenButton variant="secondary" label={selected ? "Selected" : token ? prompt : guestPrompt}
      disabled={!!token && (loading || !!selected)} loading={saving} onPress={() => void choose()} />
    {failed && <ContentState title="Could not save your selection." message="Try again to save your selection." actionLabel="Try again" onAction={() => void choose()} />}
  </View>;
}
