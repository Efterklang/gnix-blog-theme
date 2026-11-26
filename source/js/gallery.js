import { createImageQueue } from "./gallery-image-queue.js";

function initGallery() {
  const root = document.querySelector("[data-gallery]");
  if (!root) return;
  const filters = [...document.querySelectorAll("[data-gallery-year]")];
  const navigation = document.getElementById("gallery-navigation");
  const navigationTrigger = document.querySelector("[data-gallery-context]");
  const contextLabel = document.querySelector("[data-gallery-context-label]");
  const yearValue = document.querySelector("[data-gallery-year-value]");
  function positionNavigation() {
    if (!navigation || !navigationTrigger) return;
    const rect = navigationTrigger.getBoundingClientRect();
    const left = Math.max(16, Math.min(rect.left, innerWidth - Math.min(272, innerWidth - 32) - 16));
    navigation.style.setProperty("--popup-inset", `${rect.bottom + 6}px auto auto ${left}px`);
  }
  navigation?.addEventListener("beforetoggle", (event) => {
    if (event.newState === "open") {
      positionNavigation();
      navigation.classList.toggle("gallery-navigation--instant", navigationTrigger.matches(":focus-visible"));
    }
  });
  navigation?.addEventListener("toggle", (event) => {
    const open = event.newState === "open";
    navigationTrigger.setAttribute("aria-expanded", String(open));
    if (open && navigationTrigger.matches(":focus-visible")) navigation.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
  });
  navigation?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      navigation.hidePopover();
      navigationTrigger.focus({ preventScroll: true });
      return;
    }
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const horizontal = ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key);
    const group = horizontal ? event.target.closest("nav") || navigation : navigation;
    const controls = [...group.querySelectorAll("a, button:not(:disabled)")];
    const current = controls.indexOf(document.activeElement);
    const index = event.key === "Home" ? 0 : event.key === "End" ? controls.length - 1 : (current + (["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1) + controls.length) % controls.length;
    event.preventDefault();
    controls[index]?.focus({ preventScroll: true });
  });
  window.addEventListener("resize", () => { if (navigation?.matches(":popover-open")) positionNavigation(); }, { passive: true });
  const empty = root.querySelector("[data-gallery-empty]");
  const overview = root.dataset.galleryMode === "topics" || root.dataset.galleryMode === "locations";
  const grid = root.querySelector(overview ? "[data-gallery-topics]" : "[data-gallery-grid]");
  const entries = [...grid.querySelectorAll(overview ? "[data-gallery-topic]" : "[data-gallery-photo]")].map((element) => ({
    element,
    image: element.querySelector("img"),
    ratio: Number(element.dataset.ratio),
  }));
  const entryByImage = new Map(entries.map((entry) => [entry.image, entry]));
  const viewer = root.querySelector("[data-gallery-viewer]");
  const siteMenu = document.getElementById("navbar-menu");
  let menuOpen = siteMenu?.matches(":popover-open") || false;
  let visible = entries;
  let year = "all";
  let lastWidth = 0;
  let resizeFrame = 0;
  async function finishImage(entry) {
    if (entry.image.naturalWidth <= 1) return;
    try { await entry.image.decode(); } catch { return; }
    entry.image.parentElement.style.backgroundImage = "none";
    entry.image.style.removeProperty("aspect-ratio");
    const ratio = entry.image.naturalWidth / entry.image.naturalHeight;
    if (Math.abs(ratio - entry.ratio) > 0.005) {
      entry.ratio = ratio;
      if (!resizeFrame) resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; layout(); });
    }
  }
  const imageQueue = createImageQueue({
    isPaused: () => menuOpen || viewer?.open,
    canStart: (entry) => {
      if (entry.element.hidden || !entry.image.dataset.gallerySrc) return false;
      const rect = entry.image.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < innerHeight;
    },
    load: async (entry) => {
      const image = entry.image;
      if (!image.dataset.gallerySrc) return;
      const loaded = await new Promise((resolve) => {
        function settle(ok) {
          image.removeEventListener("load", onLoad);
          image.removeEventListener("error", onError);
          resolve(ok);
        }
        const onLoad = () => { if (image.naturalWidth > 1) settle(true); };
        const onError = () => settle(false);
        image.addEventListener("load", onLoad);
        image.addEventListener("error", onError);
        // IntersectionObserver and the queue own visibility; prevent native lazy
        // loading from holding a queue slot if the user scrolls away mid-request.
        image.loading = "eager";
        image.src = image.dataset.gallerySrc;
        delete image.dataset.gallerySrc;
        imageObserver?.unobserve(image);
      });
      if (loaded) await finishImage(entry);
    },
  });
  function loadImage(image) {
    if (image.dataset.gallerySrc) imageQueue.loadNow(entryByImage.get(image));
  }
  siteMenu?.addEventListener("beforetoggle", (event) => {
    menuOpen = event.newState === "open";
    if (!menuOpen) imageQueue.resume();
  });
  // Activate sources only after the final geometry is known, inside the viewport.
  // Inline ThumbHash backgrounds are already visible without any extra image requests.
  const imageObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((changes) => {
    for (const change of changes) {
      const entry = entryByImage.get(change.target);
      if (change.isIntersecting) imageQueue.enqueue(entry);
      else imageQueue.remove(entry);
    }
  }, { rootMargin: "0px" }) : null;
  function observeImages() {
    imageQueue.clear();
    imageObserver?.disconnect();
    for (const entry of visible) if (entry.image.dataset.gallerySrc) {
      if (imageObserver) imageObserver.observe(entry.image);
      else imageQueue.enqueue(entry);
    }
  }
  if (!imageObserver) window.addEventListener("scroll", observeImages, { passive: true });

  function layout() {
    const width = grid.clientWidth;
    if (!width) return;
    lastWidth = width;
    const gap = Number.parseFloat(getComputedStyle(grid).columnGap) || 12;
    const columns = width < 1020 ? 2 : 3;
    const columnWidth = (width - gap * (columns - 1)) / columns;
    const heights = Array(columns).fill(0);
    const focused = grid.contains(document.activeElement) ? document.activeElement : null;
    const shown = new Set(visible);
    for (const entry of entries) entry.element.hidden = !shown.has(entry);
    for (const entry of visible) {
      const column = heights.indexOf(Math.min(...heights));
      entry.element.style.width = `${columnWidth}px`;
      entry.element.style.left = `${column * (columnWidth + gap)}px`;
      entry.element.style.top = `${heights[column]}px`;
      heights[column] += columnWidth / entry.ratio + gap;
    }
    grid.style.height = `${Math.max(0, ...heights) - (visible.length ? gap : 0)}px`;
    grid.dataset.masonry = "";
    focused?.focus({ preventScroll: true });
    observeImages();
  }

  function applyFilters() {
    const params = new URL(location.href).searchParams;
    year = filters.some((filter) => filter.dataset.galleryYear === params.get("year")) ? params.get("year") : "all";
    const topics = new Set((params.get("topics") || "").split(",").filter(Boolean));
    visible = entries.filter(({ element }) => {
      const matchesYear = year === "all" || (overview ? element.dataset.years.split(",").includes(year) : element.dataset.year === year);
      const matchesTopic = !topics.size || topics.has(overview ? element.dataset.galleryTopic : element.dataset.topic);
      return matchesYear && matchesTopic;
    });
    if (overview) {
      const shown = new Set(visible);
      for (const entry of entries) entry.element.hidden = !shown.has(entry);
    }
    for (const filter of filters) {
      filter.disabled = false;
      filter.setAttribute("aria-pressed", String(filter.dataset.galleryYear === year));
    }
    if (yearValue) {
      yearValue.hidden = year === "all";
      yearValue.textContent = year === "all" ? "" : year;
    }
    if (contextLabel && navigationTrigger) navigationTrigger.setAttribute("aria-label", `${contextLabel.dataset.default}${year === "all" ? "" : ` · ${year}`}`);
    empty.hidden = visible.length > 0;
    layout();
  }
  document.querySelector(".gallery-years")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-gallery-year]");
    if (!button || button.getAttribute("aria-pressed") === "true") return;
    const url = new URL(location.href);
    if (button.dataset.galleryYear === "all") url.searchParams.delete("year");
    else url.searchParams.set("year", button.dataset.galleryYear);
    history.replaceState(null, "", url);
    applyFilters();
    if (navigation?.matches(":popover-open")) navigation.hidePopover();
    navigationTrigger?.focus({ preventScroll: true });
  });
  window.addEventListener("popstate", applyFilters);
  applyFilters();
  new ResizeObserver((changes) => {
    if (Math.abs(changes[0].contentRect.width - lastWidth) <= 1 || resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; layout(); });
  }).observe(grid);

  if (!viewer || typeof viewer.showModal !== "function") return;
  const stage = viewer.querySelector("[data-viewer-stage]");
  const photoFrame = viewer.querySelector("[data-viewer-photo]");
  const previous = viewer.querySelector("[data-viewer-previous]");
  const next = viewer.querySelector("[data-viewer-next]");
  let active = 0;
  let trigger = null;
  let touch = null;
  const fields = Object.fromEntries(["title", "original", "counter", "map"].map((name) => [name, viewer.querySelector(`[data-viewer-${name}]`)]));

  function fitViewerPhoto() {
    if (!viewer.open || !visible[active]) return;
    const styles = getComputedStyle(stage);
    const height = stage.clientHeight - Number.parseFloat(styles.paddingTop) - Number.parseFloat(styles.paddingBottom);
    const width = Math.min(stage.clientWidth, height * visible[active].ratio);
    photoFrame.style.width = `${width}px`;
    photoFrame.style.height = `${width / visible[active].ratio}px`;
  }
  new ResizeObserver(fitViewerPhoto).observe(stage);

  function show(index) {
    if (index < 0 || index >= visible.length) return;
    active = index;
    const { element: photo, image: thumbnail } = visible[index];
    loadImage(thumbnail);
    const preview = new Image();
    preview.alt = photo.dataset.title;
    photoFrame.style.backgroundImage = thumbnail.parentElement.style.backgroundImage;
    photoFrame.style.backgroundSize = "cover";
    photoFrame.style.backgroundPosition = "center";
    preview.src = thumbnail.currentSrc && !thumbnail.currentSrc.startsWith("data:") ? thumbnail.currentSrc : thumbnail.src;
    photoFrame.querySelector("img")?.remove();
    photoFrame.prepend(preview);
    const image = new Image();
    image.alt = photo.dataset.title;
    image.decoding = "async";
    image.onload = async () => {
      try { await image.decode(); } catch { return; }
      if (photoFrame.querySelector("img") === preview) {
        preview.replaceWith(image);
        photoFrame.style.backgroundImage = "none";
      }
    };
    image.src = photo.querySelector("a").href;
    fields.title.textContent = photo.dataset.title;
    fields.original.href = photo.querySelector("a").dataset.original;
    fields.counter.textContent = `${String(index + 1).padStart(3, "0")} / ${String(visible.length).padStart(3, "0")}`;
    fields.map.hidden = !photo.hasAttribute("data-latitude");
    if (!fields.map.hidden) fields.map.href = `https://maps.apple.com/?ll=${photo.dataset.latitude},${photo.dataset.longitude}`;
    previous.disabled = index === 0;
    next.disabled = index === visible.length - 1;
    fitViewerPhoto();
  }
  grid.addEventListener("click", (event) => {
    const link = event.target.closest(".gallery-image-link");
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    trigger = link;
    show(visible.findIndex((entry) => entry.element === link.closest("[data-gallery-photo]")));
    viewer.showModal();
    fitViewerPhoto();
  });
  previous.addEventListener("click", () => show(active - 1));
  next.addEventListener("click", () => show(active + 1));
  viewer.querySelector("[data-viewer-close]").addEventListener("click", () => viewer.close());
  // Closing stays explicit so a touch gesture on the photograph cannot dismiss it accidentally.
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(active + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.isPrimary) { touch = null; return; }
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }, { passive: true });
  stage.addEventListener("pointerup", (event) => {
    if (!touch || touch.id !== event.pointerId) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(active + (dx < 0 ? 1 : -1));
  }, { passive: true });
  stage.addEventListener("pointercancel", () => { touch = null; }, { passive: true });
  viewer.addEventListener("close", () => {
    photoFrame.querySelector("img")?.remove();
    touch = null;
    trigger?.focus({ preventScroll: true });
    imageQueue.resume();
  });
}

(window.__gnixPrerender?.runWhenActivated || ((callback) => callback()))(initGallery);
