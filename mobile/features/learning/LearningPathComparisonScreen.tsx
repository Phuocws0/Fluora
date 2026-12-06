import { LearningText as Text } from "../../components/LearningText";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { ContentState } from "../../components/ContentState";
import { GardenButton, GardenSubtitle, Page } from "../profile/garden-ui";
import { useAuth } from "../auth/AuthContext";
import { useLearningResource } from "./useLearningResource";
import { getLearningPaths, compareLearningPaths, getEnrollments, selectCourse } from "./learning.service";
import type { LearningPath } from "../../types/learning";
import { LocalizedPressable as Pressable } from "../i18n/i18n";

export function LearningPathComparisonScreen() {
  const { pathId } = useLocalSearchParams<{ pathId?: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const enrollment = useLearningResource(token ?? "", getSelectedPath);
  const savingRef = useRef(false);
  const session = useRef(token);
  session.current = token;
  const [saving, setSaving] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<LearningPath | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(pathId ? [pathId] : []);
  const [comparison, setComparison] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void getLearningPaths()
      .then(result => {
        if (!active) return;
        setPaths(result);
        setSelectedIds(ids => ids.filter(id => result.some(path => path.id === id)));
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load learning paths.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retryKey]);

  const togglePath = (pathId: string) => {
    setSelectedIds((current) => {
      if (current.includes(pathId)) return current.filter((id) => id !== pathId);
      return current.length === 2 ? [current[1], pathId] : [...current, pathId];
    });
    setComparison([]);
    setSaveError(null);
  };

  const compare = async () => {
    setComparing(true);
    setSaveError(null);
    setError(null);
    try {
      setComparison(await compareLearningPaths(selectedIds));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not compare learning paths.");
    } finally {
      setComparing(false);
    }
  };

  const choose = async (path: LearningPath) => {
    if (!token) {
      router.push("/(auth)/login");
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(path.id);
    setSaveError(null);
    try {
      await selectCourse(path.course.id, path.id, token);
      if (session.current === token) {
        const syllabus = { pathname: "/learning-paths/[pathId]" as const, params: { pathId: path.id } };
        if (pathId === path.id) router.dismissTo(syllabus);
        else router.replace(syllabus);
      }
    } catch {
      if (session.current === token) setSaveError(path);
    } finally {
      savingRef.current = false;
      setSaving(null);
    }
  };

  const displayedPaths = paths.length === 1 ? paths : comparison;

  return (
    <Page title="Which path fits your week?" eyebrow="STUDY TOOLS" activeTab="Learn">
      <GardenSubtitle>Compare outcomes and workload before choosing.</GardenSubtitle>

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color="#58cc02" /><Text style={styles.loadingText}>Loading paths…</Text></View>
      ) : error && paths.length === 0 ? (
        <ContentState title="Paths are unavailable" message={error} actionLabel="Try again" onAction={() => setRetryKey(value => value + 1)} />
      ) : paths.length === 0 ? (
        <ContentState title="No paths yet" message="Published learning paths will appear here." />
      ) : (
        <>
          {displayedPaths.length > 0 ? (
            <View style={styles.comparison}>
              {displayedPaths.map((path) => (
                <View key={path.id} style={styles.comparisonColumn}>
                  <Text style={styles.pathTitle} translate={false}>{path.title}</Text>
                  <Text style={styles.pathGoal} translate={false}>{path.careerGoal}</Text>
                  <Text style={styles.comparisonItem} translate={false}>{path.targetLanguage} · {path.level}</Text>
                  <Text style={styles.comparisonItem}>{path.estimatedMinutes} min total</Text>
                  {path.estimatedWeeks ? <Text style={styles.comparisonItem}>{path.estimatedWeeks} weeks</Text> : null}
                  <Text style={styles.comparisonHeading}>You will learn to</Text>
                  {path.outcomes.map((outcome) => <Text key={outcome} style={styles.outcome} translate={false}>• {outcome}</Text>)}
                  <Text style={styles.comparisonHeading}>Course</Text>
                  <Text style={styles.comparisonItem} translate={false}>{path.course.title}</Text>
                  <View style={styles.actions}>
                    <GardenButton variant="secondary" label="View syllabus" disabled={!!saving}
                      onPress={() => router.push({ pathname: "/learning-paths/[pathId]", params: { pathId: path.id } })} />
                    <GardenButton label={token && !enrollment.loading && enrollment.data === path.id ? "Selected" : token ? `Choose ${path.title}` : "Sign in to choose a path"}
                      disabled={!!saving || (!!token && !enrollment.loading && enrollment.data === path.id)}
                      loading={saving === path.id} onPress={() => void choose(path)} />
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          {paths.length > 1 && paths.map((path) => {
            const selected = selectedIds.includes(path.id);
            return (
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} key={path.id} disabled={comparing || !!saving} onPress={() => togglePath(path.id)} style={[styles.pathCard, selected && styles.pathSelected]}>
                <View style={styles.pathCopy}>
                  <Text style={styles.pathTitle} translate={false}>{path.title}</Text>
                  <Text style={styles.pathGoal} translate={false}>{path.careerGoal} · {path.level}</Text>
                  <Text style={styles.pathSummary} translate={false}>{path.summary}</Text>
                </View>
                <Text style={[styles.check, selected && styles.checked]}>{selected ? "✓" : "+"}</Text>
              </Pressable>
            );
          })}
          {paths.length > 1 && <Pressable accessibilityRole="button" disabled={selectedIds.length !== 2 || comparing || !!saving} onPress={() => void compare()} style={[styles.compareButton, (selectedIds.length !== 2 || comparing) && styles.disabled]}>
            <Text style={styles.compareButtonText}>{comparing ? "Comparing…" : "Compare selected paths"}</Text>
          </Pressable>}
          {error ? <ContentState title="Comparison failed" message={error} actionLabel="Try again" onAction={() => void compare()} /> : null}
          {saveError && <ContentState title="Could not save your selection." message="Try again to save your selection." actionLabel="Try again" onAction={() => void choose(saveError)} />}
        </>
      )}
    </Page>
  );
}

async function getSelectedPath(token: string) {
  if (!token) return null;
  return (await getEnrollments(token)).find(row => row.selected && row.available)?.pathId ?? null;
}

const styles = StyleSheet.create({
  actions: { gap: 8, marginTop: 12 },
  loading: { alignItems: "center", backgroundColor: "#f5f8f4", borderRadius: 18, padding: 24 },
  loadingText: { fontFamily: "Nunito_400Regular", color: "#65766c", fontSize: 14, marginTop: 10 },
  pathCard: { alignItems: "center", backgroundColor: "#ffffff", borderColor: "#dee8d9", borderRadius: 18, borderWidth: 1, flexDirection: "row", gap: 12, marginBottom: 12, padding: 16 },
  pathSelected: { backgroundColor: "#eaf8de", borderColor: "#58cc02" },
  pathCopy: { flex: 1 },
  pathTitle: { fontFamily: "Nunito_800ExtraBold", color: "#20352b", fontSize: 16, fontWeight: "800" },
  pathGoal: { fontFamily: "Nunito_700Bold", color: "#236c19", fontSize: 12, fontWeight: "700", marginTop: 5 },
  pathSummary: { fontFamily: "Nunito_400Regular", color: "#65766c", fontSize: 13, lineHeight: 19, marginTop: 6 },
  check: { fontFamily: "Nunito_400Regular", alignItems: "center", borderColor: "#a8b5aa", borderRadius: 14, borderWidth: 1, color: "#65766c", fontSize: 18, height: 28, overflow: "hidden", textAlign: "center", textAlignVertical: "center", width: 28 },
  checked: { backgroundColor: "#58cc02", borderColor: "#58cc02", color: "#20352b" },
  compareButton: { alignItems: "center", backgroundColor: "#58cc02", borderRadius: 16, marginTop: 8, padding: 16 },
  disabled: { backgroundColor: "#dfe8dc" },
  compareButtonText: { fontFamily: "Nunito_800ExtraBold", color: "#20352b", fontSize: 14, fontWeight: "800" },
  comparison: { flexDirection: "row", gap: 10, marginTop: 18, marginBottom: 16 },
  comparisonColumn: { backgroundColor: "#f5f8f4", borderRadius: 16, flex: 1, padding: 12 },
  comparisonItem: { fontFamily: "Nunito_400Regular", color: "#52625d", fontSize: 12, lineHeight: 18, marginTop: 7 },
  comparisonHeading: { fontFamily: "Nunito_800ExtraBold", color: "#20352b", fontSize: 12, fontWeight: "800", marginTop: 18 },
  outcome: { fontFamily: "Nunito_400Regular", color: "#52625d", fontSize: 11, lineHeight: 16, marginTop: 6 },
});
