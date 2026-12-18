// Each instance owns one queue and schedules the next claim after the current job finishes.
export function startQueueWorker(runNext, { intervalMs = 500, log = console } = {}) {
  let stopped = false;
  let timer;
  let active = Promise.resolve();

  function schedule(delay) {
    if (!stopped) timer = setTimeout(() => {
      active = Promise.resolve().then(runNext).then(
        worked => schedule(worked ? 0 : intervalMs),
        error => {
          log.error({ errorCode: error.code ?? error.name }, "Queue processing failed");
          schedule(intervalMs);
        },
      );
    }, delay);
  }
  schedule(0);

  return async () => {
    stopped = true;
    clearTimeout(timer);
    await active;
  };
}
