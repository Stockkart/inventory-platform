export interface SaveQueue {
  /** Runs `work` once every earlier save has settled; a failed one does not stop the next. */
  run<T>(work: () => Promise<T>): Promise<T>;
  /**
   * Waits for every save, also those added while waiting. False when one failed during the wait or
   * the last one before it failed; that earlier failure is reported once, so a retry can go on.
   */
  flush(): Promise<boolean>;
}

/** Saves of one bill, one after another, so none is skipped and none overtakes another. */
export function createSaveQueue(): SaveQueue {
  let tail: Promise<void> = Promise.resolve();
  let failures = 0;
  let lastFailed = false;
  return {
    run(work) {
      const result = tail.then(work);
      tail = result.then(
        () => {
          lastFailed = false;
        },
        () => {
          failures += 1;
          lastFailed = true;
        },
      );
      return result;
    },
    async flush() {
      const failuresBefore = failures;
      let settled: Promise<void>;
      do {
        settled = tail;
        await settled;
      } while (settled !== tail);
      const saved = !lastFailed && failures === failuresBefore;
      lastFailed = false;
      return saved;
    },
  };
}
