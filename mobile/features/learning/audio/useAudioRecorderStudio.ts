import { AppState } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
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
  recorderStateRef.current = state;
  recordingRef.current = state.isRecording;
  phaseRef.current = phase;

  const stopRecording = useCallback(async (interrupted = false) => {
    if (operation.current || !recorderStateRef.current.isRecording) return null;
    operation.current = true;
    setPhase(interrupted ? "interrupted" : "stopping");
    const run = generation.current;
    try {
      setLastDurationMillis(recorderStateRef.current.durationMillis ?? 0);
      await recorder.stop();
      const uri = recorder.uri;
      await setAudioModeAsync({ allowsRecording: false });
      if (mounted.current && run === generation.current) {
        setRecordingUri(interrupted ? null : uri ?? null);
        setPhase(interrupted ? "interrupted" : uri ? "recorded" : "error");
        setError(interrupted ? "Recording was interrupted. Record again to continue." : uri ? null : "The recording could not be saved. Try recording again.");
      }
      return interrupted ? null : uri ?? null;
    } catch {
      if (mounted.current && run === generation.current) {
        setRecordingUri(null);
        setPhase(interrupted ? "interrupted" : "error");
        setError(interrupted ? "Recording was interrupted. Record again to continue." : "The recording could not be saved. Try recording again.");
      }
      return null;
    } finally {
      operation.current = false;
    }
  }, [recorder]);

  const startRecording = useCallback(async () => {
    if (operation.current) return;
    operation.current = true;
    const run = ++generation.current;
    setError(null);
    setRecordingUri(null);
    setLastDurationMillis(0);
    setPhase("requesting");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (run !== generation.current || !mounted.current) return;
      if (!permission.granted) {
        setPermissionCanAskAgain(permission.canAskAgain);
        setPhase("denied");
        setError(permission.canAskAgain
          ? "Microphone access is needed. Try again to allow recording."
          : "Microphone access is disabled. Open Settings to allow recording.");
        return;
      }
      setPermissionCanAskAgain(true);
      if (run !== generation.current || !mounted.current || AppState.currentState !== "active") return;
      setPhase("preparing");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (run !== generation.current || !mounted.current || AppState.currentState !== "active") {
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      recorder.record();
      setPhase("recording");
    } catch {
      if (run === generation.current && mounted.current) {
        setPhase("error");
        setError("Could not start recording. Check microphone access and retry.");
        await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      }
    } finally {
      operation.current = false;
    }
  }, [recorder]);

  const resetRecording = useCallback(() => {
    generation.current++;
    setRecordingUri(null);
    setLastDurationMillis(0);
    setError(null);
    setPhase("idle");
  }, []);

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener("change", next => {
      if (next !== "active") {
        if (recordingRef.current) {
          generation.current++;
          void stopRecording(true);
        } else if (phaseRef.current === "preparing") {
          generation.current++;
          setPhase("interrupted");
          setError("Recording was interrupted. Return and retry to continue.");
        }
      }
    });
    return () => {
      mounted.current = false;
      generation.current++;
      subscription.remove();
      if (recorderStateRef.current.isRecording) void recorder.stop().catch(() => undefined);
      void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    };
  }, []);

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
