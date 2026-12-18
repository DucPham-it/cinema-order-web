export function createBookingOutboxRunner({
  worker,
  intervalMs = 1000,
}) {
  let running = false;
  let stopped = false;
  let timer = null;
  let inFlight = null;

  async function tick() {
    if (!running) return;

    try {
      inFlight = worker.runOnce();
      await inFlight;
    } catch {
      // Không báo lỗi xử lý khi runner đang dừng.
      if (running) {
        console.error("Booking outbox processing failed");
      }
    } finally {
      inFlight = null;

      if (running) {
        timer = setTimeout(tick, intervalMs);
      }
    }
  }

  function start() {
    if (stopped) {
      throw new Error(
        "Cannot restart a stopped booking outbox runner",
      );
    }

    if (running) return;

    running = true;
    void tick();
  }

  async function stop() {
    running = false;

    clearTimeout(timer);
    timer = null;

    // Cho phép gọi stop nhiều lần nhưng chỉ abort một lần.
    if (!stopped) {
      stopped = true;
      worker.abort();
    }

    // Chờ job hiện tại kết thúc trước khi phía server đóng DB.
    await inFlight?.catch(() => {});
  }

  return { start, stop };
}