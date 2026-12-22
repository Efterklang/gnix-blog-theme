// Pinch & wheel zoom controller for Gallery dual-layer grid zoom and fullscreen viewer zoom/pan.
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function attachGridZoom(host, surface, { isDisabled = () => false, isZooming = () => false, onZoomStart, onZoomScale, onZoomEnd } = {}) {
  if (!host || !surface) return () => {};
  const controller = new AbortController();
  const { signal } = controller;

  let touchPinching = false, touchBaseDist = 0, suppressClickUntil = 0, lastTouchAt = 0;
  let gestureActive = false, gestureBaseScale = 1;
  let wheelActive = false, wheelScale = 1, wheelSettleTimer = 0;
  let pending = null, frame = 0;

  const inside = (e) => isZooming() || surface.contains(e.target);
  const schedule = (scale, x, y) => {
    pending = { scale, x, y };
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (!pending) return; const p = pending; pending = null; onZoomScale?.(p.scale, p.x, p.y); });
  };
  const touchMetrics = ([a, b]) => ({ dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });

  host.addEventListener("touchstart", (e) => {
    lastTouchAt = Date.now();
    if (isDisabled() || e.touches.length < 2 || !inside(e)) return;
    e.preventDefault();
    const m = touchMetrics(e.touches);
    touchPinching = true;
    touchBaseDist = m.dist || 1;
    onZoomStart?.(m.x, m.y);
  }, { passive: false, signal });

  host.addEventListener("touchmove", (e) => {
    if (!touchPinching) return;
    if (e.touches.length < 2 || isDisabled()) { touchPinching = false; pending = null; onZoomEnd?.(); return; }
    e.preventDefault();
    const m = touchMetrics(e.touches);
    if (!touchBaseDist || !m.dist) return;
    suppressClickUntil = Date.now() + 280;
    schedule(m.dist / touchBaseDist, m.x, m.y);
  }, { passive: false, signal });

  const endTouch = (e) => {
    if (!touchPinching || (e.touches && e.touches.length >= 2)) return;
    touchPinching = false; touchBaseDist = 0; pending = null; suppressClickUntil = Date.now() + 240;
    onZoomEnd?.();
  };
  host.addEventListener("touchend", endTouch, { passive: true, signal });
  host.addEventListener("touchcancel", endTouch, { passive: true, signal });
  host.addEventListener("click", (e) => { if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal });
  surface.addEventListener("contextmenu", (e) => {
    if (e.pointerType === "touch" || touchPinching || Date.now() - lastTouchAt < 1500) e.preventDefault();
  }, { signal });

  window.addEventListener("wheel", (e) => {
    if (!e.ctrlKey || isDisabled() || (!wheelActive && !inside(e))) return;
    e.preventDefault();
    if (!wheelActive) { wheelActive = true; wheelScale = 1; onZoomStart?.(e.clientX, e.clientY); }
    wheelScale *= Math.exp(-clamp(e.deltaY, -40, 40) * 0.011);
    schedule(wheelScale, e.clientX, e.clientY);
    clearTimeout(wheelSettleTimer);
    wheelSettleTimer = setTimeout(() => { if (!wheelActive) return; wheelActive = false; wheelScale = 1; pending = null; onZoomEnd?.(); }, 120);
  }, { passive: false, signal });

  window.addEventListener("gesturestart", (e) => {
    if (isDisabled() || touchPinching || !inside(e)) return;
    e.preventDefault();
    gestureActive = true; gestureBaseScale = e.scale || 1;
    onZoomStart?.(e.clientX, e.clientY);
  }, { passive: false, signal });
  window.addEventListener("gesturechange", (e) => {
    if (!gestureActive || touchPinching || isDisabled()) return;
    e.preventDefault();
    schedule((e.scale || 1) / (gestureBaseScale || 1), e.clientX, e.clientY);
  }, { passive: false, signal });
  window.addEventListener("gestureend", (e) => {
    if (!gestureActive) return;
    e.preventDefault();
    gestureActive = false; gestureBaseScale = 1; pending = null;
    onZoomEnd?.();
  }, { passive: false, signal });

  return () => { clearTimeout(wheelSettleTimer); cancelAnimationFrame(frame); controller.abort(); };
}

