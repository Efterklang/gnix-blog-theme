import { attachViewerZoom } from "./gallery-zoom.js";

const EMPTY_GIF = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function visibleRectOf(el) {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
  return r;
}

export function createGalleryViewer(viewer, { onShow, onLoad, onClose } = {}) {
  if (!viewer || typeof viewer.showModal !== "function") return null;

  const stage = viewer.querySelector("[data-viewer-stage]");
  const photoFrame = viewer.querySelector("[data-viewer-photo]");
  const strip = viewer.querySelector("[data-viewer-strip]");
  const previous = viewer.querySelector("[data-viewer-previous]");
  const next = viewer.querySelector("[data-viewer-next]");
  const previousEdge = viewer.querySelector("[data-viewer-previous-edge]");
  const nextEdge = viewer.querySelector("[data-viewer-next-edge]");
  const zoomInBtn = viewer.querySelector("[data-viewer-zoom-in]");
  const zoomOutBtn = viewer.querySelector("[data-viewer-zoom-out]");
  const zoomResetBtn = viewer.querySelector("[data-viewer-zoom-reset]");
  const closeBtn = viewer.querySelector("[data-viewer-close]");
  const fields = Object.fromEntries(
    ["title", "meta", "album", "dimensions", "original", "counter", "map"].map((name) => [name, viewer.querySelector(`[data-viewer-${name}]`)]),
  );

  let items = [];
  let active = 0;
  let trigger = null;
  let stepAnim = null;
  let flipAnim = null;
  let closing = false;
  let closeFallbackTimer = 0;
  let backdropDown = null;
  let stripButtons = [];
  let activeThumb = null;
  const preloaded = new Set();
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  function cancelAnims() {
    stepAnim?.cancel();
    stepAnim = null;
    flipAnim?.cancel();
    flipAnim = null;
    clearTimeout(closeFallbackTimer);
    closeFallbackTimer = 0;
  }

  function preloadIndex(index) {
    const target = items[index];
    if (!target?.src || preloaded.has(target.src)) return;
    preloaded.add(target.src);
    const img = new Image();
    img.decoding = "async";
    img.src = target.src;
  }

  function updateZoomUi(scale) {
    const zoomed = scale > 1.02;
    if (zoomed) {
      stepAnim?.cancel();
      stepAnim = null;
      if (flipAnim) {
        flipAnim.cancel();
        flipAnim = null;
        viewer.classList.remove("is-flipping");
      }
    }
    if (zoomResetBtn) {
      zoomResetBtn.hidden = !zoomed;
      zoomResetBtn.textContent = `${Math.round(scale * 100)}%`;
    }
    if (zoomOutBtn) zoomOutBtn.disabled = scale <= 1.02;
    if (zoomInBtn) zoomInBtn.disabled = scale >= 4.95;
  }

  const zoom = attachViewerZoom(viewer, stage, photoFrame, {
    onZoomChange: updateZoomUi,
    onSwipe: (dir) => show(active + dir, dir),
    onDismiss: () => requestClose(),
  });

  function fitPhoto() {
    const item = items[active];
    if (!viewer.open || !item) return;
    const styles = getComputedStyle(stage);
    const height = stage.clientHeight - Number.parseFloat(styles.paddingTop) - Number.parseFloat(styles.paddingBottom);
    const ratio = item.ratio || 1;
    const width = Math.min(stage.clientWidth, height * ratio);
    photoFrame.style.width = `${width}px`;
    photoFrame.style.height = `${width / ratio}px`;
    zoom.reclamp();
  }
  new ResizeObserver(fitPhoto).observe(stage);

  function buildStrip() {
    stripButtons = [];
    activeThumb = null;
    if (!strip) return;
    if (items.length <= 1) {
      strip.hidden = true;
      strip.replaceChildren();
      return;
    }
    const frag = document.createDocumentFragment();
    items.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-viewer-thumb";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", "false");
      btn.setAttribute("aria-label", item.title || `Photograph ${index + 1}`);
      btn.dataset.stripIndex = String(index);
      btn.style.aspectRatio = String(clamp(item.ratio || 1.33, 0.65, 1.85));
      if (item.placeholder) btn.style.backgroundImage = `url('${item.placeholder}')`;
      const thumbSrc = item.thumbSrc || item.gridThumb || "";
      if (thumbSrc) {
        const img = document.createElement("img");
        img.src = thumbSrc;
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        btn.append(img);
      }
      stripButtons.push(btn);
      frag.append(btn);
    });
    strip.replaceChildren(frag);
    strip.hidden = false;
  }

  function syncStrip(index, smooth) {
    if (!strip || strip.hidden) return;
    const nextThumb = stripButtons[index] || null;
    if (activeThumb && activeThumb !== nextThumb) activeThumb.setAttribute("aria-selected", "false");
    activeThumb = nextThumb;
    if (!nextThumb) return;
    nextThumb.setAttribute("aria-selected", "true");
    nextThumb.scrollIntoView({ block: "nearest", inline: "center", behavior: smooth && !reducedMotion() ? "smooth" : "instant" });
  }

  strip?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-strip-index]");
    if (!btn) return;
    const index = Number(btn.dataset.stripIndex);
    if (!Number.isFinite(index) || index === active) return;
    show(index, index > active ? 1 : -1);
  });

  function resolveReturnTarget() {
    const entryEl = items[active]?.sourceEntry?.element;
    if (entryEl?.isConnected) return entryEl.querySelector(".gallery-image-link") || entryEl;
    return trigger?.isConnected ? trigger : null;
  }

  function requestClose() {
    if (!viewer.open || closing) return;
    closing = true;
    cancelAnims();

    if (reducedMotion() || typeof photoFrame.animate !== "function") {
      viewer.close();
      return;
    }

    const fromTransform = getComputedStyle(photoFrame).transform;
    const targetEl = resolveReturnTarget();
    const targetRect = zoom.getScale() <= 1.05 ? visibleRectOf(targetEl) : null;
    photoFrame.classList.remove("is-animating");
    photoFrame.style.transform = "";
    const baseRect = photoFrame.getBoundingClientRect();
    const startTransform = fromTransform && fromTransform !== "none" ? fromTransform : "translate3d(0, 0, 0) scale(1)";

    viewer.classList.add("is-closing", "is-flipping");
    const finish = () => {
      clearTimeout(closeFallbackTimer);
      closeFallbackTimer = 0;
      if (viewer.open) viewer.close();
    };

    if (targetRect && baseRect.width > 1) {
      const dx = targetRect.left + targetRect.width / 2 - (baseRect.left + baseRect.width / 2);
      const dy = targetRect.top + targetRect.height / 2 - (baseRect.top + baseRect.height / 2);
      const scale = clamp(targetRect.width / baseRect.width, 0.08, 1);
      flipAnim = photoFrame.animate(
        [
          { transform: startTransform, opacity: 1 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`, opacity: 0.2 },
        ],
        { duration: 220, easing: EASE_OUT, fill: "forwards" },
      );
    } else {
      flipAnim = photoFrame.animate(
        [
          { transform: startTransform, opacity: 1 },
          { transform: "translate3d(0, 12px, 0) scale(0.95)", opacity: 0 },
        ],
        { duration: 170, easing: EASE_OUT, fill: "forwards" },
      );
    }
    flipAnim.onfinish = finish;
    closeFallbackTimer = setTimeout(finish, 280);
  }

  function show(index, dir = 0) {
    if (index < 0 || index >= items.length || closing) return;
    active = index;
    stepAnim?.cancel();
    stepAnim = null;
    if (flipAnim) {
      flipAnim.cancel();
      flipAnim = null;
      viewer.classList.remove("is-flipping");
    }
    zoom.reset(false);
    const item = items[index];
    onShow?.(item);

    const preview = new Image();
    preview.alt = item.title;
    photoFrame.style.backgroundImage = item.placeholder ? `url('${item.placeholder}')` : "none";
    photoFrame.style.backgroundSize = "cover";
    photoFrame.style.backgroundPosition = "center";
    preview.src = item.thumbSrc || item.gridThumb || EMPTY_GIF;
    photoFrame.querySelector("img")?.remove();
    photoFrame.prepend(preview);

    const image = new Image();
    image.alt = item.title;
    image.decoding = "async";
    image.onload = async () => {
      try {
        await image.decode();
      } catch {
        return;
      }
      if (photoFrame.querySelector("img") === preview) {
        preview.replaceWith(image);
        photoFrame.style.backgroundImage = "none";
        if (image.naturalWidth > 1 && image.naturalHeight > 1) {
          item.ratio = image.naturalWidth / image.naturalHeight;
          fitPhoto();
        }
      }
      onLoad?.(item, image);
    };
    image.src = item.src;

    if (fields.title) fields.title.textContent = item.title;
    if (fields.meta) {
      const locPart = item.albumUrl ? item.city : item.location;
      const parts = [item.date, locPart].filter(Boolean);
      fields.meta.textContent = parts.join(" · ");
      fields.meta.hidden = !parts.length;
    }
    if (fields.album) {
      const hasAlbum = Boolean(item.albumUrl && item.albumTitle);
      fields.album.hidden = !hasAlbum;
      if (hasAlbum) {
        fields.album.href = item.albumUrl;
        fields.album.textContent = `${item.albumTitle} ↗`;
      }
    }
    if (fields.dimensions) {
      fields.dimensions.textContent = item.dimensions || "";
      fields.dimensions.hidden = !item.dimensions;
    }
    if (fields.original) fields.original.href = item.original || item.src;
    if (fields.counter) fields.counter.textContent = `${String(index + 1).padStart(3, "0")} / ${String(items.length).padStart(3, "0")}`;
    if (fields.map) {
      const hasCoords = item.latitude != null && item.longitude != null && item.latitude !== "" && item.longitude !== "";
      fields.map.hidden = !hasCoords;
      if (hasCoords) fields.map.href = `https://maps.apple.com/?ll=${item.latitude},${item.longitude}`;
    }
    const atStart = index === 0;
    const atEnd = index === items.length - 1;
    if (previous) previous.disabled = atStart;
    if (next) next.disabled = atEnd;
    if (previousEdge) previousEdge.disabled = atStart;
    if (nextEdge) nextEdge.disabled = atEnd;
    updateZoomUi(1);
    fitPhoto();
    syncStrip(index, dir !== 0);

    if (dir && viewer.open && !reducedMotion() && typeof photoFrame.animate === "function") {
      stepAnim = photoFrame.animate(
        [
          { opacity: 0.35, transform: `translate3d(${dir * 18}px, 0, 0)` },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 210, easing: EASE_OUT },
      );
      stepAnim.onfinish = () => { stepAnim = null; };
    }
    preloadIndex(index + 1);
    preloadIndex(index - 1);
  }

  previous?.addEventListener("click", () => show(active - 1, -1));
  next?.addEventListener("click", () => show(active + 1, 1));
  previousEdge?.addEventListener("click", () => show(active - 1, -1));
  nextEdge?.addEventListener("click", () => show(active + 1, 1));
  zoomInBtn?.addEventListener("click", () => zoom.zoomBy(1.5));
  zoomOutBtn?.addEventListener("click", () => zoom.zoomBy(1 / 1.5));
  zoomResetBtn?.addEventListener("click", () => zoom.reset(true));
  closeBtn?.addEventListener("click", requestClose);

  stage?.addEventListener("pointerdown", (event) => {
    backdropDown = event.target === stage && zoom.getScale() <= 1.02 ? { x: event.clientX, y: event.clientY } : null;
  }, { capture: true });
  stage?.addEventListener("click", (event) => {
    const start = backdropDown;
    backdropDown = null;
    if (!start || zoom.getScale() > 1.02) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
    requestClose();
  });

  viewer.addEventListener("cancel", (event) => {
    if (reducedMotion() || typeof photoFrame.animate !== "function") return;
    event.preventDefault();
    requestClose();
  });

  viewer.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const dir = event.key === "ArrowLeft" ? -1 : 1;
      show(active + dir, dir);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoom.zoomBy(1.5);
    } else if (event.key === "-") {
      event.preventDefault();
      zoom.zoomBy(1 / 1.5);
    } else if (event.key === "0") {
      event.preventDefault();
      zoom.reset(true);
    }
  });

  viewer.addEventListener("close", () => {
    const focusTarget = resolveReturnTarget() || trigger;
    closing = false;
    cancelAnims();
    backdropDown = null;
    viewer.classList.remove("is-closing", "is-flipping", "is-dragging");
    viewer.style.removeProperty("--viewer-drag-alpha");
    zoom.reset(false);
    photoFrame.querySelector("img")?.remove();
    strip?.replaceChildren();
    stripButtons = [];
    activeThumb = null;
    focusTarget?.focus({ preventScroll: true });
    trigger = null;
    onClose?.();
  });

  return {
    open(list, index = 0, triggerEl = null) {
      if (!list?.length) return;
      closing = false;
      cancelAnims();
      const fromRect = visibleRectOf(triggerEl);
      items = list;
      trigger = triggerEl;
      const startIndex = Math.max(0, Math.min(index, list.length - 1));
      buildStrip();
      show(startIndex, 0);

      const canFlip = Boolean(fromRect && !reducedMotion() && typeof photoFrame.animate === "function");
      if (canFlip) viewer.classList.add("is-flipping");
      if (!viewer.open) viewer.showModal();
      fitPhoto();
      syncStrip(startIndex, false);

      if (canFlip) {
        const toRect = photoFrame.getBoundingClientRect();
        if (toRect.width > 1) {
          const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
          const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
          const scale = clamp(fromRect.width / toRect.width, 0.08, 1);
          flipAnim = photoFrame.animate(
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})` },
              { transform: "translate3d(0, 0, 0) scale(1)" },
            ],
            { duration: 300, easing: EASE_OUT },
          );
          flipAnim.onfinish = () => {
            flipAnim = null;
            viewer.classList.remove("is-flipping");
          };
        } else {
          viewer.classList.remove("is-flipping");
        }
      }
    },
    isOpen: () => viewer.open,
  };
}
