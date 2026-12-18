import { afterEach, expect, it, vi } from "vitest";
import { startQueueWorker } from "../../../packages/server/queue-worker.js";

afterEach(() => vi.useRealTimers());

it("runs a single job at a time and waits for the current claim on shutdown", async () => {
  vi.useFakeTimers();
  let finish;
  const run = vi.fn(() => new Promise(resolve => { finish = resolve; }));
  const stop = startQueueWorker(run);
  await vi.advanceTimersByTimeAsync(1000);
  expect(run).toHaveBeenCalledTimes(1);
  const stopping = stop();
  finish(true);
  await stopping;
  await vi.advanceTimersByTimeAsync(1000);
  expect(run).toHaveBeenCalledTimes(1);
});
