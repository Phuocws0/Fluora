import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export function useLearningResource<T>(resourceId: string, load: (id: string) => Promise<T>) {
  const [result, setResult] = useState<{ id: string; data: T | null; error: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    try {
      const data = await load(resourceId);
      if (request === requestId.current) setResult({ id: resourceId, data, error: null });
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : "Could not load this learning content.";
      if (request === requestId.current) setResult({ id: resourceId, data: null, error });
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [load, resourceId]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { requestId.current += 1; };
  }, [refresh]));

  const current = result?.id === resourceId ? result : null;
  return { data: current?.data ?? null, loading: loading || !current, error: loading ? null : current?.error ?? null, refresh };
}
