import { useCallback, useEffect, useRef, useState } from "react";
import * as Speech from "expo-speech";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

export type SpeechStatus =
  | "idle"
  | "preparing"
  | "speaking"
  | "waiting"
  | "completed"
  | "stopped"
  | "error";

export function useSpeechPrompt() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [wordRange, setWordRange] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const speak = useCallback(
    (
      text: string,
      options?: { language?: string; rate?: number; pauseMs?: number },
    ) => {
      const run = ++generation.current;
      clearTimer();
      const segments = options?.pauseMs
        ? text.split(/(?<=[.!?])\s+/).filter(Boolean)
        : [text];
      setIsSpeaking(true);
      setStatus("preparing");
      setError(null);
      setWordRange(null);
      let segmentOffset = 0;
      const fail = () => {
        if (run === generation.current) {
          setIsSpeaking(false);
          setStatus("error");
          setError(
            "Could not play the device voice. Check your text-to-speech settings and try again.",
          );
        }
      };
      const play = (index: number) => {
        if (run !== generation.current) return;
        if (!segments[index]) {
          setIsSpeaking(false);
          setStatus("completed");
          return;
        }
        segmentOffset = text.indexOf(segments[index], segmentOffset);
        const offset = segmentOffset;
        try {
          Speech.speak(segments[index], {
            language: options?.language ?? "en",
            rate: options?.rate ?? 0.9,
            onStart: () => {
              if (run === generation.current) setStatus("speaking");
            },
            onBoundary: (event: { charIndex: number; charLength: number }) => {
              if (
                run !== generation.current ||
                !Number.isFinite(event.charIndex)
              )
                return;
              setWordRange({
                start: offset + event.charIndex,
                end: offset + event.charIndex + Math.max(1, event.charLength),
              });
            },
            onDone: () => {
              if (run !== generation.current) return;
              segmentOffset = offset + segments[index].length;
              if (index + 1 < segments.length) {
                setStatus("waiting");
                timer.current = setTimeout(
                  () => play(index + 1),
                  options?.pauseMs ?? 0,
                );
              } else {
                setIsSpeaking(false);
                setStatus("completed");
              }
            },
            onStopped: () => {
              if (run === generation.current) {
                setIsSpeaking(false);
                setStatus("stopped");
              }
            },
            onError: fail,
          });
        } catch {
          fail();
        }
      };
      void Speech.stop()
        .then(() => play(0))
        .catch(fail);
    },
    [],
  );
  const stop = useCallback(() => {
    generation.current++;
    clearTimer();
    void Speech.stop().catch(() => undefined);
    setIsSpeaking(false);
    setStatus("stopped");
    setWordRange(null);
  }, []);
  useFocusEffect(
    useCallback(
      () => () => {
        stop();
      },
      [stop],
    ),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") stop();
    });
    return () => {
      subscription.remove();
      generation.current++;
      clearTimer();
      void Speech.stop().catch(() => undefined);
    };
  }, [stop]);
  return { speak, stop, isSpeaking, status, error, wordRange };
}
