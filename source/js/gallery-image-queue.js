// Bound image downloads and decoding while prioritizing on-screen tiles.
export function createImageQueue({ load, canStart = () => true, priority = () => 0, getContext = () => undefined, isPaused = () => false, concurrency = 6 }) {
  const pending = new Set();
  const running = new Map();
  let scheduled = false;

  function scheduleDrain() {
    if (scheduled || isPaused()) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      drain();
    });
  }

  function start(item) {
    pending.delete(item);
    if (running.has(item)) return running.get(item);
    const promise = Promise.resolve().then(() => load(item)).catch(() => {}).finally(() => {
      running.delete(item);
      scheduleDrain();
    });
    running.set(item, promise);
    return promise;
  }

  function drain() {
    if (isPaused() || running.size >= concurrency || !pending.size) return;
    const context = getContext();
    const ready = [];
    for (const item of pending) {
      if (canStart(item, context)) ready.push({ item, rank: priority(item, context) });
      else pending.delete(item);
    }
    if (!ready.length) return;
    ready.sort((a, b) => a.rank - b.rank);
    for (const { item } of ready) {
      if (running.size >= concurrency) break;
      start(item);
    }
  }

  return {
    enqueue(item) { if (!running.has(item)) pending.add(item); scheduleDrain(); },
    remove(item) { pending.delete(item); },
    clear() { pending.clear(); },
    resume: scheduleDrain,
    // A photograph opened explicitly in the viewer takes priority over background work.
    loadNow: start,
  };
}
