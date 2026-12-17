import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBookingOutboxRunner } from "../src/modules/booking/outbox-runner.js";

describe("booking outbox runner", () => {
  let worker;

  beforeEach(() => {
    vi.useFakeTimers();
    worker = { runOnce: vi.fn().mockResolvedValue(null), abort: vi.fn() };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ["default", undefined, 1000],
    ["custom", 250, 250],
  ])("starts immediately and polls at the %s interval", async (_label, intervalMs, delay) => {
    const runner = createBookingOutboxRunner({ worker, intervalMs });

    runner.start();
    expect(worker.runOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(worker.runOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(worker.runOnce).toHaveBeenCalledTimes(2);

    await runner.stop();
  });

  it("keeps a single polling loop when start is called repeatedly", async () => {
    const runner = createBookingOutboxRunner({ worker, intervalMs: 250 });

    runner.start();
    runner.start();
    expect(worker.runOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(250);
    runner.start();
    await vi.advanceTimersByTimeAsync(250);
    expect(worker.runOnce).toHaveBeenCalledTimes(3);
    await runner.stop();
  });

  it("waits for active work to finish before scheduling the next poll", async () => {
    const job = Promise.withResolvers();
    worker.runOnce.mockReturnValueOnce(job.promise);
    const runner = createBookingOutboxRunner({ worker, intervalMs: 250 });

    runner.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(worker.runOnce).toHaveBeenCalledTimes(1);

    job.resolve();
    await vi.advanceTimersByTimeAsync(249);
    expect(worker.runOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(worker.runOnce).toHaveBeenCalledTimes(2);
    await runner.stop();
  });

  it("cancels the next poll when stop is called", async () => {
    const runner = createBookingOutboxRunner({ worker, intervalMs: 250 });

    runner.start();
    await vi.advanceTimersByTimeAsync(250);
    expect(worker.runOnce).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(1);

    await runner.stop();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(worker.runOnce).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["succeeds", (job) => job.resolve()],
    ["fails", (job) => job.reject(new Error("Work aborted"))],
  ])("waits for active work to settle when the job %s during stop", async (_outcome, settleJob) => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const job = Promise.withResolvers();
    worker.runOnce.mockReturnValueOnce(job.promise);
    const runner = createBookingOutboxRunner({ worker, intervalMs: 250 });
    const onStopped = vi.fn();

    runner.start();
    const stopping = runner.stop().then(onStopped);
    await vi.advanceTimersByTimeAsync(250);
    expect(onStopped).not.toHaveBeenCalled();

    settleJob(job);
    await stopping;
    expect(onStopped).toHaveBeenCalledTimes(1);
    expect(logError).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(worker.runOnce).toHaveBeenCalledTimes(1);
  });

  it("aborts the worker only once when stop is called repeatedly", async () => {
    const runner = createBookingOutboxRunner({ worker });

    runner.start();
    await Promise.all([runner.stop(), runner.stop()]);
    await runner.stop();
    expect(worker.abort).toHaveBeenCalledTimes(1);
  });

  it("rejects any attempt to restart a stopped runner", async () => {
    const runner = createBookingOutboxRunner({ worker });

    runner.start();
    await runner.stop();

    expect(() => runner.start()).toThrow("Cannot restart a stopped booking outbox runner");
    expect(worker.runOnce).toHaveBeenCalledTimes(1);
  });

  it("logs a processing failure and retries at the next interval", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    worker.runOnce.mockRejectedValueOnce(new Error("Processing failed"));
    const runner = createBookingOutboxRunner({ worker, intervalMs: 250 });

    runner.start();
    await vi.advanceTimersByTimeAsync(249);
    expect(logError).toHaveBeenCalledExactlyOnceWith("Booking outbox processing failed");
    expect(worker.runOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(worker.runOnce).toHaveBeenCalledTimes(2);
    await runner.stop();
  });
});
