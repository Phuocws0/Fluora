import { useEffect, useState } from "react";
import { downloadError, downloadSnapshot, initializeDownloads, subscribeDownloads } from "./downloads";
import type { DownloadEntry } from "./offline.storage";

export function useDownloads(owner: string) {
  const [entries, setEntries] = useState<DownloadEntry[]>([]), [error, setError] = useState<string | null>(null), [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const refresh = () => { if (alive) { setEntries(downloadSnapshot(owner)); setError(downloadError(owner)); } };
    setLoading(true); setEntries([]); setError(null);
    const unsubscribe = subscribeDownloads(refresh);
    void initializeDownloads(owner).then(refresh).catch(cause => { if (alive) setError(cause instanceof Error ? cause.message : "Could not open local storage."); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; unsubscribe(); };
  }, [owner]);
  return { entries, error, loading };
}
