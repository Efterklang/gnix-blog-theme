// Physics and gesture velocity helpers for Gallery interactions.
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Apple WWDC 2018 progressive boundary resistance.
export function rubberband(overshoot, dimension, constant = 0.55) {
  if (!overshoot || dimension <= 0) return 0;
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

export function rubberbandClamp(value, min, max, dimension, constant = 0.55) {
  if (value < min) return min + rubberband(value - min, dimension, constant);
  if (value > max) return max + rubberband(value - max, dimension, constant);
  return value;
}

// Apple WWDC 2018 exponential-decay momentum projection (velocity in px/s).
export function project(velocity, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

// Sliding-window touch/pointer velocity tracker immune to 120Hz sub-frame spikes and pause-before-lift.
export function createVelocityTracker(windowMs = 90) {
  const samples = [];

  function prune(now) {
    const cutoff = now - windowMs;
    while (samples.length > 2 && samples[0].t < cutoff) samples.shift();
  }

  return {
    reset() {
      samples.length = 0;
    },
    push(x, y, t = performance.now()) {
      const last = samples[samples.length - 1];
      if (last && t - last.t < 1 && last.x === x && last.y === y) return;
      samples.push({ x, y, t });
      prune(t);
    },
    get(now = performance.now()) {
      prune(now);
      if (samples.length < 2) return { vx: 0, vy: 0 };
      const last = samples[samples.length - 1];
      // If pointer sat still for >80ms before release, release velocity is zero.
      if (now - last.t > 80) return { vx: 0, vy: 0 };
      let ref = samples[0];
      for (let i = samples.length - 2; i >= 0; i -= 1) {
        if (last.t - samples[i].t >= 12) {
          ref = samples[i];
          break;
        }
      }
      const dt = last.t - ref.t;
      if (dt < 1) return { vx: 0, vy: 0 };
      const vx = clamp(((last.x - ref.x) / dt) * 1000, -5200, 5200);
      const vy = clamp(((last.y - ref.y) / dt) * 1000, -5200, 5200);
      return { vx, vy };
    },
  };
}

// Unconditionally stable sub-stepped harmonic oscillator parameterized by Apple's (damping, response).
export function stepSpring(pos, vel, target, dt, { damping = 1.0, response = 0.34, epsPos = 0.08, epsVel = 0.8 } = {}) {
  const omega = (2 * Math.PI) / Math.max(0.05, response);
  const k = omega * omega;
  const c = 2 * damping * omega;
  let remaining = Math.min(Math.max(dt, 0), 0.05);
  let p = pos;
  let v = vel;
  while (remaining > 0) {
    const h = remaining > 0.004 ? 0.004 : remaining;
    const acc = -k * (p - target) - c * v;
    v += acc * h;
    p += v * h;
    remaining -= h;
  }
  const settled = Math.abs(target - p) <= epsPos && Math.abs(v) <= epsVel;
  if (settled) return { pos: target, vel: 0, settled: true };
  return { pos: p, vel: v, settled: false };
}

export function createFrameLoop(step) {
  let id = 0;
  let prev = 0;
  const tick = (now) => {
    id = 0;
    const dt = prev ? Math.min(0.05, Math.max(0.001, (now - prev) / 1000)) : 1 / 60;
    prev = now;
    if (step(dt, now) !== false) id = requestAnimationFrame(tick);
  };
  return {
    start() {
      if (id) return;
      prev = performance.now();
      id = requestAnimationFrame(tick);
    },
    stop() {
      if (!id) return;
      cancelAnimationFrame(id);
      id = 0;
      prev = 0;
    },
    isRunning: () => id !== 0,
  };
}
