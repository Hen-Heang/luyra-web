/**
 * A synchronous "one submit at a time" lock for forms that save money.
 *
 * React state (`pending`) disables a submit button only after the next
 * render, so a fast double-tap or a double Enter can fire two submits — two
 * identical transactions — before it. Keep one lock per form instance (in a
 * ref) and call `tryAcquire()` before saving and `release()` when done.
 */
export interface SubmitLock {
  tryAcquire(): boolean;
  release(): void;
}

export function createSubmitLock(): SubmitLock {
  let held = false;
  return {
    tryAcquire() {
      if (held) return false;
      held = true;
      return true;
    },
    release() {
      held = false;
    },
  };
}
