import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { File } from "expo-file-system";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";

export function useAudioRecorderStudio() {
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const generation = useRef(0),
    busy = useRef(false),
    active = useRef(false);
  const files = useRef(new Set<string>());
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const state = useAudioRecorderState(recorder, 100);

  const startRecording = useCallback(async () => {
    if (busy.current || recorder.isRecording) return;
    busy.current = true;
    const run = generation.current;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted)
        throw new Error("Microphone permission was denied.");
      if (!active.current || run !== generation.current) return;
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (!active.current || run !== generation.current) {
        try {
          await recorder.stop();
          const uri = recorder.uri;
          if (uri) {
            const file = new File(uri);
            if (file.exists) file.delete();
          }
        } catch {
          /* A released recorder has no reusable recording. */
        }
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      recorder.record();
      setRecordingUri(null);
    } catch (cause) {
      await setAudioModeAsync({ allowsRecording: false }).catch(
        () => undefined,
      );
      if (active.current && run === generation.current) throw cause;
    } finally {
      busy.current = false;
    }
  }, [recorder]);

  const stopRecording = useCallback(async () => {
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (uri) files.current.add(uri);
      if (active.current) setRecordingUri(uri);
      return uri;
    } finally {
      await setAudioModeAsync({ allowsRecording: false });
    }
  }, [recorder]);

  const cancel = useCallback(() => {
    active.current = false;
    generation.current++;
    void (async () => {
      try {
        if (recorder.isRecording) await recorder.stop();
        const uri = recorder.uri;
        if (uri) files.current.add(uri);
      } catch {
        /* Native recorder may already have been released on unmount. */
      } finally {
        await setAudioModeAsync({ allowsRecording: false }).catch(
          () => undefined,
        );
        for (const uri of files.current) {
          try {
            const file = new File(uri);
            if (file.exists) file.delete();
            files.current.delete(uri);
          } catch {
            /* Remaining cache is managed by the operating system. */
          }
        }
      }
    })();
  }, [recorder]);
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      setRecordingUri(null);
      return cancel;
    }, [cancel]),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        cancel();
        setRecordingUri(null);
      } else active.current = true;
    });
    return () => {
      subscription.remove();
      cancel();
    };
  }, [cancel]);

  return {
    isRecording: state.isRecording,
    recordingUri,
    durationMillis: state.durationMillis,
    meteringLevel:
      state.isRecording && state.metering !== undefined
        ? Math.max(0, Math.min(1, Math.pow(10, state.metering / 20)))
        : 0,
    startRecording,
    stopRecording,
  };
}
