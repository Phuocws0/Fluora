import { useCallback, useState } from "react";
import { BackHandler } from "react-native";
import { router, useFocusEffect, usePreventRemove } from "expo-router";
import { LocalizedAlert as Alert } from "../i18n/i18n";

export function useFormBack(dirty: boolean, busy: boolean, leave: () => void = router.back) {
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(!leaving && (dirty || busy), ({ repeat }) => {
    if (busy) return;
    Alert.alert("Discard changes?", "Your unsaved changes will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => { setLeaving(true); repeat(); } },
    ]);
  });
  const back = useCallback(() => {
    if (!busy) leave();
  }, [busy, leave]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (leave === router.back && !busy) return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, busy, leave]));
  return back;
}
