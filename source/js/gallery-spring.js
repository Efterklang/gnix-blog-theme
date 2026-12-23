// Physics, gesture velocity, and pre-blurred ambient helpers for Gallery interactions.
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

// Pre-blur ThumbHash placeholders on a tiny 32x32 canvas once and cache the result.
// Eliminates fullscreen CSS `filter: blur(60px)` GPU fill-rate cost during viewer gestures.
const ambientBackdropCache = new Map();
let ambientScratchCanvas = null;
let ambientScratchCtx = null;

function boxBlurPass(src, dst, w, h, radius, horizontal) {
  const span = radius * 2 + 1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = -radius; k <= radius; k += 1) {
        const sx = horizontal ? clamp(x + k, 0, w - 1) : x;
        const sy = horizontal ? y : clamp(y + k, 0, h - 1);
        const idx = (sy * w + sx) * 4;
        r += src[idx];
        g += src[idx + 1];
        b += src[idx + 2];
        a += src[idx + 3];
      }
      const out = (y * w + x) * 4;
      dst[out] = (r / span) | 0;
      dst[out + 1] = (g / span) | 0;
      dst[out + 2] = (b / span) | 0;
      dst[out + 3] = (a / span) | 0;
    }
  }
}

export function getAmbientBackdrop(placeholder) {
  if (!placeholder) return Promise.resolve({ color: "", blurUrl: "" });
  const cached = ambientBackdropCache.get(placeholder);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        const SIZE = 32;
        if (!ambientScratchCanvas) {
          ambientScratchCanvas = document.createElement("canvas");
          ambientScratchCanvas.width = SIZE;
          ambientScratchCanvas.height = SIZE;
          ambientScratchCtx = ambientScratchCanvas.getContext("2d", { willReadFrequently: true });
        }
        if (!ambientScratchCtx) return resolve({ color: "", blurUrl: "" });
        ambientScratchCtx.clearRect(0, 0, SIZE, SIZE);
        ambientScratchCtx.drawImage(img, 0, 0, SIZE, SIZE);
        const imgData = ambientScratchCtx.getImageData(0, 0, SIZE, SIZE);
        const data = imgData.data;

        // 1. Weighted dominant ambient color (subsample stride 4 for speed).
        let r = 0, g = 0, b = 0, total = 0;
        for (let i = 0; i < data.length; i += 16) {
          if (data[i + 3] < 128) continue;
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const chroma = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
          const lum = 0.299 * pr + 0.587 * pg + 0.114 * pb;
          const midWeight = 1 - Math.abs(lum - 128) / 170;
          const w = (0.35 + chroma / 110) * Math.max(0.25, midWeight);
          r += pr * w;
          g += pg * w;
          b += pb * w;
          total += w;
        }
        const color = total > 0 ? `rgb(${Math.round(r / total)} ${Math.round(g / total)} ${Math.round(b / total)})` : "";

        // 2. Two-pass separable box blur on 32x32 buffer (~0.08ms) => smooth GPU-free ambient texture.
        const tmp = new Uint8ClampedArray(data.length);
        boxBlurPass(data, tmp, SIZE, SIZE, 4, true);
        boxBlurPass(tmp, data, SIZE, SIZE, 4, false);
        boxBlurPass(data, tmp, SIZE, SIZE, 3, true);
        boxBlurPass(tmp, data, SIZE, SIZE, 3, false);
        ambientScratchCtx.putImageData(imgData, 0, 0);
        const blurUrl = ambientScratchCanvas.toDataURL("image/png");

        const entry = { color, blurUrl };
        if (ambientBackdropCache.size > 120) {
          const firstKey = ambientBackdropCache.keys().next().value;
          ambientBackdropCache.delete(firstKey);
        }
        ambientBackdropCache.set(placeholder, entry);
        resolve(entry);
      } catch {
        resolve({ color: "", blurUrl: "" });
      }
    };
    img.onerror = () => resolve({ color: "", blurUrl: "" });
    img.src = placeholder;
  });
}
