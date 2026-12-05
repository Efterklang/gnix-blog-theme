// Continuous rAF-coalesced pinch gesture controller for OneDrive-style
// dual-layer crossfade-scale grid zooming, plus single-photo lightbox zoom/pan.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function attachGridZoom(host, surface, { isDisabled = () => false, isZooming = () => false, onZoomStart, onZoomScale, onZoomEnd } = {}) {
  if (!host || !surface) return () => {};
  const controller = new AbortController();
  const { signal } = controller;

  let touchPinching = false;
  let touchBaseDist = 0;
  let suppressClickUntil = 0;
  let gestureActive = false;
  let gestureBaseScale = 1;
  let wheelActive = false;
  let wheelScale = 1;
  let wheelSettleTimer = 0;
  let pending = null;
  let frame = 0;

  function insideTarget(event) {
    return isZooming() || surface.contains(event.target);
  }

  function flush() {
    frame = 0;
    if (!pending) return;
    const { scale, x, y } = pending;
    pending = null;
    onZoomScale?.(scale, x, y);
  }

  function scheduleScale(scale, x, y) {
    pending = { scale, x, y };
    if (!frame) frame = requestAnimationFrame(flush);
  }

  function touchMetrics(touches) {
    const [a, b] = [touches[0], touches[1]];
    return {
      dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    };
  }

  host.addEventListener("touchstart", (event) => {
    if (isDisabled() || event.touches.length < 2 || !insideTarget(event)) return;
    event.preventDefault();
    const m = touchMetrics(event.touches);
    touchPinching = true;
    touchBaseDist = m.dist || 1;
    onZoomStart?.(m.x, m.y);
  }, { passive: false, signal });

  host.addEventListener("touchmove", (event) => {
    if (!touchPinching) return;
    if (event.touches.length < 2 || isDisabled()) {
      touchPinching = false;
      pending = null;
      onZoomEnd?.();
      return;
    }
    event.preventDefault();
    const m = touchMetrics(event.touches);
    if (!touchBaseDist || !m.dist) return;
    suppressClickUntil = Date.now() + 280;
    scheduleScale(m.dist / touchBaseDist, m.x, m.y);
  }, { passive: false, signal });

  function endTouchPinch(event) {
    if (!touchPinching) return;
    if (event.touches && event.touches.length >= 2) return;
    touchPinching = false;
    touchBaseDist = 0;
    pending = null;
    suppressClickUntil = Date.now() + 240;
    onZoomEnd?.();
  }
  host.addEventListener("touchend", endTouchPinch, { passive: true, signal });
  host.addEventListener("touchcancel", endTouchPinch, { passive: true, signal });

  host.addEventListener("click", (event) => {
    if (Date.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });

  // Trackpad pinch & Ctrl+Wheel on Chromium/Edge/Firefox. Listen on window so
  // pinch never drops or falls through to browser page zoom even if cursor drifts.
  window.addEventListener("wheel", (event) => {
    if (!event.ctrlKey || isDisabled()) return;
    if (!wheelActive && !insideTarget(event)) return;
    event.preventDefault();
    if (!wheelActive) {
      wheelActive = true;
      wheelScale = 1;
      onZoomStart?.(event.clientX, event.clientY);
    }
    const dy = clamp(event.deltaY, -40, 40);
    wheelScale *= Math.exp(-dy * 0.011);
    scheduleScale(wheelScale, event.clientX, event.clientY);
    clearTimeout(wheelSettleTimer);
    wheelSettleTimer = setTimeout(() => {
      if (!wheelActive) return;
      wheelActive = false;
      wheelScale = 1;
      pending = null;
      onZoomEnd?.();
    }, 120);
  }, { passive: false, signal });

  // Safari trackpad pinch (and prevent Safari iOS native page zoom).
  window.addEventListener("gesturestart", (event) => {
    if (isDisabled() || touchPinching || !insideTarget(event)) return;
    event.preventDefault();
    gestureActive = true;
    gestureBaseScale = event.scale || 1;
    onZoomStart?.(event.clientX, event.clientY);
  }, { passive: false, signal });

  window.addEventListener("gesturechange", (event) => {
    if (!gestureActive || touchPinching || isDisabled()) return;
    event.preventDefault();
    scheduleScale((event.scale || 1) / (gestureBaseScale || 1), event.clientX, event.clientY);
  }, { passive: false, signal });

  window.addEventListener("gestureend", (event) => {
    if (!gestureActive) return;
    event.preventDefault();
    gestureActive = false;
    gestureBaseScale = 1;
    pending = null;
    onZoomEnd?.();
  }, { passive: false, signal });

  return () => {
    clearTimeout(wheelSettleTimer);
    cancelAnimationFrame(frame);
    controller.abort();
  };
}

