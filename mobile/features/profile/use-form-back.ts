import { useCallback } from "react";
import { BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { LocalizedAlert as Alert } from "../i18n/i18n";

export function useFormBack(dirty: boolean, busy: boolean, leave: () => void = router.back) {
  const back = useCallback(() => {
    if (busy) return;
    if (!dirty) return leave();
    Alert.alert("Discard changes?", "Your unsaved changes will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: leave },
    ]);
  }, [dirty, busy, leave]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!dirty && !busy && leave === router.back) return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, dirty, busy, leave]));
  return back;
}
