/** Poll the focused screen and serialize reads within each focus generation. */
export function createRefreshLoop<T>(options: {
  load: () => Promise<T>;
  onValue: (value: T) => void;
  onError: (error: unknown, forbidden: boolean) => void;
  onLoading: (loading: boolean, background: boolean) => void;
  intervalMs?: number;
}) {
  let active = false;
  let disposed = false;
  let blocked = false;
  let generation = 0;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Promise<void> | undefined;
  let queued: Promise<void> | undefined;
  const interval = options.intervalMs ?? 5000;

  function clearTimer() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  function refresh(manual: boolean): Promise<void> {
    if (!active || disposed) return Promise.resolve();
    const ticket = generation;
    if (pending) {
      if (!manual) return pending;
      // A write may have committed after the current GET started. All callers
      // waiting for a fresh read share the same follow-up request.
      queued ??= pending.then(() => {
        if (ticket !== generation) return;
        queued = undefined;
        if (!blocked) return refresh(true);
      });
      return queued;
    }

    if (!manual && blocked) return Promise.resolve();
    if (manual) blocked = false;
    clearTimer();
    pending = Promise.resolve().then(options.load).then(value => {
      if (ticket !== generation) return;
      failures = 0;
      if (!queued) options.onValue(value);
    }).catch(error => {
      if (ticket !== generation) return;
      const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 0;
      blocked = [401, 403, 404].includes(status);
      failures++;
      if (blocked || !queued) options.onError(error, blocked);
    }).finally(() => {
      if (ticket !== generation) return;
      pending = undefined;
      options.onLoading(false, !manual);
      if (!queued && !blocked && interval > 0) {
        const delay = Math.min(60_000, interval * 2 ** Math.min(failures, 4));
        timer = setTimeout(() => void refresh(false), delay);
      }
    });
    options.onLoading(true, !manual);
    return pending;
  }

  function pause() {
    active = false;
    generation++;
    pending = undefined;
    queued = undefined;
    clearTimer();
  }

  return {
    refresh: () => refresh(true),
    reconnect() { if (active && !blocked) void refresh(false); },
    resume() {
      if (active || disposed) return;
      active = true;
      blocked = false;
      void refresh(true);
    },
    pause,
    stop() { disposed = true; pause(); },
  };
}
