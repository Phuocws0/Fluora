import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

/** Stop local audio when its route blurs or the app leaves the foreground. */
export function useStopOnInactive(stop: () => void) {
  const stopRef = useRef(stop);
  stopRef.current = stop;

  useFocusEffect(useCallback(() => () => stopRef.current(), []));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") stopRef.current();
    });
    return () => subscription.remove();
  }, []);
}
