import { attachViewerZoom } from "./gallery-zoom.js";

export function createGalleryViewer(viewer, { onShow, onLoad, onClose } = {}) {
  if (!viewer || typeof viewer.showModal !== "function") return null;

  const stage = viewer.querySelector("[data-viewer-stage]");
  const photoFrame = viewer.querySelector("[data-viewer-photo]");
  const previous = viewer.querySelector("[data-viewer-previous]");
  const next = viewer.querySelector("[data-viewer-next]");
  const zoomInBtn = viewer.querySelector("[data-viewer-zoom-in]");
  const zoomOutBtn = viewer.querySelector("[data-viewer-zoom-out]");
  const zoomResetBtn = viewer.querySelector("[data-viewer-zoom-reset]");
  const closeBtn = viewer.querySelector("[data-viewer-close]");
  const fields = Object.fromEntries(
    ["title", "meta", "original", "counter", "map"].map((name) => [name, viewer.querySelector(`[data-viewer-${name}]`)]),
  );

  let items = [];
  let active = 0;
  let trigger = null;

  function updateZoomUi(scale) {
    const zoomed = scale > 1.02;
    if (zoomResetBtn) {
      zoomResetBtn.hidden = !zoomed;
      zoomResetBtn.textContent = `${Math.round(scale * 100)}%`;
    }
    if (zoomOutBtn) zoomOutBtn.disabled = scale <= 1.02;
    if (zoomInBtn) zoomInBtn.disabled = scale >= 4.95;
  }

  const zoom = attachViewerZoom(viewer, stage, photoFrame, {
    onZoomChange: updateZoomUi,
    onSwipe: (dir) => show(active + dir),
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

  function show(index) {
    if (index < 0 || index >= items.length) return;
    active = index;
    zoom.reset(false);
    const item = items[index];
    onShow?.(item);

    const preview = new Image();
    preview.alt = item.title;
    photoFrame.style.backgroundImage = item.placeholder ? `url('${item.placeholder}')` : "none";
    photoFrame.style.backgroundSize = "cover";
    photoFrame.style.backgroundPosition = "center";
    preview.src = item.thumbSrc || "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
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
      const parts = [item.date, item.location].filter(Boolean);
      fields.meta.textContent = parts.join(" · ");
      fields.meta.hidden = !parts.length;
    }
    if (fields.original) fields.original.href = item.original || item.src;
    if (fields.counter) fields.counter.textContent = `${String(index + 1).padStart(3, "0")} / ${String(items.length).padStart(3, "0")}`;
    if (fields.map) {
      const hasCoords = item.latitude != null && item.longitude != null && item.latitude !== "" && item.longitude !== "";
      fields.map.hidden = !hasCoords;
      if (hasCoords) fields.map.href = `https://maps.apple.com/?ll=${item.latitude},${item.longitude}`;
    }
    if (previous) previous.disabled = index === 0;
    if (next) next.disabled = index === items.length - 1;
    updateZoomUi(1);
    fitPhoto();
  }

  previous?.addEventListener("click", () => show(active - 1));
  next?.addEventListener("click", () => show(active + 1));
  zoomInBtn?.addEventListener("click", () => zoom.zoomBy(1.5));
  zoomOutBtn?.addEventListener("click", () => zoom.zoomBy(1 / 1.5));
  zoomResetBtn?.addEventListener("click", () => zoom.reset(true));
  closeBtn?.addEventListener("click", () => viewer.close());

  viewer.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(active + (event.key === "ArrowLeft" ? -1 : 1));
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
    zoom.reset(false);
    photoFrame.querySelector("img")?.remove();
    trigger?.focus({ preventScroll: true });
    trigger = null;
    onClose?.();
  });

  return {
    open(list, index = 0, triggerEl = null) {
      if (!list?.length) return;
      items = list;
      trigger = triggerEl;
      show(Math.max(0, Math.min(index, list.length - 1)));
      if (!viewer.open) viewer.showModal();
      fitPhoto();
    },
    isOpen: () => viewer.open,
  };
}