export function attachViewerZoom(viewer, stage, photoFrame, { onZoomChange, onSwipe } = {}) {
  const MIN_SCALE = 1;
  const MAX_SCALE = 5;
  const RUBBER_MIN = 0.84;
  const RUBBER_MAX = 5.6;
  const DOUBLE_TAP_SCALE = 2.5;

  let scale = 1;
  let tx = 0;
  let ty = 0;
  const pointers = new Map();
  let pinchStart = null;
  let dragStart = null;
  let lastTap = null;
  let gestureStartScale = 1;

  function clampPan(nextScale, x, y) {
    if (nextScale <= 1.01) return { x: 0, y: 0 };
    const stageRect = stage.getBoundingClientRect();
    const baseW = photoFrame.offsetWidth || stageRect.width;
    const baseH = photoFrame.offsetHeight || stageRect.height;
    const maxX = Math.max(0, (baseW * nextScale - stageRect.width) / 2);
    const maxY = Math.max(0, (baseH * nextScale - stageRect.height) / 2);
    return { x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
  }

  function apply(animate = false) {
    photoFrame.classList.toggle("is-animating", animate && !reducedMotion());
    photoFrame.style.transform = Math.abs(scale - 1) > 0.001 || tx || ty ? `translate3d(${tx}px, ${ty}px, 0) scale(${scale})` : "";
    viewer.classList.toggle("is-zoomed", scale > 1.01);
    onZoomChange?.(clamp(scale, MIN_SCALE, MAX_SCALE));
  }

  photoFrame.addEventListener("transitionend", () => {
    photoFrame.classList.remove("is-animating");
  });

  function reset(animate = false) {
    scale = 1;
    tx = 0;
    ty = 0;
    pinchStart = null;
    dragStart = null;
    pointers.clear();
    viewer.classList.remove("is-panning");
    apply(animate);
  }

  function zoomTo(targetScale, clientX, clientY, animate = false, allowRubber = false) {
    const low = allowRubber ? RUBBER_MIN : MIN_SCALE;
    const high = allowRubber ? RUBBER_MAX : MAX_SCALE;
    const nextScale = clamp(targetScale, low, high);
    if (!allowRubber && nextScale <= 1.02) {
      scale = 1;
      tx = 0;
      ty = 0;
      apply(animate);
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    const cx = stageRect.left + stageRect.width / 2;
    const cy = stageRect.top + stageRect.height / 2;
    const fx = (clientX ?? cx) - cx;
    const fy = (clientY ?? cy) - cy;
    const ratio = nextScale / (scale || 1);
    const clamped = clampPan(nextScale, fx - (fx - tx) * ratio, fy - (fy - ty) * ratio);
    scale = nextScale;
    tx = clamped.x;
    ty = clamped.y;
    apply(animate);
  }

  function settleBounds() {
    if (scale < 1.04) {
      reset(true);
    } else if (scale > MAX_SCALE) {
      zoomTo(MAX_SCALE, undefined, undefined, true, false);
    }
  }

  function toggleDoubleZoom(clientX, clientY) {
    if (scale > 1.05) zoomTo(1, clientX, clientY, true);
    else zoomTo(DOUBLE_TAP_SCALE, clientX, clientY, true);
  }

  function pairMetrics() {
    const [a, b] = [...pointers.values()];
    return {
      dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  }

  stage.addEventListener("touchmove", (event) => {
    if (event.touches.length >= 2 || scale > 1.01) event.preventDefault();
  }, { passive: false });

  stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest("a, button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    photoFrame.classList.remove("is-animating");
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
    stage.setPointerCapture?.(event.pointerId);

    if (pointers.size === 2) {
      dragStart = null;
      const m = pairMetrics();
      const stageRect = stage.getBoundingClientRect();
      pinchStart = {
        dist: m.dist,
        x: m.x,
        y: m.y,
        cx: stageRect.left + stageRect.width / 2,
        cy: stageRect.top + stageRect.height / 2,
        scale,
        tx,
        ty,
      };
      viewer.classList.remove("is-panning");
      return;
    }

    if (pointers.size === 1) {
      dragStart = {
        id: event.pointerId,
        type: event.pointerType,
        x: event.clientX,
        y: event.clientY,
        tx,
        ty,
        moved: false,
      };
      if (scale > 1.01) viewer.classList.add("is-panning");
    }
  });

  stage.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });

    if (pointers.size >= 2 && pinchStart) {
      const m = pairMetrics();
      const rawScale = pinchStart.scale * (m.dist / pinchStart.dist);
      const nextScale =
        rawScale < MIN_SCALE
          ? MIN_SCALE - (MIN_SCALE - clamp(rawScale, RUBBER_MIN, MIN_SCALE)) * 0.45
          : rawScale > MAX_SCALE
            ? MAX_SCALE + (clamp(rawScale, MAX_SCALE, RUBBER_MAX) - MAX_SCALE) * 0.45
            : rawScale;
      const ratio = nextScale / pinchStart.scale;
      const fx0 = pinchStart.x - pinchStart.cx;
      const fy0 = pinchStart.y - pinchStart.cy;
      const fx1 = m.x - pinchStart.cx;
      const fy1 = m.y - pinchStart.cy;
      const clamped = clampPan(nextScale, fx1 - (fx0 - pinchStart.tx) * ratio, fy1 - (fy0 - pinchStart.ty) * ratio);
      scale = nextScale;
      tx = clamped.x;
      ty = clamped.y;
      apply(false);
      return;
    }

    if (dragStart && dragStart.id === event.pointerId) {
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragStart.moved = true;
      if (scale > 1.01) {
        const clamped = clampPan(scale, dragStart.tx + dx, dragStart.ty + dy);
        tx = clamped.x;
        ty = clamped.y;
        apply(false);
      }
    }
  });

  function endPointer(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (stage.hasPointerCapture?.(event.pointerId)) stage.releasePointerCapture(event.pointerId);

    if (pinchStart) {
      if (pointers.size < 2) {
        pinchStart = null;
        settleBounds();
      }
      dragStart = null;
      return;
    }

    if (dragStart && dragStart.id === event.pointerId) {
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      const wasTouch = dragStart.type === "touch";
      const moved = dragStart.moved;
      dragStart = null;
      viewer.classList.remove("is-panning");

      if (scale <= 1.01 && wasTouch && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        onSwipe?.(dx < 0 ? 1 : -1);
        lastTap = null;
        return;
      }
      if (wasTouch && !moved) {
        const now = Date.now();
        if (lastTap && now - lastTap.time < 300 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 28) {
          lastTap = null;
          toggleDoubleZoom(event.clientX, event.clientY);
        } else {
          lastTap = { time: now, x: event.clientX, y: event.clientY };
        }
      }
    }
  }

  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);

  stage.addEventListener("dblclick", (event) => {
    if (event.target.closest("a, button")) return;
    event.preventDefault();
    toggleDoubleZoom(event.clientX, event.clientY);
  });

  viewer.addEventListener("wheel", (event) => {
    if (!viewer.open) return;
    photoFrame.classList.remove("is-animating");
    if (event.ctrlKey) {
      event.preventDefault();
      const dy = clamp(event.deltaY, -40, 40);
      zoomTo(scale * Math.exp(-dy * 0.015), event.clientX, event.clientY, false);
    } else if (scale > 1.01) {
      event.preventDefault();
      const clamped = clampPan(scale, tx - event.deltaX, ty - event.deltaY);
      tx = clamped.x;
      ty = clamped.y;
      apply(false);
    }
  }, { passive: false });

  viewer.addEventListener("gesturestart", (event) => {
    if (!viewer.open) return;
    event.preventDefault();
    photoFrame.classList.remove("is-animating");
    gestureStartScale = scale;
  }, { passive: false });

  viewer.addEventListener("gesturechange", (event) => {
    if (!viewer.open) return;
    event.preventDefault();
    if (pinchStart) return;
    zoomTo(gestureStartScale * (event.scale || 1), event.clientX, event.clientY, false, true);
  }, { passive: false });

  viewer.addEventListener("gestureend", (event) => {
    if (!viewer.open) return;
    event.preventDefault();
    settleBounds();
  }, { passive: false });

  return {
    reset,
    zoomBy(factor) {
      zoomTo(scale * factor, undefined, undefined, true);
    },
    getScale: () => scale,
    reclamp() {
      const clamped = clampPan(scale, tx, ty);
      tx = clamped.x;
      ty = clamped.y;
      apply(false);
    },
  };
}
