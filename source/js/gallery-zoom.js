// Physics-driven pinch, pan, swipe, dismiss, and wheel controller for Gallery grid & viewer.
import { clamp, createFrameLoop, createVelocityTracker, project, reducedMotion, rubberband, rubberbandClamp, stepSpring } from "./gallery-spring.js";

export function attachGridZoom(host, surface, { isDisabled = () => false, isZooming = () => false, onZoomStart, onZoomScale, onZoomEnd } = {}) {
  if (!host || !surface) return () => {};
  const controller = new AbortController();
  const { signal } = controller;

  let touchPinching = false;
  let touchBaseDist = 0;
  let suppressClickUntil = 0;
  let lastTouchAt = 0;
  let gestureActive = false;
  let gestureBaseScale = 1;
  let wheelActive = false;
  let wheelScale = 1;
  let wheelSettleTimer = 0;
  let pending = null;
  let frame = 0;
  const scaleSamples = [];

  const recordScale = (s, t = performance.now()) => {
    const logS = Math.log(Math.max(0.1, s));
    scaleSamples.push({ logS, t });
    const cutoff = t - 90;
    while (scaleSamples.length > 2 && scaleSamples[0].t < cutoff) scaleSamples.shift();
  };

  const getScaleVelocity = (now = performance.now()) => {
    if (scaleSamples.length < 2) return 0;
    const last = scaleSamples[scaleSamples.length - 1];
    if (now - last.t > 80) return 0;
    let ref = scaleSamples[0];
    for (let i = scaleSamples.length - 2; i >= 0; i -= 1) {
      if (last.t - scaleSamples[i].t >= 12) {
        ref = scaleSamples[i];
        break;
      }
    }
    const dt = last.t - ref.t;
    return dt >= 1 ? clamp(((last.logS - ref.logS) / dt) * 1000, -12, 12) : 0;
  };

  const inside = (e) => isZooming() || surface.contains(e.target);
  const schedule = (scale, x, y) => {
    pending = { scale, x, y };
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!pending) return;
        const p = pending;
        pending = null;
        onZoomScale?.(p.scale, p.x, p.y);
      });
    }
  };
  const touchMetrics = ([a, b]) => ({
    dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
  });

  host.addEventListener("touchstart", (e) => {
    lastTouchAt = Date.now();
    if (isDisabled() || e.touches.length < 2 || !inside(e)) return;
    if (e.cancelable) e.preventDefault();
    const m = touchMetrics(e.touches);
    touchPinching = true;
    touchBaseDist = m.dist || 1;
    scaleSamples.length = 0;
    recordScale(1);
    suppressClickUntil = Date.now() + 380;
    onZoomStart?.(m.x, m.y);
  }, { passive: false, signal });

  host.addEventListener("touchmove", (e) => {
    if (!touchPinching) return;
    if (e.touches.length < 2 || isDisabled()) {
      touchPinching = false;
      pending = null;
      const v = getScaleVelocity();
      scaleSamples.length = 0;
      onZoomEnd?.(v);
      return;
    }
    if (e.cancelable) e.preventDefault();
    const m = touchMetrics(e.touches);
    if (!touchBaseDist || !m.dist) return;
    const factor = m.dist / touchBaseDist;
    recordScale(factor);
    suppressClickUntil = Date.now() + 380;
    schedule(factor, m.x, m.y);
  }, { passive: false, signal });

  const endTouch = (e) => {
    if (!touchPinching || (e.touches && e.touches.length >= 2)) return;
    touchPinching = false;
    touchBaseDist = 0;
    pending = null;
    suppressClickUntil = Date.now() + 380;
    const v = getScaleVelocity();
    scaleSamples.length = 0;
    onZoomEnd?.(v);
  };
  host.addEventListener("touchend", endTouch, { passive: true, signal });
  host.addEventListener("touchcancel", endTouch, { passive: true, signal });
  host.addEventListener("click", (e) => {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, { capture: true, signal });
  surface.addEventListener("contextmenu", (e) => {
    if (e.pointerType === "touch" || touchPinching || Date.now() - lastTouchAt < 1500) e.preventDefault();
  }, { signal });

  // Always prevent Safari's native page pinch-zoom even while touchPinching is handling the gesture.
  window.addEventListener("gesturestart", (e) => {
    if (isDisabled() || (!touchPinching && !inside(e))) return;
    if (e.cancelable) e.preventDefault();
    if (touchPinching) return;
    gestureActive = true;
    gestureBaseScale = e.scale || 1;
    scaleSamples.length = 0;
    recordScale(1);
    onZoomStart?.(e.clientX, e.clientY);
  }, { passive: false, signal });
  window.addEventListener("gesturechange", (e) => {
    if (isDisabled()) return;
    if (touchPinching || gestureActive) {
      if (e.cancelable) e.preventDefault();
    }
    if (!gestureActive || touchPinching) return;
    const factor = (e.scale || 1) / (gestureBaseScale || 1);
    recordScale(factor);
    schedule(factor, e.clientX, e.clientY);
  }, { passive: false, signal });
  window.addEventListener("gestureend", (e) => {
    if (touchPinching && e.cancelable) e.preventDefault();
    if (!gestureActive) return;
    if (e.cancelable) e.preventDefault();
    gestureActive = false;
    gestureBaseScale = 1;
    pending = null;
    const v = getScaleVelocity();
    scaleSamples.length = 0;
    onZoomEnd?.(v);
  }, { passive: false, signal });

  window.addEventListener("wheel", (e) => {
    if (!e.ctrlKey || isDisabled() || (!wheelActive && !inside(e))) return;
    e.preventDefault();
    if (!wheelActive) {
      wheelActive = true;
      wheelScale = 1;
      scaleSamples.length = 0;
      onZoomStart?.(e.clientX, e.clientY);
    }
    wheelScale *= Math.exp(-clamp(e.deltaY, -40, 40) * 0.011);
    recordScale(wheelScale);
    schedule(wheelScale, e.clientX, e.clientY);
    clearTimeout(wheelSettleTimer);
    wheelSettleTimer = setTimeout(() => {
      if (!wheelActive) return;
      wheelActive = false;
      wheelScale = 1;
      pending = null;
      scaleSamples.length = 0;
      onZoomEnd?.(0);
    }, 120);
  }, { passive: false, signal });

  const abortActive = () => {
    if (!touchPinching && !gestureActive && !wheelActive) return;
    touchPinching = false;
    gestureActive = false;
    wheelActive = false;
    touchBaseDist = 0;
    gestureBaseScale = 1;
    wheelScale = 1;
    pending = null;
    scaleSamples.length = 0;
    onZoomEnd?.(0);
  };
  window.addEventListener("blur", abortActive, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) abortActive(); }, { signal });

  return () => {
    clearTimeout(wheelSettleTimer);
    cancelAnimationFrame(frame);
    controller.abort();
  };
}

