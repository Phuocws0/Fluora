import type { CourseUnit } from "../../types/learning";

export function coursePathProgress(units: CourseUnit[], completedIds: string[]) {
  const completed = new Set(completedIds);
  const total = units.reduce((sum, unit) => sum + unit.lessons.length, 0);
  const done = units.reduce((sum, unit) => sum + unit.lessons.filter(lesson => completed.has(lesson.id)).length, 0);
  const next = units.find(unit => unit.lessons.some(lesson => !completed.has(lesson.id)));
  return { total, done, complete: total > 0 && done === total, target: next ?? units.find(unit => unit.lessons.length > 0) ?? null, completed };
}

/** Keep the reference's staggered steps; grow each row for actual wrapped text. */
export function coursePathLayout(width: number, labelHeights: number[], textScale = 1) {
  const size = Math.max(56, Math.ceil(25 * textScale + 20));
  const center = width / 2;
  const offsets = [0, 68, -57, -28];
  const labelOffsets = [60, 69, 77, 72];
  const steps = [91, 102, 115, 142];
  let top = 4;
  const nodes = labelHeights.map((height, index) => {
    const slot = index % 4;
    const x = Math.min(width-size/2, Math.max(size/2, center + offsets[slot]));
    const labelTop = top + Math.max(labelOffsets[slot], size + 4);
    const bottom = labelTop + Math.max(height, 22 * textScale);
    const nextTop = Math.max(top + steps[slot], bottom + 12);
    const node = { x, top, cy: top + size/2, size, labelTop, rowHeight: nextTop-top };
    top = nextTop;
    return node;
  });
  let path = nodes.length > 1 ? `M ${nodes[0].x} ${nodes[0].cy}` : "";
  for (let index=1; index<nodes.length; index++) {
    const previous = nodes[index-1], current = nodes[index];
    const bend = (index-1)%2 === 0 ? ((index-1)%4 === 0 ? 102 : 135) : -114;
    const controlX = Math.min(width-size/2, Math.max(size/2, center+bend));
    path += ` C ${controlX} ${previous.cy} ${controlX} ${current.cy} ${current.x} ${current.cy}`;
  }
  const last = nodes[nodes.length-1];
  const height = last ? last.labelTop + Math.max(labelHeights[labelHeights.length-1], 22*textScale) + 19 : 0;
  return { nodes, path, height };
}