export function attachViewerZoom(
  viewer,
  stage,
  photoFrame,
  { onZoomChange, onSwipe, onDismiss, onTap, canSwipe, canInspectorGesture, isInspectorOpen, onInspectorDragStart, onInspectorDragMove, onInspectorDragEnd } = {},
) {
  const MIN = 1, MAX = 5, R_MIN = 0.84, R_MAX = 5.6, DOUBLE = 2.5;
  let scale = 1, tx = 0, ty = 0, pinch = null, drag = null, lastTap = null, tapTimer = 0, gestureBase = 1, lastTouchAt = 0;
  const pointers = new Map();

  function clampPan(s, x, y) {
    if (s <= 1.01) return { x: 0, y: 0 };
    const r = stage.getBoundingClientRect();
    const maxX = Math.max(0, ((photoFrame.offsetWidth || r.width) * s - r.width) / 2);
    const maxY = Math.max(0, ((photoFrame.offsetHeight || r.height) * s - r.height) / 2);
    return { x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
  }

  function apply(animate = false, interactive = true) {
    photoFrame.classList.toggle("is-animating", animate && !reducedMotion());
    photoFrame.style.transform = Math.abs(scale - 1) > 0.001 || tx || ty ? `translate3d(${tx}px, ${ty}px, 0) scale(${scale})` : "";
    viewer.classList.toggle("is-zoomed", scale > 1.01);
    onZoomChange?.(scale, interactive);
  }
  photoFrame.addEventListener("transitionend", () => photoFrame.classList.remove("is-animating"));

  function reset(animate = false) {
    clearTimeout(tapTimer);
    tapTimer = 0;
    lastTap = null;
    scale = 1; tx = 0; ty = 0; pinch = null; drag = null; pointers.clear();
    viewer.classList.remove("is-panning", "is-dragging");
    viewer.style.removeProperty("--viewer-drag-alpha");
    apply(animate, animate);
  }

  function zoomTo(target, clientX, clientY, animate = false, rubber = false) {
    const next = clamp(target, rubber ? R_MIN : MIN, rubber ? R_MAX : MAX);
    if (!rubber && next <= 1.02) { scale = 1; tx = 0; ty = 0; return apply(animate); }
    const r = stage.getBoundingClientRect();
    const fx = (clientX ?? r.left + r.width / 2) - (r.left + r.width / 2);
    const fy = (clientY ?? r.top + r.height / 2) - (r.top + r.height / 2);
    const k = next / (scale || 1);
    const p = clampPan(next, fx - (fx - tx) * k, fy - (fy - ty) * k);
    scale = next; tx = p.x; ty = p.y;
    apply(animate);
  }

  const settleBounds = () => { if (scale < 1.04) reset(true); else if (scale > MAX) zoomTo(MAX, undefined, undefined, true, false); };
  const toggleDouble = (x, y) => zoomTo(scale > 1.05 ? 1 : DOUBLE, x, y, true);
  const pairMetrics = () => { const [a, b] = [...pointers.values()]; return { dist: Math.hypot(b.x - a.x, b.y - a.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  stage.addEventListener("touchstart", () => { lastTouchAt = Date.now(); }, { passive: true });
  stage.addEventListener("contextmenu", (e) => {
    if (e.pointerType === "touch" || pinch || Date.now() - lastTouchAt < 1500) e.preventDefault();
  });
  // Stage is a fullscreen lightbox: always prevent native scroll/pull-to-refresh on touchmove
  // so mobile Safari/Chrome never cancel pointermove streams before gesture direction locks.
  stage.addEventListener("touchmove", (e) => {
    if (viewer.open && !e.target.closest?.("a, button")) e.preventDefault();
  }, { passive: false });
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    photoFrame.classList.remove("is-animating");
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    stage.setPointerCapture?.(e.pointerId);
    if (pointers.size === 2) {
      if (drag && (drag.mode === "inspector-open" || drag.mode === "inspector-close")) {
        onInspectorDragEnd?.(0, 0, drag.mode === "inspector-open" ? "open" : "close");
      }
      drag = null;
      const m = pairMetrics(), r = stage.getBoundingClientRect();
      pinch = { ...m, cx: r.left + r.width / 2, cy: r.top + r.height / 2, scale, tx, ty };
      viewer.classList.remove("is-panning", "is-dragging");
      viewer.style.removeProperty("--viewer-drag-alpha");
    } else if (pointers.size === 1) {
      drag = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, lastTime: performance.now(), vx: 0, vy: 0, tx, ty, moved: false, mode: "" };
      if (scale > 1.01) viewer.classList.add("is-panning");
    }
  });

  stage.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    if (pointers.size >= 2 && pinch) {
      const m = pairMetrics(), raw = pinch.scale * (m.dist / pinch.dist);
      const next = raw < MIN ? MIN - (MIN - clamp(raw, R_MIN, MIN)) * 0.45 : raw > MAX ? MAX + (clamp(raw, MAX, R_MAX) - MAX) * 0.45 : raw;
      const k = next / pinch.scale;
      const p = clampPan(next, (m.x - pinch.cx) - ((pinch.x - pinch.cx) - pinch.tx) * k, (m.y - pinch.cy) - ((pinch.y - pinch.cy) - pinch.ty) * k);
      scale = next; tx = p.x; ty = p.y;
      return apply(false);
    }
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
      const mobileInspector = Boolean(canInspectorGesture?.());
      if (scale > 1.01) {
        const p = clampPan(scale, drag.tx + dx, drag.ty + dy);
        tx = p.x; ty = p.y;
        apply(false);
      } else if (drag.type === "touch" || drag.type === "pen" || mobileInspector) {
        if (!drag.mode && Math.hypot(dx, dy) > 6) {
          const inspectorOpened = Boolean(isInspectorOpen?.());
          if (mobileInspector && !inspectorOpened && dy < 0 && -dy > Math.abs(dx) * 1.05) {
            drag.mode = "inspector-open";
            onInspectorDragStart?.("open");
          } else if (mobileInspector && inspectorOpened && dy > 0 && dy > Math.abs(dx) * 1.05) {
            drag.mode = "inspector-close";
            onInspectorDragStart?.("close");
          } else if (drag.type === "touch" && onDismiss && !inspectorOpened && dy > 0 && dy > Math.abs(dx) * 1.25) {
            drag.mode = "dismiss";
          } else if (drag.type === "touch" && onSwipe && Math.abs(dx) > Math.abs(dy) * 1.1) {
            drag.mode = "swipe";
          }
        }
        if (drag.mode === "inspector-open" || drag.mode === "inspector-close") {
          const now = performance.now();
          const stepY = e.clientY - drag.lastY;
          const dt = now - drag.lastTime;
          if (Math.abs(stepY) >= 0.5 && dt > 0) {
            drag.vy = stepY / dt;
            drag.lastY = e.clientY;
            drag.lastTime = now;
          }
          onInspectorDragMove?.(dy, drag.mode === "inspector-open" ? "open" : "close");
        } else if (drag.mode === "dismiss") {
          const now = performance.now();
          const stepY = e.clientY - drag.lastY;
          const dt = now - drag.lastTime;
          if (Math.abs(stepY) >= 0.5 && dt > 0) {
            drag.vy = stepY / dt;
            drag.lastY = e.clientY;
            drag.lastTime = now;
          }
          const pullY = Math.max(0, dy);
          const pullX = dx * 0.35;
          const pullScale = Math.max(0.82, 1 - pullY / 920);
          const alpha = Math.max(0.12, 1 - pullY / 360);
          viewer.classList.add("is-dragging");
          viewer.style.setProperty("--viewer-drag-alpha", String(alpha));
          photoFrame.style.transform = `translate3d(${pullX}px, ${pullY}px, 0) scale(${pullScale})`;
        } else if (drag.mode === "swipe") {
          const now = performance.now();
          const stepX = e.clientX - drag.lastX;
          const dt = now - drag.lastTime;
          if (Math.abs(stepX) >= 0.5 && dt > 0) {
            drag.vx = stepX / dt;
            drag.lastX = e.clientX;
            drag.lastTime = now;
          }
          const dir = dx < 0 ? 1 : -1;
          const allowed = !canSwipe || canSwipe(dir);
          const pullX = allowed ? dx : dx * 0.26;
          photoFrame.style.transform = `translate3d(${pullX}px, 0, 0)`;
        }
      }
    }
  });

  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (stage.hasPointerCapture?.(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) { pinch = null; settleBounds(); }
      drag = null;
      return;
    }
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, isTouch = drag.type === "touch", moved = drag.moved, mode = drag.mode, vx = drag.vx, vy = drag.vy;
      drag = null;
      viewer.classList.remove("is-panning", "is-dragging");
      if (mode === "inspector-open" || mode === "inspector-close") {
        lastTap = null;
        onInspectorDragEnd?.(dy, vy, mode === "inspector-open" ? "open" : "close");
        return;
      }
      if (mode === "dismiss") {
        lastTap = null;
        if (dy > 95 || (dy > 42 && vy > 0.45)) {
          onDismiss?.();
        } else {
          viewer.style.removeProperty("--viewer-drag-alpha");
          apply(true);
        }
        return;
      }
      if (mode === "swipe") {
        lastTap = null;
        const dir = dx < 0 ? 1 : -1;
        const allowed = !canSwipe || canSwipe(dir);
        if (allowed && (Math.abs(dx) > 52 || (Math.abs(dx) > 22 && Math.abs(vx) > 0.35))) {
          onSwipe?.(dir);
        } else {
          apply(true);
        }
        return;
      }
      if (scale <= 1.01 && isTouch && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { onSwipe?.(dx < 0 ? 1 : -1); lastTap = null; return; }
      if (isTouch && !moved && e.type === "pointerup") {
        const now = Date.now();
        if (lastTap && now - lastTap.time < 280 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 28) {
          clearTimeout(tapTimer);
          tapTimer = 0;
          lastTap = null;
          toggleDouble(e.clientX, e.clientY);
        } else {
          lastTap = { time: now, x: e.clientX, y: e.clientY };
          clearTimeout(tapTimer);
          if (isInspectorOpen?.()) {
            lastTap = null;
            onTap?.(e);
          } else if (onTap) {
            tapTimer = setTimeout(() => {
              tapTimer = 0;
              onTap(e);
            }, 240);
          }
        }
      }
    }
  };
  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);
  stage.addEventListener("dblclick", (e) => { if (!e.target.closest("a, button")) { e.preventDefault(); toggleDouble(e.clientX, e.clientY); } });

  viewer.addEventListener("wheel", (e) => {
    if (!viewer.open) return;
    photoFrame.classList.remove("is-animating");
    if (e.ctrlKey) { e.preventDefault(); zoomTo(scale * Math.exp(-clamp(e.deltaY, -40, 40) * 0.015), e.clientX, e.clientY, false); }
    else if (scale > 1.01) { e.preventDefault(); const p = clampPan(scale, tx - e.deltaX, ty - e.deltaY); tx = p.x; ty = p.y; apply(false); }
  }, { passive: false });
  viewer.addEventListener("gesturestart", (e) => { if (viewer.open) { e.preventDefault(); photoFrame.classList.remove("is-animating"); gestureBase = scale; } }, { passive: false });
  viewer.addEventListener("gesturechange", (e) => { if (viewer.open) { e.preventDefault(); if (!pinch) zoomTo(gestureBase * (e.scale || 1), e.clientX, e.clientY, false, true); } }, { passive: false });
  viewer.addEventListener("gestureend", (e) => { if (viewer.open) { e.preventDefault(); settleBounds(); } }, { passive: false });

  return { reset, zoomBy: (f) => zoomTo(scale * f, undefined, undefined, true), getScale: () => scale, reclamp: () => { const p = clampPan(scale, tx, ty); tx = p.x; ty = p.y; apply(false, false); } };
}
