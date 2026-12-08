export function lessonTextScale(size: string | undefined): number {
  return size === "extra_large" ? 1.4 : size === "large" ? 1.2 : 1;
}

/** Background time and an open reminder do not count as foreground study time. */
export function addStudyTime(elapsedMs: number, deltaMs: number, active: boolean, reminding: boolean): number {
  return active && !reminding ? elapsedMs + Math.max(0, deltaMs) : elapsedMs;
}

export function breakIsDue(elapsedMs: number, intervalMinutes: number | null | undefined): boolean {
  return typeof intervalMinutes === "number" && intervalMinutes >= 5 && elapsedMs >= intervalMinutes * 60000;
}

export function createBreakClock() {
  const listeners = new Set<() => void>();
  let owner = "", interval = 0, elapsed = 0, last = 0, active = false, seconds = 0;
  const publish = () => {
    const remaining = Math.max(0, Math.ceil((interval * 60000 - elapsed) / 1000));
    if (remaining === seconds) return;
    seconds = remaining;
    listeners.forEach(listener => listener());
  };
  return {
    start(userId: string, minutes: number, foreground: boolean, now: number) {
      owner = userId; interval = minutes; elapsed = 0; active = foreground; last = now;
      publish();
    },
    advance(now: number, foreground: boolean) {
      elapsed = addStudyTime(elapsed, now - last, active, seconds === 0);
      last = now; active = foreground;
      publish();
      return interval > 0 && seconds === 0;
    },
    remaining(userId: string, minutes: number) {
      return owner === userId && interval === minutes ? seconds : minutes * 60;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export const breakClock = createBreakClock();

/** A bundled or downloaded prompt is already local and costs no network data. */
export function lessonAudioSource(source: string | null, lowBandwidth: boolean | undefined, requested: string | null) {
  if (source && lowBandwidth && /^https?:\/\//i.test(source) && source !== requested) return null;
  return source;
}
