import { addNetworkStateListener } from "expo-network";
import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import { getAccessToken } from "../../services/session";
import { ApiError } from "../../services/api";
import { failure } from "../shared/feature-ui";
import { createRefreshLoop } from "./refresh-loop";

/** Poll only the focused foreground screen. Old room/account generations cannot populate new UI. */
export function useLiveResource<T>(load: () => Promise<T>) {
  const [data,setData] = useState<T|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState<string|null>(null);
  const [lastUpdated,setLastUpdated] = useState<string|null>(null);
  const loop = useRef<ReturnType<typeof createRefreshLoop<T>>|null>(null);
  useFocusEffect(useCallback(() => {
    setData(null); setError(null); setLastUpdated(null);
    const current = createRefreshLoop({
      load: async () => {
        const token = await getAccessToken();
        const value = await load();
        if (token !== await getAccessToken()) throw new ApiError("The account changed. Please reopen this screen.",401,"UNAUTHORIZED");
        return value;
      },
      onValue(value) { setData(value); setError(null); setLastUpdated(new Date().toISOString()); },
      onError(e,forbidden) { if (forbidden) { setData(null); setLastUpdated(null); } setError(failure(e)); },
      onLoading(loading,background) { if (!background) setLoading(loading); },
      intervalMs: 5000,
    });
    loop.current = current;
    if (!AppState.currentState || AppState.currentState === "active") current.resume();
    const subscription = AppState.addEventListener("change", state => { if (state === "active") current.resume(); else current.pause(); });
    const network = addNetworkStateListener(state => { if (state.isConnected) current.reconnect(); });
    return () => { current.stop(); subscription.remove(); network.remove(); if (loop.current === current) loop.current = null; };
  },[load]));
  const refresh = useCallback(async () => { await loop.current?.refresh(); },[]);
  return { data,loading,error,refresh,lastUpdated,polling: true };
}

/** Refresh every loaded page, not just the head, so polling doesn't collapse pagination. */
export function useLivePages<P extends { items: { id: string }[]; nextBefore: string | null }>(load: (cursor?: string | null) => Promise<P>) {
  const pager = useMemo(() => ({ depth: 1 }),[load]);
  const resource = useLiveResource(useCallback(async () => {
    const head = await load();
    let cursor = head.nextBefore;
    const items = new Map(head.items.map(item => [item.id,item]));
    for (let page=1;page<pager.depth && cursor;page++) {
      const next = await load(cursor);
      for (const item of next.items) items.set(item.id,item);
      cursor = next.nextBefore;
    }
    return { ...head, items: [...items.values()] as P["items"], nextBefore: cursor };
  },[load,pager]));
  return { ...resource, loadMore: async () => { pager.depth++; await resource.refresh(); } };
}