export function attachViewerZoom(
  viewer,
  stage,
  photoFrame,
  {
    onZoomChange,
    onSwipeStart,
    onSwipeMove,
    onSwipeEnd,
    onSwipeCancel,
    onSwipeInterrupt,
    onSwipe,
    onDismiss,
    onTap,
    canSwipe,
    canInspectorGesture,
    isInspectorOpen,
    onInspectorDragStart,
    onInspectorDragMove,
    onInspectorDragEnd,
    onInspectorDragCancel,
  } = {},
) {
  const MIN = 1;
  const MAX = 5;
  const DOUBLE = 2.5;

  let scale = 1;
  let tx = 0;
  let ty = 0;
  let vs = 0;
  let vx = 0;
  let vy = 0;
  let pinch = null;
  let drag = null;
  let lastTap = null;
  let tapTimer = 0;
  let gestureBase = 1;
  let lastTouchAt = 0;

  // Cached stage & photoFrame geometry — eliminates getBoundingClientRect() in pointermove.
  const geom = { stageLeft: 0, stageTop: 0, stageW: 1, stageH: 1, frameW: 1, frameH: 1 };
  const pointers = new Map();
  const vel = createVelocityTracker(90);

  let physicsMode = "none"; // "none" | "spring" | "inertia" | "dismiss-cancel"
  let targetScale = 1;
  let targetTx = 0;
  let targetTy = 0;
  let springDamping = 1.0;
  let springResponse = 0.32;
  let dismissState = null;

  function measure() {
    const r = stage.getBoundingClientRect();
    geom.stageLeft = r.left;
    geom.stageTop = r.top;
    geom.stageW = Math.max(1, r.width);
    geom.stageH = Math.max(1, r.height);
    geom.frameW = Math.max(1, photoFrame.offsetWidth || r.width);
    geom.frameH = Math.max(1, photoFrame.offsetHeight || r.height);
  }

  function panBounds(s) {
    if (s <= 1.005) return { maxX: 0, maxY: 0 };
    return {
      maxX: Math.max(0, (geom.frameW * s - geom.stageW) / 2),
      maxY: Math.max(0, (geom.frameH * s - geom.stageH) / 2),
    };
  }

  function clampPan(s, x, y) {
    if (s <= 1.005) return { x: 0, y: 0 };
    const { maxX, maxY } = panBounds(s);
    return { x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
  }

  function softClampPan(s, x, y) {
    const { maxX, maxY } = panBounds(s);
    return {
      x: rubberbandClamp(x, -maxX, maxX, geom.stageW * 0.65, 0.52),
      y: rubberbandClamp(y, -maxY, maxY, geom.stageH * 0.65, 0.52),
    };
  }

  function apply(interactive = true) {
    const identity = Math.abs(scale - 1) <= 0.0005 && Math.abs(tx) <= 0.05 && Math.abs(ty) <= 0.05;
    photoFrame.style.transform = identity ? "" : `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    viewer.classList.toggle("is-zoomed", scale > 1.01);
    onZoomChange?.(scale, interactive);
  }

  const loop = createFrameLoop((dt) => {
    if (physicsMode === "spring") {
      const sp = { damping: springDamping, response: springResponse };
      const rs = stepSpring(scale, vs, targetScale, dt, { ...sp, epsPos: 0.0008, epsVel: 0.004 });
      const rx = stepSpring(tx, vx, targetTx, dt, { ...sp, epsPos: 0.12, epsVel: 1.0 });
      const ry = stepSpring(ty, vy, targetTy, dt, { ...sp, epsPos: 0.12, epsVel: 1.0 });
      scale = rs.pos; vs = rs.vel;
      tx = rx.pos; vx = rx.vel;
      ty = ry.pos; vy = ry.vel;
      apply(false);
      if (rs.settled && rx.settled && ry.settled) {
        scale = targetScale; tx = targetTx; ty = targetTy;
        vs = 0; vx = 0; vy = 0;
        physicsMode = "none";
        apply(false);
        return false;
      }
      return true;
    }

    if (physicsMode === "inertia") {
      const { maxX, maxY } = panBounds(scale);
      const decay = Math.pow(0.0018, dt);
      let settledX = false;
      let settledY = false;

      if (tx < -maxX || tx > maxX) {
        const bound = tx < -maxX ? -maxX : maxX;
        const rx = stepSpring(tx, vx, bound, dt, { damping: 1.0, response: 0.30, epsPos: 0.12, epsVel: 1.0 });
        tx = rx.pos; vx = rx.vel; settledX = rx.settled;
      } else {
        tx += vx * dt;
        vx *= decay;
        if (Math.abs(vx) < 12) { vx = 0; settledX = true; }
      }

      if (ty < -maxY || ty > maxY) {
        const bound = ty < -maxY ? -maxY : maxY;
        const ry = stepSpring(ty, vy, bound, dt, { damping: 1.0, response: 0.30, epsPos: 0.12, epsVel: 1.0 });
        ty = ry.pos; vy = ry.vel; settledY = ry.settled;
      } else {
        ty += vy * dt;
        vy *= decay;
        if (Math.abs(vy) < 12) { vy = 0; settledY = true; }
      }

      apply(false);
      if (settledX && settledY) {
        const c = clampPan(scale, tx, ty);
        tx = c.x; ty = c.y; vx = 0; vy = 0;
        physicsMode = "none";
        apply(false);
        return false;
      }
      return true;
    }

    if (physicsMode === "dismiss-cancel" && dismissState) {
      const sp = { damping: 0.94, response: 0.30 };
      const rx = stepSpring(dismissState.x, dismissState.vx, 0, dt, { ...sp, epsPos: 0.15, epsVel: 1.2 });
      const ry = stepSpring(dismissState.y, dismissState.vy, 0, dt, { ...sp, epsPos: 0.15, epsVel: 1.2 });
      const rs = stepSpring(dismissState.scale, dismissState.vs, 1, dt, { ...sp, epsPos: 0.001, epsVel: 0.005 });
      const ra = stepSpring(dismissState.alpha, dismissState.va, 1, dt, { damping: 1.0, response: 0.26, epsPos: 0.004, epsVel: 0.01 });
      dismissState.x = rx.pos; dismissState.vx = rx.vel;
      dismissState.y = ry.pos; dismissState.vy = ry.vel;
      dismissState.scale = rs.pos; dismissState.vs = rs.vel;
      dismissState.alpha = clamp(ra.pos, 0, 1); dismissState.va = ra.vel;

      viewer.style.setProperty("--viewer-drag-alpha", dismissState.alpha.toFixed(3));
      photoFrame.style.transform = `translate3d(${dismissState.x}px, ${dismissState.y}px, 0) scale(${dismissState.scale})`;

      if (rx.settled && ry.settled && rs.settled && ra.settled) {
        dismissState = null;
        physicsMode = "none";
        viewer.classList.remove("is-dragging");
        viewer.style.removeProperty("--viewer-drag-alpha");
        photoFrame.style.transform = "";
        return false;
      }
      return true;
    }

    physicsMode = "none";
    return false;
  });

  function stopPhysics() {
    loop.stop();
    if (physicsMode === "dismiss-cancel") {
      dismissState = null;
      viewer.classList.remove("is-dragging");
      viewer.style.removeProperty("--viewer-drag-alpha");
      photoFrame.style.transform = "";
    }
    physicsMode = "none";
    vs = 0;
    vx = 0;
    vy = 0;
  }

  function springTo(nextScale, nextTx, nextTy, { damping = 1.0, response = 0.32, interactive = false } = {}) {
    if (reducedMotion()) {
      stopPhysics();
      scale = nextScale;
      tx = nextTx;
      ty = nextTy;
      apply(interactive);
      return;
    }
    physicsMode = "spring";
    targetScale = nextScale;
    targetTx = nextTx;
    targetTy = nextTy;
    springDamping = damping;
    springResponse = response;
    onZoomChange?.(nextScale, interactive);
    loop.start();
  }

  function reset(animate = false) {
    clearTimeout(tapTimer);
    tapTimer = 0;
    lastTap = null;
    pinch = null;
    drag = null;
    pointers.clear();
    vel.reset();
    viewer.classList.remove("is-panning", "is-dragging");
    viewer.style.removeProperty("--viewer-drag-alpha");
    if (animate && !reducedMotion() && (Math.abs(scale - 1) > 0.005 || Math.abs(tx) > 0.5 || Math.abs(ty) > 0.5)) {
      springTo(1, 0, 0, { damping: 1.0, response: 0.30, interactive: true });
    } else {
      stopPhysics();
      scale = 1;
      tx = 0;
      ty = 0;
      apply(false);
    }
  }

  function zoomTo(target, clientX, clientY, animate = false, rubber = false) {
    measure();
    const clamped = rubber
      ? (target < MIN ? MIN + rubberband(target - MIN, 0.52, 0.55) : target > MAX ? MAX + rubberband(target - MAX, 3.2, 0.55) : target)
      : clamp(target, MIN, MAX);
    if (!rubber && clamped <= 1.02) {
      if (animate) return springTo(1, 0, 0, { damping: 1.0, response: 0.30, interactive: true });
      stopPhysics();
      scale = 1; tx = 0; ty = 0;
      return apply(true);
    }
    const cx = geom.stageLeft + geom.stageW / 2;
    const cy = geom.stageTop + geom.stageH / 2;
    const fx = (clientX ?? cx) - cx;
    const fy = (clientY ?? cy) - cy;
    const k = clamped / (scale || 1);
    const rawX = fx - (fx - tx) * k;
    const rawY = fy - (fy - ty) * k;
    const p = rubber ? softClampPan(clamped, rawX, rawY) : clampPan(clamped, rawX, rawY);
    if (animate) {
      springTo(clamped, p.x, p.y, { damping: 1.0, response: 0.33, interactive: true });
    } else {
      stopPhysics();
      scale = clamped; tx = p.x; ty = p.y;
      apply(true);
    }
  }

  function settleBounds() {
    measure();
    if (scale < 1.04) {
      springTo(1, 0, 0, { damping: 0.96, response: 0.30, interactive: false });
      return;
    }
    const targetS = scale > MAX ? MAX : scale;
    const c = clampPan(targetS, tx, ty);
    if (Math.abs(targetS - scale) > 0.002 || Math.abs(c.x - tx) > 0.5 || Math.abs(c.y - ty) > 0.5) {
      springTo(targetS, c.x, c.y, { damping: 0.96, response: 0.30, interactive: false });
    }
  }

  const toggleDouble = (x, y) => {
    if (scale > 1.05) {
      zoomTo(1, x, y, true);
    } else {
      measure();
      // Adaptive double-tap zoom: fill screen meaningfully for wide/tall photos while keeping >= 2.5x.
      const fillScale = Math.max(geom.stageW / geom.frameW, geom.stageH / geom.frameH);
      const target = clamp(Math.max(DOUBLE, fillScale * 1.15), DOUBLE, 3.6);
      zoomTo(target, x, y, true);
    }
  };

  const pairMetrics = () => {
    const [a, b] = [...pointers.values()];
    return { dist: Math.hypot(b.x - a.x, b.y - a.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  stage.addEventListener("touchstart", () => { lastTouchAt = Date.now(); }, { passive: true });
  stage.addEventListener("contextmenu", (e) => {
    if (e.pointerType === "touch" || pinch || Date.now() - lastTouchAt < 1500) e.preventDefault();
  });
  // Fullscreen lightbox: always prevent native scroll / pull-to-refresh on touchmove so mobile browsers never cancel pointer streams.
  stage.addEventListener("touchmove", (e) => {
    if (viewer.open && !e.target.closest?.("a, button")) {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });

  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    // Cancel any pending single-tap immediately so starting a drag/pinch/second tap never fires a delayed tap.
    if (tapTimer) {
      clearTimeout(tapTimer);
      tapTimer = 0;
    }
    stopPhysics();
    onSwipeInterrupt?.();
    measure();

    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    stage.setPointerCapture?.(e.pointerId);

    if (pointers.size === 2) {
      if (drag) {
        if (drag.mode === "inspector-open" || drag.mode === "inspector-close") onInspectorDragCancel?.();
        else if (drag.mode === "swipe") onSwipeCancel?.();
        else if (drag.mode === "dismiss") {
          viewer.classList.remove("is-dragging");
          viewer.style.removeProperty("--viewer-drag-alpha");
          photoFrame.style.transform = "";
        }
      }
      drag = null;
      const m = pairMetrics();
      pinch = {
        ...m,
        cx: geom.stageLeft + geom.stageW / 2,
        cy: geom.stageTop + geom.stageH / 2,
        scale,
        tx,
        ty,
      };
      vel.reset();
      viewer.classList.remove("is-panning", "is-dragging");
      viewer.style.removeProperty("--viewer-drag-alpha");
    } else if (pointers.size === 1) {
      drag = {
        id: e.pointerId,
        type: e.pointerType,
        x: e.clientX,
        y: e.clientY,
        lockX: e.clientX,
        lockY: e.clientY,
        tx,
        ty,
        moved: false,
        mode: "",
        pull: null,
        pullX: 0,
      };
      vel.reset();
      vel.push(e.clientX, e.clientY);
      if (scale > 1.01) viewer.classList.add("is-panning");
    }
  });

  stage.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

    if (pointers.size >= 2 && pinch) {
      const m = pairMetrics();
      const raw = pinch.scale * (m.dist / pinch.dist);
      const next = raw < MIN
        ? MIN + rubberband(raw - MIN, 0.52, 0.55)
        : raw > MAX
          ? MAX + rubberband(raw - MAX, 3.2, 0.55)
          : raw;
      const k = next / (pinch.scale || 1);
      const rawTx = (m.x - pinch.cx) - ((pinch.x - pinch.cx) - pinch.tx) * k;
      const rawTy = (m.y - pinch.cy) - ((pinch.y - pinch.cy) - pinch.ty) * k;
      const p = softClampPan(next, rawTx, rawTy);
      scale = next;
      tx = p.x;
      ty = p.y;
      apply(true);
      return;
    }

    if (drag && drag.id === e.pointerId) {
      vel.push(e.clientX, e.clientY);
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;

      if (scale > 1.01) {
        const p = softClampPan(scale, drag.tx + dx, drag.ty + dy);
        tx = p.x;
        ty = p.y;
        apply(false);
        return;
      }

      const mobileInspector = Boolean(canInspectorGesture?.());
      if (drag.type === "touch" || drag.type === "pen" || mobileInspector) {
        if (!drag.mode && Math.hypot(dx, dy) >= 8) {
          const adx = Math.abs(dx);
          const ady = Math.abs(dy);
          const inspectorOpened = Boolean(isInspectorOpen?.());
          if (ady >= adx * 1.08) {
            if (mobileInspector && !inspectorOpened && dy < 0) {
              drag.mode = "inspector-open";
              drag.lockY = e.clientY;
              onInspectorDragStart?.("open");
            } else if (mobileInspector && inspectorOpened && dy > 0) {
              drag.mode = "inspector-close";
              drag.lockY = e.clientY;
              onInspectorDragStart?.("close");
            } else if (drag.type === "touch" && onDismiss && !inspectorOpened && dy > 0) {
              drag.mode = "dismiss";
              drag.lockX = e.clientX;
              drag.lockY = e.clientY;
            }
          } else if (drag.type === "touch" && (onSwipeMove || onSwipe)) {
            drag.mode = "swipe";
            drag.lockX = e.clientX;
            onSwipeStart?.();
          }
        }

        if (drag.mode === "inspector-open" || drag.mode === "inspector-close") {
          onInspectorDragMove?.(e.clientY - drag.lockY);
        } else if (drag.mode === "dismiss") {
          const ddx = e.clientX - drag.lockX;
          const ddy = e.clientY - drag.lockY;
          const pullY = ddy >= 0 ? ddy : rubberband(ddy, geom.stageH * 0.4, 0.35);
          const pullX = ddy >= 0 ? ddx : ddx * 0.55;
          const prog = clamp(pullY / Math.min(340, geom.stageH * 0.46), 0, 1);
          const pullScale = 1 - prog * 0.24;
          const alpha = clamp(1 - prog * 0.92, 0.06, 1);
          drag.pull = { x: pullX, y: pullY, scale: pullScale, alpha };
          viewer.classList.add("is-dragging");
          viewer.style.setProperty("--viewer-drag-alpha", alpha.toFixed(3));
          photoFrame.style.transform = `translate3d(${pullX}px, ${pullY}px, 0) scale(${pullScale})`;
        } else if (drag.mode === "swipe") {
          const ddx = e.clientX - drag.lockX;
          const dir = ddx < 0 ? 1 : -1;
          const allowed = !canSwipe || canSwipe(dir);
          const pullX = allowed ? ddx : rubberband(ddx, geom.stageW, 0.52);
          drag.pullX = pullX;
          if (onSwipeMove) onSwipeMove(pullX);
          else photoFrame.style.transform = `translate3d(${pullX}px, 0, 0)`;
        }
      }
    }
  });

  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (stage.hasPointerCapture?.(e.pointerId)) stage.releasePointerCapture(e.pointerId);

    if (pinch) {
      if (pointers.size === 1) {
        // Seamless 2-finger pinch -> 1-finger pan handoff with zero freeze or jump.
        pinch = null;
        const [[remId, rem]] = [...pointers.entries()];
        if (scale > 1.02 && scale <= MAX + 0.08) {
          drag = {
            id: remId,
            type: rem.type,
            x: rem.x,
            y: rem.y,
            lockX: rem.x,
            lockY: rem.y,
            tx,
            ty,
            moved: true,
            mode: "",
            pull: null,
            pullX: 0,
          };
          vel.reset();
          vel.push(rem.x, rem.y);
          viewer.classList.add("is-panning");
        } else {
          drag = null;
          settleBounds();
        }
        return;
      }
      if (pointers.size === 0) {
        pinch = null;
        drag = null;
        settleBounds();
      }
      return;
    }

    if (!drag && pointers.size === 0 && (scale < 1.04 || scale > MAX)) {
      settleBounds();
      return;
    }

    if (drag && drag.id === e.pointerId) {
      const d = drag;
      drag = null;
      const isUp = e.type === "pointerup";
      const { vx: relVx, vy: relVy } = isUp ? vel.get() : { vx: 0, vy: 0 };
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      const isTouch = d.type === "touch";
      viewer.classList.remove("is-panning");

      if (d.mode === "inspector-open" || d.mode === "inspector-close") {
        lastTap = null;
        onInspectorDragEnd?.(e.clientY - d.lockY, relVy);
        return;
      }

      if (d.mode === "dismiss") {
        lastTap = null;
        const pull = d.pull || { x: 0, y: 0, scale: 1, alpha: 1 };
        const projectedY = pull.y + project(relVy, 0.996);
        if (isUp && pull.y > 24 && (pull.y > 92 || projectedY > 175 || relVy > 520)) {
          viewer.classList.remove("is-dragging");
          onDismiss?.({ ...pull, vx: relVx, vy: relVy });
        } else if (reducedMotion()) {
          viewer.classList.remove("is-dragging");
          viewer.style.removeProperty("--viewer-drag-alpha");
          photoFrame.style.transform = "";
        } else {
          dismissState = { ...pull, vx: relVx, vy: relVy, vs: 0, va: 0 };
          physicsMode = "dismiss-cancel";
          loop.start();
        }
        return;
      }

      if (d.mode === "swipe") {
        lastTap = null;
        const pullX = d.pullX || 0;
        const dir = pullX < 0 ? 1 : -1;
        const allowed = !canSwipe || canSwipe(dir);
        const projectedX = pullX + project(relVx, 0.996);
        const shouldCommit = isUp && allowed && (
          Math.abs(pullX) > geom.stageW * 0.34 ||
          Math.abs(projectedX) > geom.stageW * 0.32 ||
          (Math.abs(pullX) > 18 && Math.abs(relVx) > 340)
        );
        const commitDir = shouldCommit ? dir : 0;
        if (onSwipeEnd) {
          onSwipeEnd({ offsetX: pullX, velocityX: relVx, commitDir });
        } else if (commitDir) {
          onSwipe?.(commitDir);
        } else {
          tx = pullX;
          vx = relVx;
          springTo(1, 0, 0, { damping: 1.0, response: 0.30, interactive: false });
        }
        return;
      }

      // Zoomed panning release -> inertial glide with seamless boundary spring-back.
      if (scale > 1.01) {
        if (d.moved) {
          lastTap = null;
          if (reducedMotion()) {
            const c = clampPan(scale, tx, ty);
            tx = c.x; ty = c.y;
            apply(false);
          } else {
            vx = relVx;
            vy = relVy;
            physicsMode = "inertia";
            loop.start();
          }
          return;
        }
      }

      // Ultra-fast single-packet horizontal flick fallback.
      if (scale <= 1.01 && isTouch && isUp && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const dir = dx < 0 ? 1 : -1;
        if (!canSwipe || canSwipe(dir)) {
          lastTap = null;
          onSwipe?.(dir);
          return;
        }
      }

      // Single / double tap detection on touch.
      if (isTouch && !d.moved && isUp) {
        const now = Date.now();
        if (lastTap && now - lastTap.time < 270 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
          clearTimeout(tapTimer);
          tapTimer = 0;
          lastTap = null;
          toggleDouble(e.clientX, e.clientY);
        } else if (isInspectorOpen?.()) {
          // Immediate 0ms dismiss tap while inspector is open.
          lastTap = null;
          onTap?.(e);
        } else {
          lastTap = { time: now, x: e.clientX, y: e.clientY };
          clearTimeout(tapTimer);
          if (onTap) {
            tapTimer = setTimeout(() => {
              tapTimer = 0;
              onTap(e);
            }, 230);
          }
        }
      }
    }
  };

  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);

  stage.addEventListener("dblclick", (e) => {
    if (Date.now() - lastTouchAt < 500) return;
    if (!e.target.closest("a, button")) {
      e.preventDefault();
      toggleDouble(e.clientX, e.clientY);
    }
  });

  viewer.addEventListener("wheel", (e) => {
    if (!viewer.open) return;
    stopPhysics();
    if (e.ctrlKey) {
      e.preventDefault();
      zoomTo(scale * Math.exp(-clamp(e.deltaY, -40, 40) * 0.015), e.clientX, e.clientY, false);
    } else if (scale > 1.01) {
      e.preventDefault();
      measure();
      const p = clampPan(scale, tx - e.deltaX, ty - e.deltaY);
      tx = p.x;
      ty = p.y;
      apply(false);
    }
  }, { passive: false });

  viewer.addEventListener("gesturestart", (e) => {
    if (!viewer.open) return;
    if (e.cancelable) e.preventDefault();
    if (pinch) return;
    stopPhysics();
    gestureBase = scale;
  }, { passive: false });
  viewer.addEventListener("gesturechange", (e) => {
    if (!viewer.open) return;
    if (e.cancelable) e.preventDefault();
    if (!pinch) zoomTo(gestureBase * (e.scale || 1), e.clientX, e.clientY, false, true);
  }, { passive: false });
  viewer.addEventListener("gestureend", (e) => {
    if (!viewer.open) return;
    if (e.cancelable) e.preventDefault();
    if (!pinch) settleBounds();
  }, { passive: false });

  return {
    reset,
    zoomBy: (f) => zoomTo(scale * f, undefined, undefined, true),
    getScale: () => scale,
    isInteracting: () => Boolean(pinch || drag || physicsMode !== "none"),
    reclamp: () => {
      measure();
      if (pinch || drag || physicsMode !== "none") return;
      const p = clampPan(scale, tx, ty);
      tx = p.x;
      ty = p.y;
      apply(false);
    },
  };
}
