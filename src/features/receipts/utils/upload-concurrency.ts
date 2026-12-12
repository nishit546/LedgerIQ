/**
 * Executes an async worker across items with a fixed concurrency bound.
 * Individual worker failures are isolated and do not abort unrelated items.
 */
export async function runWithBoundedConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
  signal?: AbortSignal
): Promise<void> {
  const limit = Math.max(1, Math.floor(concurrency));
  let cursor = 0;

  async function runWorker() {
    while (cursor < items.length) {
      if (signal?.aborted) {
        return;
      }
      const index = cursor;
      cursor += 1;
      try {
        await worker(items[index]);
      } catch {
        // Worker handles per-item error state; continue processing queue.
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => runWorker()
  );
  await Promise.all(workers);
}
