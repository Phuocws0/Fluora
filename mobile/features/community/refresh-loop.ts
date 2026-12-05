/** A focused resource loop: one request per generation, bounded retry, no stale callbacks. */
export function createRefreshLoop<T>(options: {
  load: () => Promise<T>;
  onValue: (value: T) => void;
  onError: (error: unknown, forbidden: boolean) => void;
  onLoading: (loading: boolean, background: boolean) => void;
  intervalMs?: number;
}) {
  let active = false, disposed = false, blocked = false, generation = 0, failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Promise<void> | undefined;
  const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const forbidden = (e: unknown) => typeof e === "object" && e !== null && "status" in e && [401,403,404].includes(Number(e.status));
  function refresh(manual = true): Promise<void> {
    if (!active || disposed) return Promise.resolve();
    if (pending) return pending;
    if (manual) blocked = false;
    if (blocked) return Promise.resolve();
    clear();
    const ticket = generation;
    options.onLoading(true,!manual);
    // Deferring the load also handles synchronous throws and re-entrant refresh calls.
    const task = Promise.resolve().then(options.load).then(value => {
      if (ticket !== generation || !active || disposed) return;
      failures = 0;
      options.onValue(value);
    }).catch(e => {
      if (ticket !== generation || !active || disposed) return;
      failures++;
      blocked = forbidden(e);
      options.onError(e,blocked);
    }).finally(() => {
      if (ticket !== generation || !active || disposed) return;
      pending = undefined;
      options.onLoading(false,!manual);
      const interval = options.intervalMs ?? 5000;
      if (!blocked && interval > 0) timer = setTimeout(() => void refresh(false), Math.min(60000,interval * 2 ** Math.min(failures,4)));
    });
    pending = task;
    return task;
  }
  return {
    refresh: () => refresh(true),
    reconnect() { if (active && !blocked) void refresh(false); },
    resume() { if (active || disposed) return; active = true; blocked = false; void refresh(); },
    pause() { active = false; generation++; pending = undefined; clear(); },
    stop() { active = false; disposed = true; generation++; pending = undefined; clear(); },
  };
}
