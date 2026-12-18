import { AppState } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { File } from "expo-file-system";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";

export type RecorderPhase = "idle" | "requesting" | "preparing" | "recording" | "stopping" | "recorded" | "denied" | "interrupted" | "error";

export function useAudioRecorderStudio() {
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastDurationMillis, setLastDurationMillis] = useState(0);
  const [permissionCanAskAgain, setPermissionCanAskAgain] = useState(true);
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 100);
  const generation = useRef(0);
  const operation = useRef(false);
  const mounted = useRef(true);
  const recorderStateRef = useRef(state);
  const recordingRef = useRef(state.isRecording);
  const phaseRef = useRef(phase);
  const active = useRef(false);
  const files = useRef(new Set<string>());
  recorderStateRef.current = state;
  recordingRef.current = state.isRecording;
  phaseRef.current = phase;
  const updatePhase = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const stopRecording = useCallback(async (interrupted = false) => {
    if (operation.current || !recorderStateRef.current.isRecording) return null;
    operation.current = true;
    updatePhase(interrupted ? "interrupted" : "stopping");
    const run = generation.current;
    try {
      setLastDurationMillis(recorderStateRef.current.durationMillis ?? 0);
      await recorder.stop();
      const uri = recorder.uri;
      await setAudioModeAsync({ allowsRecording: false });
      if (mounted.current && run === generation.current) {
        setRecordingUri(interrupted ? null : uri ?? null);
        updatePhase(interrupted ? "interrupted" : uri ? "recorded" : "error");
        setError(interrupted ? "Recording was interrupted. Record again to continue." : uri ? null : "The recording could not be saved. Try recording again.");
      }
      return interrupted ? null : uri ?? null;
    } catch {
      if (mounted.current && run === generation.current) {
        setRecordingUri(null);
        updatePhase(interrupted ? "interrupted" : "error");
        setError(interrupted ? "Recording was interrupted. Record again to continue." : "The recording could not be saved. Try recording again.");
      }
      return null;
    } finally {
      operation.current = false;
    }
  }, [recorder, updatePhase]);

  const startRecording = useCallback(async () => {
    if (operation.current) return;
    operation.current = true;
    const run = ++generation.current;
    setError(null);
    setRecordingUri(null);
    setLastDurationMillis(0);
    updatePhase("requesting");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (run !== generation.current || !mounted.current) return;
      if (!permission.granted) {
        setPermissionCanAskAgain(permission.canAskAgain);
        updatePhase("denied");
        setError(permission.canAskAgain
          ? "Microphone access is needed. Try again to allow recording."
          : "Microphone access is disabled. Open Settings to allow recording.");
        throw new Error("Microphone permission was denied.");
      }
      setPermissionCanAskAgain(true);
      // Android's permission dialog can temporarily pause the activity. Wait for
      // its return without treating that dialog as a discarded recording session.
      if (!active.current) await new Promise<void>(resolve => {
        const subscription = AppState.addEventListener("change", next => {
          if (next === "active") { clearTimeout(timeout); subscription.remove(); resolve(); }
        });
        const timeout = setTimeout(() => { subscription.remove(); resolve(); }, 500);
      });
      if (run !== generation.current || !mounted.current) return;
      if (!active.current) { updatePhase("idle"); return; }
      updatePhase("preparing");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (run !== generation.current || !mounted.current || !active.current) {
        try {
          await recorder.stop();
          const uri = recorder.uri;
          if (uri) {
            const file = new File(uri);
            if (file.exists) file.delete();
          }
        } catch {
          // The native recorder may have been released while leaving the screen.
        }
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      recorder.record();
      updatePhase("recording");
    } catch (cause) {
      if (run === generation.current && mounted.current) {
        if (!(cause instanceof Error && cause.message.includes("permission was denied"))) {
          updatePhase("error");
          setError("Could not start recording. Check microphone access and retry.");
        }
        await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      }
      if (cause instanceof Error && cause.message.includes("permission was denied")) throw cause;
    } finally {
      operation.current = false;
    }
  }, [recorder, updatePhase]);

  const cancel = useCallback(() => {
    active.current = false;
    generation.current++;
    if (recordingRef.current || phaseRef.current === "preparing") {
      updatePhase("interrupted");
      setError("Recording was interrupted. Return and retry to continue.");
    }
    setRecordingUri(null);
    void (async () => {
      try {
        if (recorderStateRef.current.isRecording) await recorder.stop();
        const uri = recorder.uri;
        if (uri) {
          const file = new File(uri);
          if (file.exists) file.delete();
        }
      } catch {
        // The native recorder may already be released.
      } finally {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      }
    })();
  }, [recorder, updatePhase]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    setRecordingUri(null);
    return cancel;
  }, [cancel]));

  const resetRecording = useCallback(() => {
    generation.current++;
    setRecordingUri(null);
    setLastDurationMillis(0);
    setError(null);
    updatePhase("idle");
  }, [updatePhase]);

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener("change", next => {
      if (next !== "active") {
        if (phaseRef.current === "requesting") active.current = false;
        else cancel();
      } else active.current = true;
    });
    return () => {
      mounted.current = false;
      generation.current++;
      subscription.remove();
      cancel();
    };
  }, [cancel]);

  return {
    isRecording: state.isRecording,
    recordingUri,
    durationMillis: state.durationMillis,
    lastDurationMillis,
    permissionCanAskAgain,
    phase,
    error,
    meteringLevel: state.isRecording && state.metering !== undefined ? Math.max(0, Math.min(1, Math.pow(10, state.metering / 20))) : 0,
    startRecording,
    stopRecording: () => stopRecording(false),
    resetRecording,
  };
}
