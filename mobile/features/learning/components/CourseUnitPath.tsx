import { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { CourseUnit } from "../../../types/learning";
import { OriginalSvg } from "../../../components/OriginalSvg";
import { LearningText as Text } from "../../../components/LearningText";
import { useAuth } from "../../auth/AuthContext";
import { LocalizedPressable as Pressable, translateCopy, useAppLanguage } from "../../i18n/i18n";
import { lessonTextScale } from "../../profile/learning-preferences";
import { font, garden } from "../../shared/garden-tokens";
import { coursePathLayout } from "../course-path";

export function CourseUnitPath({ units, completed, currentId, progressKnown, openUnit }: {
  units: CourseUnit[];
  completed: Set<string>;
  currentId?: string;
  progressKnown: boolean;
  openUnit: (unit: CourseUnit) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const { settings } = useAuth();
  const { language } = useAppLanguage();
  const [contentWidth, setContentWidth] = useState(width-48);
  const [labelHeights, setLabelHeights] = useState<Record<string, number>>({});
  const scale = Math.max(1, fontScale * lessonTextScale(settings?.textSize));
  const layout = coursePathLayout(contentWidth, units.map(unit => labelHeights[unit.id] ?? 22*scale), scale);
  return <View onLayout={event => setContentWidth(event.nativeEvent.layout.width)} style={{ height: layout.height }}>
    {layout.path ? <Svg pointerEvents="none" accessible={false} width={contentWidth} height={layout.height} style={StyleSheet.absoluteFill}><Path d={layout.path} stroke={garden.line} strokeWidth={10} strokeLinecap="round" fill="none" /></Svg> : null}
    {units.map((unit, index) => {
      const point = layout.nodes[index];
      const current = progressKnown && unit.id === currentId;
      const done = progressKnown && unit.lessons.length > 0 && unit.lessons.every(lesson => completed.has(lesson.id));
      return <Pressable key={unit.id} accessibilityRole="button" accessibilityLabel={`${translateCopy(`Open unit ${unit.order}`, language)}: ${unit.title}`} accessibilityState={{ selected: current, disabled: unit.lessons.length === 0 }} accessibilityHint={done ? "Completed unit. Open to review." : current ? "Continue your next unit." : "Open this unit."} disabled={!unit.lessons.length} onPress={() => openUnit(unit)} style={[styles.row, { top: point.top, height: point.rowHeight }]}>
        <View style={[styles.node, { left: point.x-point.size/2, width: point.size, height: point.size }]}>
          <View accessible={false} style={[styles.art, { transform: [{ scale: point.size/56 }] }]}><OriginalSvg source={current ? require("../../../assets/learning/unit-active.svg") : require("../../../assets/learning/unit-neutral.svg")} /></View>
          <Text translate={false} style={styles.number}>{String(unit.order).padStart(2,"0")}</Text>
          {done && <View accessible={false} style={styles.completed}><Svg width={10} height={9} viewBox="0 0 10 9"><Path d="M1 4.5 L3.5 7 L9 1.5" stroke={garden.canvas} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg></View>}
        </View>
        <Text translate={false} onLayout={event => { const height=event.nativeEvent.layout.height; setLabelHeights(previous => Math.abs((previous[unit.id] ?? 0)-height) < 0.5 ? previous : { ...previous, [unit.id]: height }); }} style={[styles.title, { top: point.labelTop-point.top }]}>{unit.title}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  row: { position: "absolute", left: 0, right: 0 },
  node: { position: "absolute", top: 0, alignItems: "center", justifyContent: "center" },
  art: { position: "absolute", top: 0, left: 0, width: 56, height: 56, transformOrigin: "top left" },
  number: { fontFamily: font.bold, color: garden.forest, fontSize: 18, lineHeight: 25 },
  title: { position: "absolute", left: 0, right: 0, fontFamily: font.bold, color: garden.forest, fontSize: 15, lineHeight: 22 },
  completed: { position: "absolute", right: -1, bottom: -1, width: 19, height: 19, borderRadius: 10, backgroundColor: garden.forest, borderWidth: 2, borderColor: garden.canvas, alignItems: "center", justifyContent: "center" },
});
