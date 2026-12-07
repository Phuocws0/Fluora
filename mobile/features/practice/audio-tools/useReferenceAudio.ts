import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { referenceClips } from "./reference-assets";

type Options = {language?: string; rate?: number; pauseMs?: number};
type Clip = (typeof referenceClips)[keyof typeof referenceClips];
/** Real PCM references: native transport/status, PCM-measured waveform, no TTS timing estimates. */
export function useReferenceAudio() {
  const player = useAudioPlayer(null, {updateInterval: 100});
  const native = useAudioPlayerStatus(player);
  const [clip, setClip] = useState<Clip | null>(null);
  const [variant, setVariant] = useState<"normal" | "normalFocus" | "pauses" | "pausesFocus">("normal");
  const [clarity, setClarityState] = useState(false);
  const clarityRef = useRef(false), generation = useRef(0), focused = useRef(false);
  const foreground = useRef(AppState.currentState === "active");
  const last = useRef<{text: string; options: Options} | null>(null);
  const [state, setState] = useState("idle"), [error, setError] = useState<string | null>(null);
  const stop = useCallback(() => {
    generation.current++;
    player.pause();
    setState("stopped");
  }, [player]);
  const speak = useCallback((text: string, options: Options = {}) => {
    const run = ++generation.current;
    player.pause();
    setError(null);
    const found = Object.values(referenceClips).find(row => row.text === text);
    if (!found) {
      setError("This reference recording is unavailable. Reload the current tool content.");
      setState("error");
      return;
    }
    last.current = {text, options};
    const key = options.pauseMs ? (clarityRef.current ? "pausesFocus" : "pauses") : (clarityRef.current ? "normalFocus" : "normal");
    setClip(found); setVariant(key); setState("loading");
    void (async () => {
      try {
        await setAudioModeAsync({allowsRecording: false, playsInSilentMode: true});
        if (run !== generation.current || !focused.current || !foreground.current) return;
        player.replace(found.variants[key].asset);
        player.shouldCorrectPitch = true;
        player.setPlaybackRate(options.rate ?? 1);
        player.play();
      } catch (cause) {
        if (run === generation.current) {
          setError(cause instanceof Error ? cause.message : "Reference playback failed. Retry playback.");
          setState("error");
        }
      }
    })();
  }, [player]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; stop(); };
  }, [stop]));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", next => {
      foreground.current = next === "active";
      if (!foreground.current) stop();
    });
    return () => { subscription.remove(); stop(); };
  }, [stop]);
  useEffect(() => {
    if (native.playbackState === "error") {
      setError("Reference audio could not be loaded. Retry playback."); setState("error");
    } else if (native.didJustFinish) setState("completed");
    else if (native.playing) setState("playing");
  }, [native.playbackState, native.didJustFinish, native.playing]);
  useEffect(() => {
    if (state !== "loading") return;
    const run = generation.current;
    const timer = setTimeout(() => {
      if (run === generation.current) {
        player.pause(); setState("error"); setError("Audio did not start. Retry playback.");
      }
    }, 10000);
    return () => clearTimeout(timer);
  }, [state, player]);
  const seek = async (seconds: number) => {
    const run = generation.current;
    if (!native.isLoaded || !Number.isFinite(seconds)) return;
    try { await player.seekTo(Math.max(0, Math.min(native.duration, seconds))); }
    catch { if (run === generation.current) setError("Could not seek. Retry playback."); }
  };
  return {
    speak, stop, error, status: state,
    isSpeaking: native.playing || state === "loading",
    currentTime: native.currentTime, duration: native.isLoaded ? native.duration : 0,
    loaded: native.isLoaded && !!clip, waveform: clip?.variants[variant].waveform ?? [],
    seek,
    pause: () => { generation.current++; player.pause(); setState("paused"); },
    resume: () => {
      if (!focused.current || !foreground.current || !clip) return;
      const playback = last.current;
      const recordedWithPauses = variant === "pauses" || variant === "pausesFocus";
      if (playback && (state === "completed" || recordedWithPauses !== Boolean(playback.options.pauseMs))) {
        speak(playback.text, playback.options);
      } else {
        player.play();
        setState("playing");
      }
    },
    setSentencePauses: (enabled: boolean) => {
      if (last.current) last.current.options.pauseMs = enabled ? 800 : 0;
      stop();
    },
    clarity,
    setClarity: (value: boolean) => {
      clarityRef.current = value; setClarityState(value);
      if (last.current && focused.current && foreground.current) speak(last.current.text, last.current.options);
    },
    changeRate: (value: number) => {
      if (!Number.isFinite(value) || value < 0.5 || value > 2) return;
      if (last.current) last.current.options.rate = value;
      try { player.setPlaybackRate(value); } catch { setError("Could not change speed. Retry playback."); }
    },
  };
}
