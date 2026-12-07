import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import * as Speech from "expo-speech";

export function useSpeechPrompt() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState("");
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  const speak = useCallback((text: string, options?: { language?: string; rate?: number; pauseMs?: number }) => {
    const run = ++generation.current;
    clearTimer();
    setSpeechError("");
    const unavailable = () => {
      if (run !== generation.current) return;
      setIsSpeaking(false);
      setSpeechError("Read aloud is unavailable. Check your device voice settings and try again.");
    };
    const segments = options?.pauseMs ? text.split(/(?<=[.!?])\s+/).filter(Boolean) : [text];
    setIsSpeaking(true);
    const play = (index: number) => {
      if (run !== generation.current) return;
      if (!segments[index]) { setIsSpeaking(false); return; }
      Speech.speak(segments[index], {
        language: options?.language ?? "en", rate: options?.rate ?? 0.9,
        onDone: () => {
          if (run !== generation.current) return;
          if (index + 1 < segments.length) timer.current = setTimeout(() => play(index + 1), options?.pauseMs ?? 0);
          else setIsSpeaking(false);
        },
        onStopped: () => { if (run === generation.current) setIsSpeaking(false); },
        onError: unavailable,
      });
    };
    void Speech.stop().then(() => play(0)).catch(unavailable);
  }, []);
  const stop = useCallback(() => {
    generation.current++; clearTimer(); void Speech.stop().catch(() => {}); setIsSpeaking(false);
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") stop(); });
    return () => { subscription.remove(); generation.current++; clearTimer(); void Speech.stop().catch(() => {}); };
  }, [stop]);
  return { speak, stop, isSpeaking, speechError };
}
