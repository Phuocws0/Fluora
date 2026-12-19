import assert from "node:assert/strict";
import test from "node:test";
import { coursePathProgress, coursePathLayout } from "../mobile/features/learning/course-path.ts";

const units = Array.from({length:4}, (_, index) => ({ id: `unit-${index}`, order: index+1, title: `Unit ${index+1}`, lessons: [{id:`lesson-${index}-a`},{id:`lesson-${index}-b`}] }));

test("course path continues the first unfinished unit and ignores other-course/duplicate completions", () => {
  const path=coursePathProgress(units,["other-course","lesson-0-a","lesson-0-b","lesson-1-a","lesson-0-a"]);
  assert.equal(path.total,8); assert.equal(path.done,3); assert.equal(path.target.id,"unit-1"); assert.equal(path.complete,false);
});
test("a complete path offers review without pretending there is unfinished work", () => {
  const path=coursePathProgress(units,units.flatMap(unit=>unit.lessons.map(lesson=>lesson.id)));
  assert.equal(path.complete,true); assert.equal(path.done,8); assert.equal(path.target.id,"unit-0");
});
test("empty curriculum does not claim completion or offer an empty unit", () => {
  assert.equal(coursePathProgress([],[]).target,null);
  const path=coursePathProgress([{...units[0],lessons:[]},units[1]],[]);
  assert.equal(path.target.id,"unit-1"); assert.equal(path.total,2); assert.equal(path.complete,false);
});
test("one unit has no dangling connector; longer paths stay connected across the fourth step", () => {
  assert.equal(coursePathLayout(342,[22]).path,"");
  assert.equal(coursePathLayout(342,[]).height,0);
  const path=coursePathLayout(342,Array(6).fill(22));
  assert.equal((path.path.match(/ C /g)??[]).length,5);
  assert(path.height>path.nodes[5].cy);
});
test("long titles and large text cannot overlap the next unit's touch region", () => {
  const heights=[88,66,110,44,66];
  const layout=coursePathLayout(312,heights,1.56);
  for(let i=0;i<layout.nodes.length;i++){
    const n=layout.nodes[i];
    assert(n.labelTop>=n.top+n.size+4);
    assert(n.x-n.size/2>=0 && n.x+n.size/2<=312);
    if(i+1<layout.nodes.length){assert(n.labelTop+heights[i]+12<=layout.nodes[i+1].top);assert.equal(n.top+n.rowHeight,layout.nodes[i+1].top);}
  }
});
