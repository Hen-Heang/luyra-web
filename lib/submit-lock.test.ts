import { describe, expect, it, vi } from "vitest";
import { createSubmitLock } from "@/lib/submit-lock";

// Mirrors how the transaction sheet uses the lock around its save call.
function guardedSubmit(lock: ReturnType<typeof createSubmitLock>, save: () => Promise<void>) {
  return async () => {
    if (!lock.tryAcquire()) return "dropped";
    try {
      await save();
      return "saved";
    } finally {
      lock.release();
    }
  };
}

describe("createSubmitLock", () => {
  it("drops a second submit while the first is still saving (double tap)", async () => {
    let finish: () => void = () => {};
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const submit = guardedSubmit(createSubmitLock(), save);

    const first = submit();
    const second = submit();
    finish();

    await expect(first).resolves.toBe("saved");
    await expect(second).resolves.toBe("dropped");
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("allows a retry after a failed save", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(undefined);
    const submit = guardedSubmit(createSubmitLock(), save);
    await expect(submit()).rejects.toThrow("offline");
    await expect(submit()).resolves.toBe("saved");
    expect(save).toHaveBeenCalledTimes(2);
  });
});
