const RESPONSE = 0.3;
const OMEGA = 2 * Math.PI / RESPONSE;
const SAMPLE_RATE = 120;
const PROPERTIES = ["x", "y", "scale", "opacity", "tilt", "coverScale", "copyX", "metaX"];
const REST = { x: 0, y: 0, scale: 1, opacity: 1, tilt: 0, coverScale: 1, copyX: 0, metaX: 0 };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const matrix = (element) => {
  const transform = element && getComputedStyle(element).transform;
  return new DOMMatrixReadOnly(transform && transform !== "none" ? transform : undefined);
};
const rubberband = (distance, dimension) => distance * dimension * 0.55 / (dimension + 0.55 * Math.abs(distance));

// Sample an actual damped spring, including its initial velocity. WAAPI plays
// these curves on the compositor; JS runs only on input and when retargeting.
function spring(from, target, velocity, damping, time) {
  const offset = from - target;
  if (damping === 1) {
    const b = velocity + OMEGA * offset;
    const decay = Math.exp(-OMEGA * time);
    return { value: target + (offset + b * time) * decay, velocity: (velocity - OMEGA * b * time) * decay };
  }
  const decayRate = damping * OMEGA;
  const frequency = OMEGA * Math.sqrt(1 - damping * damping);
  const b = (velocity + decayRate * offset) / frequency;
  const angle = frequency * time;
  const wave = offset * Math.cos(angle) + b * Math.sin(angle);
  const decay = Math.exp(-decayRate * time);
  return {
    value: target + wave * decay,
    velocity: (frequency * (-offset * Math.sin(angle) + b * Math.cos(angle)) - decayRate * wave) * decay,
  };
}

function sampleSpring(spec, time) {
  const pose = {}, velocity = {};
  for (const key of PROPERTIES) {
    const sample = spring(spec.from[key], spec.target[key], spec.velocity[key] || 0, spec.damping, time);
    pose[key] = sample.value;
    velocity[key] = sample.velocity;
  }
  pose.opacity = clamp(pose.opacity, 0, 1);
  return { pose, velocity };
}

function springFrames(spec) {
  const samples = [];
  for (let frame = 0; frame <= SAMPLE_RATE; frame++) {
    const time = frame / SAMPLE_RATE;
    const sample = sampleSpring(spec, time);
    samples.push(sample.pose);
    const settled = PROPERTIES.every((key) => {
      const precision = key === "opacity" || key === "scale" || key === "coverScale" ? 0.001 : key === "tilt" ? 0.02 : 0.25;
      return Math.abs(sample.pose[key] - spec.target[key]) < precision && Math.abs(sample.velocity[key]) < precision * 20;
    });
    if (frame >= 18 && settled) break;
  }
  samples[samples.length - 1] = spec.target;
  return { samples, duration: (samples.length - 1) / SAMPLE_RATE * 1000 };
}

function mainTransform(pose) {
  return `translate3d(${pose.x}px, ${pose.y}px, 0) scale(${pose.scale})`;
}

function coverTransform(pose) {
  return `perspective(1200px) rotateY(${pose.tilt}deg) scale(${pose.coverScale})`;
}

