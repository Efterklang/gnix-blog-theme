// Bound image downloads and decoding while prioritizing on-screen tiles.
export function createImageQueue({ load, canStart = () => true, priority = () => 0, isPaused = () => false, concurrency = 6 }) {
  const pending = new Set();
  const running = new Map();

  function start(item) {
    pending.delete(item);
    if (running.has(item)) return running.get(item);
    const promise = Promise.resolve().then(() => load(item)).catch(() => {}).finally(() => {
      running.delete(item);
      drain();
    });
    running.set(item, promise);
    return promise;
  }

  function drain() {
    if (isPaused() || running.size >= concurrency || !pending.size) return;
    const ready = [];
    for (const item of pending) {
      if (canStart(item)) ready.push(item);
      else pending.delete(item);
    }
    if (!ready.length) return;
    ready.sort((a, b) => priority(a) - priority(b));
    for (const item of ready) {
      if (running.size >= concurrency) break;
      start(item);
    }
  }

  return {
    enqueue(item) { if (!running.has(item)) pending.add(item); drain(); },
    remove(item) { pending.delete(item); },
    clear() { pending.clear(); },
    resume: drain,
    // A photograph opened explicitly in the viewer takes priority over background work.
    loadNow: start,
  };
}
