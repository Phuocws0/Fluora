import { router, useLocalSearchParams } from "expo-router";
import { Button, Empty, Page, SessionGate } from "../features/shared/feature-ui";
import { TutorWorkspace } from "../features/tutor/TutorScreen";
import { tutorApi } from "../features/tutor/tutor.service";
import { attachedContext } from "../features/tutor/tutor-navigation";

export default function TutorHelp() {
  const { exerciseId, answerId } = useLocalSearchParams<{ exerciseId?: string; answerId?: string }>();
  const context = attachedContext(exerciseId, answerId);
  if (!context) return <Page title="Flo Tutor"><Empty text="Choose an exercise or a submitted answer first." /><Button label="Back" onPress={() => router.back()} /></Page>;
  return <SessionGate onCancel={() => router.back()}>{user =>
    <TutorWorkspace key={JSON.stringify([user.id, context])} service={tutorApi} preview={false}
      entry="composer" initialContext={context} exit={() => router.back()} />
  }</SessionGate>;
}