export function createArchivePreviewMotion({ preview, stage, content, reducedMotion, getNeighbor, makePane, commit }) {
  const tracks = new Map();
  let layer = null;
  let gesture = null;
  let dragFrame = 0;
  let resetFrame = 0;
  let closeTimer = 0;
  let epoch = 0;
  let suppressClick = 0;

  function track(pane, role = "outgoing") {
    if (!tracks.has(pane)) {
      const item = {
        pane, role, cover: pane.querySelector(".archive-preview__cover-link"),
        copy: pane.querySelector(".archive-preview__copy"), meta: pane.querySelector(".archive-preview__meta"),
        animations: [], spec: null, target: { ...REST }, velocity: {}, version: 0,
      };
      item.pose = readPose(item);
      tracks.set(pane, item);
    }
    return tracks.get(pane);
  }

  function readPose(item) {
    const main = matrix(item.pane), cover = matrix(item.cover);
    return {
      x: main.m41, y: main.m42, scale: Math.hypot(main.m11, main.m12), opacity: Number(getComputedStyle(item.pane).opacity),
      tilt: Math.atan2(-cover.m13, cover.m11) * 180 / Math.PI, coverScale: cover.m22,
      copyX: matrix(item.copy).m41, metaX: matrix(item.meta).m41,
    };
  }

  function paint(item, pose) {
    item.pane.dataset.previewMoving = "";
    item.pane.style.transition = "none";
    item.pane.style.transform = mainTransform(pose);
    item.pane.style.opacity = String(clamp(pose.opacity, 0, 1));
    if (item.cover) item.cover.style.transform = coverTransform(pose);
    if (item.copy) item.copy.style.transform = `translate3d(${pose.copyX}px, 0, 0)`;
    if (item.meta) item.meta.style.transform = `translate3d(${pose.metaX}px, 0, 0)`;
    item.pose = { ...pose };
  }

  function freeze(item) {
    const pose = readPose(item);
    const time = Number(item.animations[0]?.currentTime || 0) / 1000;
    const velocity = item.spec ? sampleSpring(item.spec, time).velocity : item.velocity;
    item.version++;
    for (const animation of item.animations) animation.cancel();
    item.animations = [];
    item.spec = null;
    item.velocity = { ...velocity };
    paint(item, pose);
    return item;
  }

  function freezeAll() {
    // Capture every presentation value before writing any new transform.
    const values = [...tracks.values()].map((item) => ({ item, pose: readPose(item), time: Number(item.animations[0]?.currentTime || 0) / 1000 }));
    for (const { item, pose, time } of values) {
      const velocity = item.spec ? sampleSpring(item.spec, time).velocity : item.velocity;
      item.version++;
      item.animations.forEach((animation) => animation.cancel());
      item.animations = [];
      item.spec = null;
      item.velocity = { ...velocity };
      paint(item, pose);
    }
  }

  function clearLive() {
    const item = tracks.get(content);
    if (!item) return;
    item.pane.style.removeProperty("transform");
    item.pane.style.removeProperty("opacity");
    item.pane.style.removeProperty("transition");
    for (const element of [item.cover, item.copy, item.meta]) element?.style.removeProperty("transform");
    delete item.pane.dataset.previewMoving;
    tracks.delete(content);
  }

  function remove(item) {
    item.version++;
    item.animations.forEach((animation) => animation.cancel());
    tracks.delete(item.pane);
    item.pane.remove();
    if (layer && !layer.childElementCount) { layer.remove(); layer = null; }
  }

  function ensureLayer() {
    if (layer) return layer;
    const bounds = stage.getBoundingClientRect(), outer = preview.getBoundingClientRect();
    layer = document.createElement("div");
    layer.className = "archive-preview__transition";
    layer.inert = true;
    layer.setAttribute("aria-hidden", "true");
    Object.assign(layer.style, { left: `${bounds.left - outer.left}px`, top: `${bounds.top - outer.top}px`, width: `${bounds.width}px`, height: `${bounds.height}px` });
    preview.append(layer);
    return layer;
  }

  function cleanSnapshot(pane) {
    pane.classList.add("archive-preview__snapshot");
    pane.removeAttribute("data-preview-content");
    pane.removeAttribute("id");
    pane.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    pane.querySelectorAll(".archive-preview__excerpt :is(img, video, iframe, figure, pre)").forEach((element) => element.remove());
  }

  function snapshot(item) {
    const bounds = content.getBoundingClientRect(), stageBounds = stage.getBoundingClientRect();
    const width = bounds.width / item.pose.scale, height = bounds.height / item.pose.scale;
    const pane = content.cloneNode(true);
    cleanSnapshot(pane);
    Object.assign(pane.style, {
      left: `${bounds.left - stageBounds.left - item.pose.x - (width - bounds.width) / 2}px`,
      top: `${bounds.top - stageBounds.top - item.pose.y - (height - bounds.height) / 2}px`,
      width: `${width}px`, height: `${height}px`, maxWidth: "none",
    });
    ensureLayer().prepend(pane);
    const outgoing = track(pane);
    outgoing.velocity = { ...item.velocity };
    paint(outgoing, item.pose);
    return outgoing;
  }

  function neighbor(item) {
    const pane = makePane(item);
    cleanSnapshot(pane);
    const style = getComputedStyle(stage), bounds = stage.getBoundingClientRect();
    const horizontal = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const top = parseFloat(style.paddingTop), bottom = parseFloat(style.paddingBottom);
    pane.style.width = `${bounds.width - horizontal}px`;
    pane.style.removeProperty("height");
    pane.style.removeProperty("max-width");
    ensureLayer().prepend(pane);
    const { width, height } = pane.getBoundingClientRect();
    Object.assign(pane.style, {
      left: `${(bounds.width - width) / 2}px`, top: `${top + Math.max(0, (bounds.height - top - bottom - height) / 2)}px`,
      width: `${width}px`, height: `${height}px`, maxWidth: "none",
    });
    return track(pane, "neighbor");
  }

  function limitSnapshots() {
    const outgoing = [...tracks.values()].filter((item) => item.role === "outgoing");
    const allowed = gesture?.incoming ? 1 : 2;
    while (outgoing.length > allowed) {
      const faintest = outgoing.reduce((a, b) => a.pose.opacity < b.pose.opacity ? a : b);
      remove(faintest);
      outgoing.splice(outgoing.indexOf(faintest), 1);
    }
  }

  function edgePose(x, pitch, opacity = 0) {
    const progress = clamp(x / pitch, -1, 1);
    return { ...REST, x, opacity, tilt: -progress * 8, coverScale: 1 - Math.abs(progress) * 0.035, copyX: -x * 0.16, metaX: -x * 0.08 };
  }

  function gestureVelocity(value, pose, pitch) {
    return {
      x: value, y: 0, scale: 0, opacity: -Math.sign(pose.x) * value / pitch,
      tilt: -value / pitch * 8, coverScale: -Math.sign(pose.x) * value / pitch * 0.035,
      copyX: -value * 0.16, metaX: -value * 0.08,
    };
  }

  function animate(item, target, velocity = item.velocity, momentum = false) {
    item.target = { ...target };
    const atRest = PROPERTIES.every((key) => Math.abs(item.pose[key] - target[key]) < 0.0001 && Math.abs(velocity[key] || 0) < 0.01);
    if (atRest || reducedMotion.matches || typeof item.pane.animate !== "function") {
      paint(item, target);
      if (item.role === "live") clearLive(); else remove(item);
      return;
    }
    const version = ++item.version;
    const spec = { from: { ...item.pose }, target, velocity: { ...velocity }, damping: momentum ? 0.8 : 1 };
    const { samples, duration } = springFrames(spec);
    const options = { duration, easing: "linear", fill: "both" };
    const start = document.timeline.currentTime;
    const parts = [
      [item.pane, samples.map((pose) => ({ transform: mainTransform(pose), opacity: pose.opacity }))],
      [item.cover, samples.map((pose) => ({ transform: coverTransform(pose) }))],
      [item.copy, samples.map((pose) => ({ transform: `translate3d(${pose.copyX}px, 0, 0)` }))],
      [item.meta, samples.map((pose) => ({ transform: `translate3d(${pose.metaX}px, 0, 0)` }))],
    ];
    item.spec = spec;
    item.animations = parts.filter(([element]) => element).map(([element, frames]) => {
      const animation = element.animate(frames, options);
      animation.startTime = start;
      return animation;
    });
    item.animations[0].finished.then(() => {
      if (item.version !== version || gesture) return;
      paint(item, target);
      item.version++;
      item.animations.forEach((animation) => animation.cancel());
      item.animations = [];
      item.spec = null;
      item.velocity = {};
      if (item.role === "live") clearLive(); else remove(item);
    }, () => {});
  }

  function stopScheduled() {
    cancelAnimationFrame(resetFrame);
    clearTimeout(closeTimer);
    resetFrame = 0;
    closeTimer = 0;
    epoch++;
  }

  function releaseGesture() {
    const old = gesture;
    gesture = null;
    cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    delete preview.dataset.previewDragging;
    if (old && stage.hasPointerCapture(old.id)) stage.releasePointerCapture(old.id);
    return old;
  }

  function reset() {
    stopScheduled();
    releaseGesture();
    for (const item of [...tracks.values()]) if (item.role !== "live") remove(item);
    const live = tracks.get(content);
    if (live) freeze(live);
    if (!preview.matches(":popover-open")) { clearLive(); return; }
    paint(track(content, "live"), REST);
    const ticket = epoch;
    resetFrame = requestAnimationFrame(() => {
      resetFrame = 0;
      if (ticket === epoch && !gesture) clearLive();
    });
  }

  function navigate(item, direction, handoff = null) {
    stopScheduled();
    track(content, "live");
    freezeAll();
    const live = tracks.get(content);
    const incomingPose = handoff?.incoming?.pose;
    const incomingVelocity = handoff?.incoming?.velocity;
    const pendingNeighbor = handoff?.incoming || gesture?.incoming;
    const oldVelocity = { ...live.velocity };
    if (live.pose.opacity > 0.01) snapshot(live);
    if (pendingNeighbor) remove(pendingNeighbor);
    releaseGesture();
    limitSnapshots();
    const oldWidth = content.offsetWidth;
    commit(item, { immediate: false });
    const pitch = Math.max(oldWidth, content.offsetWidth) + Math.min(64, stage.clientWidth * 0.1);
    paint(live, incomingPose || edgePose(direction * pitch, pitch));
    const velocity = incomingVelocity || { ...oldVelocity, x: oldVelocity.x || 0 };
    const momentum = !!handoff && Math.abs(velocity.x) > 600;
    for (const outgoing of [...tracks.values()].filter((pane) => pane.role === "outgoing")) {
      animate(outgoing, edgePose(-direction * pitch, pitch), outgoing.velocity, momentum);
    }
    animate(live, REST, velocity, momentum);
  }

  function resume(velocity = null) {
    const old = releaseGesture();
    const live = tracks.get(content);
    if (!live) return;
    if (old?.incoming) animate(old.incoming, edgePose(old.direction * old.pitch, old.pitch), old.incoming.velocity);
    for (const item of [...tracks.values()].filter((pane) => pane.role === "outgoing")) animate(item, item.target, item.velocity);
    animate(live, REST, velocity || live.velocity, !!velocity && Math.abs(velocity.x) > 600);
  }

  function applyDrag() {
    dragFrame = 0;
    if (!gesture?.horizontal || reducedMotion.matches) return;
    const { dx, pitch, incoming, bases } = gesture;
    const distance = incoming ? Math.abs(dx) <= pitch ? dx : Math.sign(dx) * (pitch + rubberband(Math.abs(dx) - pitch, stage.clientWidth)) : rubberband(dx, stage.clientWidth);
    gesture.distance = distance;
    for (const { item, pose } of bases) {
      if (!tracks.has(item.pane)) continue;
      const x = pose.x + distance;
      paint(item, {
        ...pose, x, opacity: clamp(pose.opacity + (Math.abs(pose.x) - Math.abs(x)) / pitch, 0, 1),
        tilt: pose.tilt - distance / pitch * 8,
        coverScale: pose.coverScale + (Math.abs(pose.x) - Math.abs(x)) / pitch * 0.035,
        copyX: pose.copyX - distance * 0.16, metaX: pose.metaX - distance * 0.08,
      });
    }
    if (incoming) {
      const x = gesture.direction * pitch + bases.find(({ item }) => item.role === "live").pose.x + distance;
      paint(incoming, edgePose(x, pitch, clamp(1 - Math.abs(x) / pitch, 0, 1)));
    }
  }

  function chooseNeighbor(direction) {
    if (gesture.incoming) remove(gesture.incoming);
    gesture.direction = direction;
    gesture.item = getNeighbor(direction);
    gesture.incoming = gesture.item && !reducedMotion.matches ? neighbor(gesture.item) : null;
    const width = gesture.incoming?.pane.offsetWidth || content.offsetWidth;
    gesture.pitch = Math.max(content.offsetWidth, width) + Math.min(64, stage.clientWidth * 0.1);
    if (gesture.incoming) {
      const base = gesture.bases.find(({ item }) => item.role === "live").pose;
      // Cancellation can arrive before the first drag frame. Keep the neighbor
      // hidden at its entry edge until that frame paints the finger's progress.
      paint(gesture.incoming, edgePose(direction * gesture.pitch + base.x, gesture.pitch));
    }
    limitSnapshots();
  }

  function releaseVelocity(event) {
    const history = gesture.history;
    const latest = history[history.length - 1];
    // pointerup commonly repeats the last coordinate one or two frames later.
    // Do not mistake that dispatch gap for a stopped finger or lose a reversal.
    if (Math.abs(event.clientX - latest.x) > 0.5) history.push({ x: event.clientX, time: event.timeStamp });
    const last = history[history.length - 1];
    const first = history.find((sample) => sample.time >= last.time - 60) || history[0];
    const elapsed = last.time - first.time;
    const idle = Math.max(0, event.timeStamp - last.time);
    if (elapsed < 8 || idle > 100) return 0;
    const velocity = (last.x - first.x) / elapsed * 1000 * Math.exp(-OMEGA * idle / 1000);
    return clamp(velocity, -gesture.pitch * 8, gesture.pitch * 8);
  }

  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) { if (gesture) resume(); return; }
    if (!preview.matches(":popover-open") || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.pointerType === "mouse" && !event.target.closest(".archive-preview__cover-link")) return;
    // Touch and mouse each have a primary pointer; only the gesture's owner
    // may move these panes. Non-primary touches above still allow pinch zoom.
    if (gesture) { if (event.cancelable) event.preventDefault(); return; }
    suppressClick = 0;
    stopScheduled();
    track(content, "live");
    if (!reducedMotion.matches) freezeAll();
    const bounds = stage.getBoundingClientRect();
    gesture = {
      id: event.pointerId, startX: event.clientX, startY: event.clientY, dx: 0, horizontal: false,
      width: bounds.width, height: bounds.height,
      pitch: content.offsetWidth + Math.min(64, stage.clientWidth * 0.1), incoming: null,
      bases: [...tracks.values()].map((item) => ({ item, pose: { ...(item.pose || REST) } })),
      history: [{ x: event.clientX, time: event.timeStamp }],
    };
  });

  stage.addEventListener("pointermove", (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.startX, dy = event.clientY - gesture.startY;
    gesture.history.push({ x: event.clientX, time: event.timeStamp });
    gesture.history = gesture.history.filter((sample) => sample.time >= event.timeStamp - 100);
    if (!gesture.horizontal) {
      if (Math.abs(dy) >= 10 && Math.abs(dy) > Math.abs(dx)) { resume(); return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
      gesture.horizontal = true;
      stage.setPointerCapture(event.pointerId);
      preview.dataset.previewDragging = "";
      chooseNeighbor(dx < 0 ? 1 : -1);
    } else if (Math.abs(dx) >= 10 && (dx < 0 ? 1 : -1) !== gesture.direction) {
      chooseNeighbor(dx < 0 ? 1 : -1);
    }
    gesture.dx = dx;
    if (event.cancelable) event.preventDefault();
    if (!dragFrame) dragFrame = requestAnimationFrame(applyDrag);
  });

  stage.addEventListener("pointerup", (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    if (!gesture.horizontal) { if (reducedMotion.matches) releaseGesture(); else resume(); return; }
    cancelAnimationFrame(dragFrame);
    gesture.dx = event.clientX - gesture.startX;
    if (Math.abs(gesture.dx) >= 10 && (gesture.dx < 0 ? 1 : -1) !== gesture.direction) {
      chooseNeighbor(gesture.dx < 0 ? 1 : -1);
    }
    applyDrag();
    const velocity = releaseVelocity(event);
    const projected = gesture.dx + velocity / 1000 * 0.99 / (1 - 0.99);
    const reversing = gesture.dx * velocity < 0 && Math.abs(velocity) > 350;
    const accepted = gesture.item && !reversing && Math.abs(gesture.dx) > 18 && -Math.sign(projected) === gesture.direction && Math.abs(projected) >= gesture.pitch * 0.22;
    suppressClick = performance.now() + 350;
    if (reducedMotion.matches) {
      const item = gesture.item;
      releaseGesture();
      reset();
      if (accepted) commit(item, { immediate: true });
      return;
    }
    const live = tracks.get(content);
    live.velocity = gestureVelocity(velocity, live.pose, gesture.pitch);
    for (const { item } of gesture.bases) if (item.role !== "live") item.velocity = gestureVelocity(velocity, item.pose, gesture.pitch);
    if (gesture.incoming) gesture.incoming.velocity = gestureVelocity(velocity, gesture.incoming.pose, gesture.pitch);
    if (accepted) navigate(gesture.item, gesture.direction, gesture);
    else resume(live.velocity);
  });

  const cancelPointer = (event) => { if (gesture?.id === event.pointerId) { if (reducedMotion.matches) releaseGesture(); else resume(); } };
  stage.addEventListener("pointercancel", cancelPointer);
  stage.addEventListener("lostpointercapture", (event) => {
    // Moving touch's implicit capture from the image to the stage also emits
    // lostpointercapture on the image. Only losing our own capture cancels.
    if (event.target === stage && !stage.hasPointerCapture(event.pointerId)) cancelPointer(event);
  });
  stage.addEventListener("dragstart", (event) => { if (event.target.closest(".archive-preview__cover-link")) event.preventDefault(); });
  preview.addEventListener("click", (event) => {
    if ((gesture?.horizontal || performance.now() <= suppressClick) && stage.contains(event.target)) {
      suppressClick = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  const resizeObserver = new ResizeObserver(() => {
    if (!preview.isConnected) { resizeObserver.disconnect(); return; }
    if (!preview.matches(":popover-open") || (!layer && !gesture)) return;
    const bounds = stage.getBoundingClientRect();
    const reference = layer ? { width: parseFloat(layer.style.width), height: parseFloat(layer.style.height) } : gesture;
    if (reference && (Math.abs(bounds.width - reference.width) > 1 || Math.abs(bounds.height - reference.height) > 1)) reset();
  });
  resizeObserver.observe(stage);
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) reset(); });

  return {
    navigate, reset,
    close() {
      stopScheduled();
      releaseGesture();
      freezeAll();
      closeTimer = setTimeout(reset, 180);
    },
  };
}
