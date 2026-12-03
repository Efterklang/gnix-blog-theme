// Smooth pinch-to-zoom for the gallery wall (OneDrive-style grid density scaling
// with continuous FLIP handoff) and single-photo zoom/pan inside the lightbox viewer.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export function attachGridZoom(surface, { isDisabled = () => false, step }) {
  if (!surface) return () => {};
  const controller = new AbortController();
  const { signal } = controller;

  let touchPinching = false;
  let touchBaseDist = 0;
  let suppressClickUntil = 0;
  let gestureBaseScale = 1;
  let wheelRatio = 1;
  let wheelTimer = 0;
  let settleAnimation = null;

  function cancelSettle() {
    settleAnimation?.cancel();
    settleAnimation = null;
  }

  function setPreviewScale(ratio, originX, originY) {
    if (reducedMotion()) return;
    cancelSettle();
    // Smooth logarithmic resistance feels softer and more natural than linear clamping.
    const delta = Math.tanh((ratio - 1) * 1.4) * 0.085;
    const clamped = 1 + delta;
    const rect = surface.getBoundingClientRect();
    const ox = clamp(originX - rect.left, 0, Math.max(rect.width, 1));
    const oy = clamp(originY - rect.top, 0, Math.max(rect.height, 1));
    surface.classList.add("is-pinching");
    surface.style.transformOrigin = `${ox}px ${oy}px`;
    surface.style.transform = `scale(${clamped})`;
  }

  function clearPreviewImmediate() {
    cancelSettle();
    surface.classList.remove("is-pinching");
    surface.style.removeProperty("transform");
    surface.style.removeProperty("transform-origin");
  }

  function springBackPreview() {
    if (reducedMotion() || !surface.style.transform) {
      clearPreviewImmediate();
      return;
    }
    const from = getComputedStyle(surface).transform;
    clearPreviewImmediate();
    if (!from || from === "none") return;
    settleAnimation = surface.animate(
      [{ transform: from }, { transform: "scale(1)" }],
      { duration: 240, easing: EASE_OUT },
    );
    settleAnimation.onfinish = () => {
      settleAnimation = null;
    };
  }

  function triggerStep(direction, anchorX, anchorY) {
    // Hand releasePreview to step() so it captures live scaled rects before resetting surface scale.
    return step(direction, {
      anchorX,
      anchorY,
      releasePreview: clearPreviewImmediate,
    });
  }

  function touchMetrics(touches) {
    const [a, b] = [touches[0], touches[1]];
    return {
      dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    };
  }

  surface.addEventListener("touchstart", (event) => {
    if (isDisabled() || event.touches.length < 2) return;
    event.preventDefault();
    cancelSettle();
    touchPinching = true;
    touchBaseDist = touchMetrics(event.touches).dist || 1;
  }, { passive: false, signal });

  surface.addEventListener("touchmove", (event) => {
    if (!touchPinching) return;
    if (event.touches.length < 2 || isDisabled()) {
      touchPinching = false;
      springBackPreview();
      return;
    }
    event.preventDefault();
    const { dist, x, y } = touchMetrics(event.touches);
    if (!touchBaseDist || !dist) return;
    const ratio = dist / touchBaseDist;
    if (ratio >= 1.22) {
      if (triggerStep(1, x, y)) {
        touchBaseDist = dist;
        suppressClickUntil = Date.now() + 300;
      } else {
        setPreviewScale(ratio, x, y);
      }
    } else if (ratio <= 0.82) {
      if (triggerStep(-1, x, y)) {
        touchBaseDist = dist;
        suppressClickUntil = Date.now() + 300;
      } else {
        setPreviewScale(ratio, x, y);
      }
    } else {
      setPreviewScale(ratio, x, y);
    }
  }, { passive: false, signal });

  function endTouchPinch(event) {
    if (!touchPinching) return;
    if (event.touches && event.touches.length >= 2) return;
    touchPinching = false;
    touchBaseDist = 0;
    suppressClickUntil = Date.now() + 250;
    springBackPreview();
  }
  surface.addEventListener("touchend", endTouchPinch, { passive: true, signal });
  surface.addEventListener("touchcancel", endTouchPinch, { passive: true, signal });

  surface.addEventListener("click", (event) => {
    if (Date.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });

  surface.addEventListener("wheel", (event) => {
    if (!event.ctrlKey || isDisabled()) return;
    event.preventDefault();
    const dy = clamp(event.deltaY, -40, 40);
    wheelRatio *= Math.exp(-dy * 0.012);
    if (wheelRatio >= 1.18) {
      if (triggerStep(1, event.clientX, event.clientY)) wheelRatio = 1;
      else setPreviewScale(wheelRatio, event.clientX, event.clientY);
    } else if (wheelRatio <= 0.84) {
      if (triggerStep(-1, event.clientX, event.clientY)) wheelRatio = 1;
      else setPreviewScale(wheelRatio, event.clientX, event.clientY);
    } else {
      setPreviewScale(wheelRatio, event.clientX, event.clientY);
    }
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      wheelRatio = 1;
      springBackPreview();
    }, 150);
  }, { passive: false, signal });

  surface.addEventListener("gesturestart", (event) => {
    if (isDisabled()) return;
    event.preventDefault();
    cancelSettle();
    gestureBaseScale = event.scale || 1;
  }, { passive: false, signal });

  surface.addEventListener("gesturechange", (event) => {
    if (isDisabled()) return;
    event.preventDefault();
    if (touchPinching) return;
    const current = event.scale || 1;
    const ratio = current / (gestureBaseScale || 1);
    if (ratio >= 1.2) {
      if (triggerStep(1, event.clientX, event.clientY)) gestureBaseScale = current;
      else setPreviewScale(ratio, event.clientX, event.clientY);
    } else if (ratio <= 0.83) {
      if (triggerStep(-1, event.clientX, event.clientY)) gestureBaseScale = current;
      else setPreviewScale(ratio, event.clientX, event.clientY);
    } else {
      setPreviewScale(ratio, event.clientX, event.clientY);
    }
  }, { passive: false, signal });

  surface.addEventListener("gestureend", (event) => {
    if (isDisabled()) return;
    event.preventDefault();
    gestureBaseScale = 1;
    springBackPreview();
  }, { passive: false, signal });

  return () => {
    clearTimeout(wheelTimer);
    clearPreviewImmediate();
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
