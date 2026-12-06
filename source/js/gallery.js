import { galleryFilterUrl, matchesGalleryFilters, parseGalleryFilters, sameGalleryFilters } from "./gallery-filters.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { attachGridZoom } from "./gallery-zoom.js";
import { getNavbarBreadcrumb } from "./main.js";

const ZOOM_STORAGE_KEY = "gnix:gallery-zoom";
const ALBUM_ZOOM_STORAGE_KEY = "gnix:gallery-album-zoom";
const GRID_THUMB_MAX_DIM = 720;
const DATE_TILE_RATIO = 16 / 10;
const ALBUM_TILE_RATIO = 4 / 3;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function photoColumnBounds(width) {
  if (width < 600) return { min: 1, base: 2, max: 4 };
  if (width < 1020) return { min: 1, base: 2, max: 5 };
  return { min: 1, base: 3, max: 6 };
}

function albumColumnBounds(width) {
  if (width < 600) return { min: 1, base: 2, max: 3 };
  if (width < 1020) return { min: 2, base: 3, max: 4 };
  return { min: 2, base: 4, max: 5 };
}

function readZoomOffset(key) {
  try {
    const raw = Number.parseInt(sessionStorage.getItem(key) || "0", 10);
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

function saveZoomOffset(key, value) {
  try {
    sessionStorage.setItem(key, String(value));
  } catch {
    // Ignore restricted storage modes.
  }
}

// Decode & downscale 12–24MP originals directly off-main-thread via fetch +
// createImageBitmap into crisp <=720px WebP blobs (fresh canvas per image so
// concurrent loads never race, and zero CORS cache collision with <img>).
const createdBlobUrls = [];

async function fetchDownscaledThumb(src, expectedRatio) {
  if (typeof createImageBitmap !== "function") return null;
  const response = await fetch(src, { mode: "cors", credentials: "omit" });
  if (!response.ok) return null;
  const sourceBlob = await response.blob();
  const full = await createImageBitmap(sourceBlob);
  const nw = full.width;
  const nh = full.height;
  if (!nw || !nh) {
    full.close();
    return null;
  }
  const ratio = nw / nh;
  let bitmap = full;
  if (nw > GRID_THUMB_MAX_DIM || nh > GRID_THUMB_MAX_DIM) {
    const scale = GRID_THUMB_MAX_DIM / Math.max(nw, nh);
    const tw = Math.max(1, Math.round(nw * scale));
    const th = Math.max(1, Math.round(nh * scale));
    full.close();
    bitmap = await createImageBitmap(sourceBlob, { resizeWidth: tw, resizeHeight: th, resizeQuality: "medium" });
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return null;
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const webpBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (!webpBlob) return null;
  const url = URL.createObjectURL(webpBlob);
  createdBlobUrls.push(url);
  return { url, ratio: ratio || expectedRatio };
}

function loadDetachedImage(src) {
  return new Promise((resolve, reject) => {
    const loader = new Image();
    loader.decoding = "async";
    loader.onload = async () => {
      if (loader.naturalWidth <= 1) {
        reject(new Error("Empty image"));
        return;
      }
      try {
        await loader.decode();
      } catch {
        // Still usable if already loaded.
      }
      resolve({ url: src, ratio: loader.naturalWidth / loader.naturalHeight });
    };
    loader.onerror = () => reject(new Error("Image load failed"));
    loader.src = src;
  });
}

async function loadGridImageWithRetry(src, expectedRatio) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, attempt === 1 ? 400 : 1200));
    try {
      const thumb = await fetchDownscaledThumb(src, expectedRatio);
      if (thumb) return thumb;
    } catch {
      // Fall back to standard detached Image load without CORS restrictions.
    }
    try {
      return await loadDetachedImage(src);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Unable to load image");
}

window.addEventListener("pagehide", () => {
  for (const url of createdBlobUrls) URL.revokeObjectURL(url);
  createdBlobUrls.length = 0;
});

function initGallery() {
  const root = document.querySelector("[data-gallery]");
  if (!root) return;

  const mode = root.dataset.galleryMode || "time";
  const isMap = mode === "map";
  const overview = mode === "topics" || mode === "locations";
  const removeFilterLabel = root.dataset.removeFilterLabel || "Remove filter";

  const viewPopover = document.querySelector("[data-gallery-view-popover]");
  const viewTrigger = document.querySelector("[data-gallery-view-trigger]");
  const viewLinks = [...document.querySelectorAll("[data-gallery-view-link]")];
  const sheet = document.querySelector("[data-filter-sheet]");
  const sheetTrigger = document.querySelector("[data-filter-sheet-trigger]");
  const sheetFooter = sheet?.querySelector("[data-sheet-footer]");
  const sheetStatus = sheet?.querySelector("[data-sheet-status]");
  const albumEmpty = sheet?.querySelector("[data-gallery-album-empty]");
  const filterBadge = document.querySelector("[data-filter-badge]");
  const chipsBar = root.querySelector("[data-gallery-chips]");
  const chipsList = root.querySelector("[data-gallery-chips-list]");
  const clearButtons = [...document.querySelectorAll("[data-gallery-clear]")];
  const topicSearch = sheet?.querySelector("[data-gallery-topic-search]");
  const yearControls = [...(sheet?.querySelectorAll("[data-gallery-year]") || [])];
  const topicControls = [...(sheet?.querySelectorAll("[data-gallery-topic-filter]") || [])];
  const placeControls = [...(sheet?.querySelectorAll("[data-gallery-place-filter]") || [])];
  const backLinks = [...document.querySelectorAll("[data-gallery-back]")];
  const countEl = root.querySelector("[data-gallery-count]");
  const headerEl = root.querySelector(".gallery-header");
  const titleText = root.querySelector(".gallery-title")?.textContent?.trim() || "";
  const breadcrumb = getNavbarBreadcrumb();

  let activeScrollYear = "";
  let headerPassed = false;
  let lastFilterState = null;

  function updateNavbarContext(state, visibleCount) {
    if (!breadcrumb) return;
    const chips = state ? activeFilterEntries(state) : [];
    if (chips.length) {
      const lead = chips.find((c) => c.key !== "year")?.label || chips[0].label;
      breadcrumb.setLabel(`${lead} · ${visibleCount}`);
      return;
    }
    if (!headerPassed) {
      breadcrumb.setLabel(null);
      return;
    }
    if (mode === "time") {
      breadcrumb.setLabel(activeScrollYear ? `${titleText} · ${activeScrollYear}` : titleText || null);
      return;
    }
    breadcrumb.setLabel(titleText ? `${titleText} · ${visibleCount}` : null);
  }

  viewPopover?.addEventListener("toggle", (event) => {
    viewTrigger?.setAttribute("aria-expanded", String(event.newState === "open"));
  });

  // Dismiss open gallery popovers on outside tap/click without click-through.
  const galleryPopovers = [sheet, viewPopover].filter(Boolean);
  let dismissedPointerId = null;
  let blockOutsideClick = false;
  let clearBlockTimer = 0;

  document.addEventListener("pointerdown", (event) => {
    const open = galleryPopovers.find((popover) => popover.matches(":popover-open"));
    if (!open || open.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    dismissedPointerId = event.pointerId;
    blockOutsideClick = true;
    clearTimeout(clearBlockTimer);
    open.hidePopover();
  }, { capture: true });

  function finishOutsideDismiss(event) {
    if (dismissedPointerId === null || event.pointerId !== dismissedPointerId) return;
    dismissedPointerId = null;
    clearTimeout(clearBlockTimer);
    clearBlockTimer = setTimeout(() => {
      blockOutsideClick = false;
    }, 120);
  }
  document.addEventListener("pointerup", finishOutsideDismiss, { capture: true, passive: true });
  document.addEventListener("pointercancel", finishOutsideDismiss, { capture: true, passive: true });

  document.addEventListener("click", (event) => {
    if (!blockOutsideClick) return;
    blockOutsideClick = false;
    clearTimeout(clearBlockTimer);
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true });

  const views = new Map([
    ["time", new URL(root.dataset.galleryUrlTime || "/gallery/", location.href).href],
    ["topics", new URL(root.dataset.galleryUrlTopics || "/gallery/albums/", location.href).href],
    ["map", new URL(root.dataset.galleryUrlMap || "/gallery/map/", location.href).href],
  ]);

  const defaultView = isMap ? "map" : mode === "topics" ? "topics" : "time";
  const knownYears = [...new Set(yearControls.map((button) => button.dataset.galleryYear).filter((year) => year && year !== "all"))];
  let applyFilters = () => {};

  const readFilters = () =>
    parseGalleryFilters(
      location.search,
      { view: defaultView, topic: root.dataset.galleryTopic, place: root.dataset.galleryPlace },
      knownYears,
    );

  function labelForValue(controls, attribute, id) {
    const match = controls.find((button) => button.dataset[attribute] === id);
    if (!match) return id;
    const labelSpan = match.querySelector(".gallery-sheet__cell-name") || match.querySelector("span:first-child");
    return (labelSpan || match).textContent.trim();
  }

  function activeFilterEntries(state) {
    const chips = [];
    if (state.year !== "all") {
      chips.push({ key: "year", value: state.year, label: state.year });
    }
    for (const id of state.places) {
      if (id === root.dataset.galleryPlace && state.places.size === 1) continue;
      chips.push({ key: "places", value: id, label: labelForValue(placeControls, "galleryPlaceFilter", id) });
    }
    for (const id of state.topics) {
      if (id === root.dataset.galleryTopic && state.topics.size === 1) continue;
      chips.push({ key: "topics", value: id, label: labelForValue(topicControls, "galleryTopicFilter", id) });
    }
    return chips;
  }

  function renderChips(state) {
    if (!chipsBar || !chipsList) return;
    const chips = activeFilterEntries(state);
    chipsList.replaceChildren();
    for (const chip of chips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-chip";
      btn.dataset.removeKey = chip.key;
      btn.dataset.removeValue = chip.value;
      btn.setAttribute("aria-label", `${removeFilterLabel}: ${chip.label}`);

      const text = document.createElement("span");
      text.textContent = chip.label;
      const close = document.createElement("span");
      close.className = "gallery-chip__x";
      close.setAttribute("aria-hidden", "true");
      close.textContent = "×";
      btn.append(text, close);
      chipsList.append(btn);
    }
    chipsBar.hidden = chips.length === 0;
  }

  function syncFilterControls(state) {
    for (const button of yearControls) {
      button.setAttribute("aria-pressed", String(button.dataset.galleryYear === state.year));
    }
    for (const [controls, selected, attribute] of [
      [topicControls, state.topics, "galleryTopicFilter"],
      [placeControls, state.places, "galleryPlaceFilter"],
    ]) {
      for (const button of controls) {
        button.setAttribute("aria-pressed", String(button.dataset[attribute] === "all" ? !selected.size : selected.has(button.dataset[attribute])));
      }
    }

    const visibleChips = activeFilterEntries(state);
    const anyFilter = state.year !== "all" || state.topics.size > 0 || state.places.size > 0;
    const activeTotal = (state.year === "all" ? 0 : 1) + state.topics.size + state.places.size;
    const hasChips = visibleChips.length > 0;
    if (sheetTrigger) sheetTrigger.dataset.active = hasChips ? "true" : "false";
    if (filterBadge) filterBadge.hidden = !hasChips;
    if (sheetFooter) sheetFooter.hidden = !anyFilter;
    if (sheetStatus) {
      sheetStatus.textContent = `${activeTotal} active`;
    }
    for (const btn of clearButtons) btn.hidden = !anyFilter;
    renderChips(state);

    for (const link of viewLinks) {
      const key = link.dataset.galleryViewLink;
      const base = views.get(key);
      if (base) link.href = galleryFilterUrl(base, state);
    }
    const backState = { ...state, topics: new Set(), places: new Set(state.places) };
    const backUrl = galleryFilterUrl(views.get("topics"), backState);
    for (const link of backLinks) link.href = backUrl;
  }

  function navigateWithState(state, previous) {
    const currentPath = location.pathname.replace(/\/?$/, "/");
    let targetBase = views.get(state.view) || views.get(defaultView);
    if (root.dataset.galleryTopic && state.view === defaultView && state.topics.size === 1 && state.topics.has(root.dataset.galleryTopic)) {
      targetBase = new URL(currentPath, location.href).href;
    } else if (root.dataset.galleryPlace && state.view === defaultView && state.places.size === 1 && state.places.has(root.dataset.galleryPlace)) {
      targetBase = new URL(currentPath, location.href).href;
    }
    const url = galleryFilterUrl(targetBase, state);
    const sameRoute = new URL(url).pathname === currentPath;
    if (!sameGalleryFilters(state, previous) || !sameRoute) {
      if (sameRoute) {
        history.pushState(null, "", url);
        applyFilters();
      } else {
        if (sheet?.matches(":popover-open")) sheet.hidePopover();
        location.assign(url);
      }
    }
  }

  sheet?.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    if (topicSearch) {
      topicSearch.value = "";
      for (const button of topicControls) button.hidden = false;
      if (albumEmpty) albumEmpty.hidden = true;
    }
    syncFilterControls(readFilters());
  });

  sheet?.addEventListener("toggle", (event) => {
    sheetTrigger?.setAttribute("aria-expanded", String(event.newState === "open"));
  });

  sheet?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-gallery-clear")) {
      const previous = readFilters();
      navigateWithState({ view: previous.view, year: "all", topics: new Set(), places: new Set() }, previous);
      return;
    }
    const previous = readFilters();
    const state = { ...previous, topics: new Set(previous.topics), places: new Set(previous.places) };
    if (button.hasAttribute("data-gallery-year")) {
      const value = button.dataset.galleryYear;
      state.year = value === previous.year && value !== "all" ? "all" : value;
    } else if (button.hasAttribute("data-gallery-place-filter")) {
      const value = button.dataset.galleryPlaceFilter;
      state.places = new Set(value === "all" || previous.places.has(value) ? [] : [value]);
    } else if (button.hasAttribute("data-gallery-topic-filter")) {
      const value = button.dataset.galleryTopicFilter;
      state.topics = new Set(value === "all" || previous.topics.has(value) ? [] : [value]);
    } else {
      return;
    }
    navigateWithState(state, previous);
  });

  topicSearch?.addEventListener("input", () => {
    const query = topicSearch.value.trim().toLocaleLowerCase();
    let shownCount = 0;
    for (const button of topicControls) {
      const matches = !query || button.textContent.toLocaleLowerCase().includes(query);
      button.hidden = !matches;
      if (matches) shownCount += 1;
    }
    if (albumEmpty) albumEmpty.hidden = shownCount > 0;
  });

  chipsBar?.addEventListener("click", (event) => {
    const clear = event.target.closest("[data-gallery-clear]");
    if (clear) {
      const previous = readFilters();
      navigateWithState({ view: previous.view, year: "all", topics: new Set(), places: new Set() }, previous);
      return;
    }
    const chip = event.target.closest("[data-remove-key]");
    if (!chip) return;
    const previous = readFilters();
    const state = { ...previous, topics: new Set(previous.topics), places: new Set(previous.places) };
    if (chip.dataset.removeKey === "year") state.year = "all";
    else if (chip.dataset.removeKey === "places") state.places.delete(chip.dataset.removeValue);
    else if (chip.dataset.removeKey === "topics") state.topics.delete(chip.dataset.removeValue);
    navigateWithState(state, previous);
  });

  const surface = root.querySelector("[data-gallery-surface]");
  const albumGrid = root.querySelector("[data-gallery-albums]");
  const masonryGrids = [...root.querySelectorAll("[data-gallery-masonry]")];
  const empty = root.querySelector("[data-gallery-empty]");
  const zoomInBtn = root.querySelector("[data-gallery-zoom-in]");
  const zoomOutBtn = root.querySelector("[data-gallery-zoom-out]");
  const siteMenu = document.getElementById("navbar-menu");
  const viewerEl = root.querySelector("[data-gallery-viewer]");

  if (isMap || (!albumGrid && !masonryGrids.length)) {
    applyFilters = () => {
      const state = readFilters();
      syncFilterControls(state);
      window.dispatchEvent(new CustomEvent("gnix:gallery-filters-change", { detail: { state } }));
    };
    window.addEventListener("popstate", applyFilters);
    applyFilters();
    return;
  }

  const popoverElements = [siteMenu, viewPopover, sheet].filter(Boolean);
  let menuOpen = popoverElements.some((el) => el.matches(":popover-open"));
  let zoomSession = null;

  const viewer = createGalleryViewer(viewerEl, {
    onShow: (item) => {
      if (item.sourceEntry && !item.sourceEntry.loaded) imageQueue.loadNow(item.sourceEntry);
    },
    onClose: () => imageQueue.resume(),
  });

  const zoomKey = overview ? ALBUM_ZOOM_STORAGE_KEY : ZOOM_STORAGE_KEY;
  let zoomOffset = readZoomOffset(zoomKey);
  let lastWidth = 0;
  let resizeFrame = 0;
  let scrollFrame = 0;

  function parsePlaceholder(image) {
    const bg = image.parentElement?.style.backgroundImage || "";
    const match = bg.match(/^url\(["']?(.*?)["']?\)$/);
    return match ? match[1] : "";
  }

  const grid = overview ? null : masonryGrids[0];
  const dateTileMap = new Map();
  const block = {
    grid: overview ? albumGrid : grid,
    top: 0,
  };

  if (!overview && grid) {
    for (const element of grid.querySelectorAll("[data-gallery-date]")) {
      const date = element.dataset.galleryDate || "";
      if (!date) continue;
      dateTileMap.set(date, {
        kind: "date",
        date,
        year: element.dataset.year || date.slice(0, 4),
        element,
        mounted: false,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        block,
        hidden: false,
      });
    }
  }

  const entries = overview
    ? [...albumGrid.querySelectorAll("[data-gallery-topic]")].map((element) => {
        const image = element.querySelector("img");
        return {
          kind: "album",
          element,
          image,
          title: element.querySelector(".gallery-album__title")?.textContent?.trim() || "",
          src: image.dataset.gallerySrc || "",
          placeholder: parsePlaceholder(image),
          thumbSrc: "",
          ratio: ALBUM_TILE_RATIO,
          filterGroups: JSON.parse(element.dataset.filterGroups || "[]"),
          loaded: false,
          mounted: true,
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          block,
          hidden: false,
        };
      })
    : [...grid.querySelectorAll("[data-gallery-photo]")].map((element) => {
        const image = element.querySelector("img");
        const a = element.querySelector("a");
        return {
          kind: "photo",
          element,
          image,
          title: element.dataset.title || "",
          originalSrc: a?.dataset.original || a?.href || image.dataset.gallerySrc || "",
          src: image.dataset.gallerySrc || a?.href || "",
          placeholder: parsePlaceholder(image),
          thumbSrc: "",
          date: element.dataset.date || "",
          year: element.dataset.year || "",
          location: element.dataset.location || "",
          latitude: element.dataset.latitude,
          longitude: element.dataset.longitude,
          ratio: Number(element.dataset.ratio) || 1,
          filterGroups: [[element.dataset.year, element.dataset.topic, element.dataset.place]],
          loaded: false,
          mounted: false,
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          block,
          hidden: false,
        };
      });

  if (!overview && grid) {
    grid.replaceChildren();
    grid.dataset.masonry = "";
  }

  const entryByImage = new Map(entries.map((entry) => [entry.image, entry]));
  const cardLinks = overview ? [...albumGrid.querySelectorAll("a.gallery-album[href]")].map((link) => ({ link, url: new URL(link.href) })) : [];
  let visiblePhotos = entries;
  let visible = entries;
  const mountedSet = new Set();

  if (headerEl && breadcrumb && typeof IntersectionObserver === "function") {
    new IntersectionObserver(
      (changes) => {
        const passed = !changes[0].isIntersecting;
        if (passed === headerPassed) return;
        headerPassed = passed;
        updateNavbarContext(lastFilterState, visiblePhotos.length);
      },
      { rootMargin: "-56px 0px 0px 0px", threshold: 0 },
    ).observe(headerEl);
  }

  const imageQueue = createImageQueue({
    isPaused: () => menuOpen || Boolean(zoomSession) || Boolean(viewer?.isOpen()),
    canStart: (entry) => {
      if (entry.kind === "date" || entry.hidden || entry.loaded || !entry.src) return false;
      if (overview) {
        const rect = entry.image.getBoundingClientRect();
        return rect.bottom > -80 && rect.top < innerHeight + 80;
      }
      if (!entry.mounted) return false;
      const surfaceTop = surface.getBoundingClientRect().top;
      const top = surfaceTop + entry.block.top + entry.y;
      return top + entry.h > -120 && top < innerHeight + 120;
    },
    load: async (entry) => {
      const src = entry.src;
      if (!src || entry.loaded) return;
      const result = await loadGridImageWithRetry(src, entry.ratio);
      if (!result?.url) return;
      const image = entry.image;
      entry.loaded = true;
      entry.thumbSrc = result.url;
      delete image.dataset.gallerySrc;
      image.loading = "eager";
      image.src = result.url;
      try {
        await image.decode();
      } catch {
        // Blob/cached image still paints cleanly.
      }
      if (!overview) {
        image.style.removeProperty("aspect-ratio");
        if (result.ratio && Math.abs(result.ratio - entry.ratio) > 0.01) {
          entry.ratio = result.ratio;
          if (!resizeFrame && !zoomSession) {
            resizeFrame = requestAnimationFrame(() => {
              resizeFrame = 0;
              layout();
              syncWindow();
            });
          }
        }
      }
      image.classList.add("is-loaded");
      if (image.parentElement) image.parentElement.style.backgroundImage = "none";
    },
  });

  for (const popover of popoverElements) {
    popover.addEventListener("beforetoggle", (event) => {
      menuOpen = event.newState === "open" || popoverElements.some((other) => other !== popover && other.matches(":popover-open"));
      if (!menuOpen) imageQueue.resume();
    });
  }

  const albumObserver =
    overview && typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (changes) => {
            for (const change of changes) {
              const entry = entryByImage.get(change.target);
              if (!entry || entry.loaded) continue;
              if (change.isIntersecting) imageQueue.enqueue(entry);
              else imageQueue.remove(entry);
            }
          },
          { rootMargin: "120px 0px" },
        )
      : null;

  function observeAlbums() {
    if (!overview) return;
    imageQueue.clear();
    albumObserver?.disconnect();
    for (const entry of visible) {
      if (!entry.loaded) {
        if (albumObserver) albumObserver.observe(entry.image);
        else imageQueue.enqueue(entry);
      }
    }
  }

  function applyEntryBox(entry) {
    const s = entry.element.style;
    s.width = `${entry.w}px`;
    s.height = `${entry.h}px`;
    s.transform = `translate3d(${entry.x}px, ${entry.y}px, 0)`;
  }

  function syncWindow() {
    if (overview || !surface || !grid) return;
    const surfaceTop = surface.getBoundingClientRect().top;
    const overscan = Math.max(480, innerHeight * 0.75);
    const mountTop = -surfaceTop - overscan;
    const mountBottom = -surfaceTop + innerHeight + overscan;
    const unmountTop = -surfaceTop - overscan * 1.6;
    const unmountBottom = -surfaceTop + innerHeight + overscan * 1.6;
    const loadTop = -surfaceTop - 120;
    const loadBottom = -surfaceTop + innerHeight + 120;
    const focused = document.activeElement;

    const frag = document.createDocumentFragment();
    let currentYear = "";
    const yearLine = -surfaceTop + Math.min(180, innerHeight * 0.25);

    for (const entry of visible) {
      const top = entry.y;
      const bottom = top + entry.h;
      const inMount = bottom > mountTop && top < mountBottom;
      const inKeep = bottom > unmountTop && top < unmountBottom;

      if (entry.year && (!currentYear || top <= yearLine)) {
        currentYear = entry.year;
      }

      if (inMount) {
        if (!entry.mounted) {
          entry.mounted = true;
          mountedSet.add(entry);
          applyEntryBox(entry);
          frag.append(entry.element);
        }
        if (entry.kind === "photo" && !entry.loaded && bottom > loadTop && top < loadBottom) {
          imageQueue.enqueue(entry);
        }
      } else if (entry.mounted && !inKeep && !(focused && entry.element.contains(focused))) {
        entry.mounted = false;
        mountedSet.delete(entry);
        if (entry.kind === "photo") imageQueue.remove(entry);
        entry.element.remove();
      }
    }

    if (frag.childNodes.length) grid.append(frag);

    if (mode === "time" && currentYear && currentYear !== activeScrollYear) {
      activeScrollYear = currentYear;
      updateNavbarContext(lastFilterState, visiblePhotos.length);
    }
  }

  if (!overview) {
    window.addEventListener("scroll", () => {
      if (scrollFrame || zoomSession) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        syncWindow();
      });
    }, { passive: true });
  }

  function getGap(columns) {
    if (overview) return 16;
    return columns >= 5 ? 4 : 6;
  }

  function getTileWidth(width, columns) {
    const gap = getGap(columns);
    return (width - gap * (columns - 1)) / columns;
  }

  function getStops(width) {
    const bounds = overview ? albumColumnBounds(width) : photoColumnBounds(width);
    const stops = [];
    for (let cols = bounds.max; cols >= bounds.min; cols -= 1) {
      stops.push({ cols, tileW: getTileWidth(width, cols) });
    }
    return { stops, bounds };
  }

  function resolveColumns(width) {
    const bounds = overview ? albumColumnBounds(width) : photoColumnBounds(width);
    const cols = Math.max(bounds.min, Math.min(bounds.max, bounds.base - zoomOffset));
    zoomOffset = bounds.base - cols;
    return { cols, ...bounds };
  }

  function updateDensityButtons(width) {
    const { cols, min, max } = resolveColumns(width);
    if (zoomInBtn) zoomInBtn.disabled = cols <= min;
    if (zoomOutBtn) zoomOutBtn.disabled = cols >= max;
  }

  // Uncropped natural-ratio masonry solver with inline date tiles (used for live DOM & zoom layers).
  function computePlan(width, columns) {
    const gap = getGap(columns);
    const colW = (width - gap * (columns - 1)) / columns;
    const positions = new Map();

    if (overview) {
      const tileH = colW / ALBUM_TILE_RATIO;
      let idx = 0;
      for (const entry of visible) {
        const col = idx % columns;
        const row = Math.floor(idx / columns);
        const y = row * (tileH + gap);
        positions.set(entry, {
          x: col * (colW + gap),
          y,
          localTop: y,
          w: colW,
          h: tileH,
        });
        idx += 1;
      }
      const rows = Math.ceil(visible.length / columns);
      const totalH = rows ? rows * tileH + (rows - 1) * gap : 0;
      return { positions, totalH, colW };
    }

    const heights = new Float64Array(columns);
    for (const entry of visible) {
      let col = 0;
      let minH = heights[0];
      for (let c = 1; c < columns; c += 1) {
        if (heights[c] < minH) {
          minH = heights[c];
          col = c;
        }
      }
      // Prefer the leftmost column within a tight vertical tolerance for date plaques so dates read left-to-right.
      if (entry.kind === "date") {
        for (let c = 0; c < col; c += 1) {
          if (heights[c] - minH <= 48) {
            col = c;
            minH = heights[c];
            break;
          }
        }
      }
      const x = col * (colW + gap);
      const y = minH;
      const ratio = entry.kind === "date" ? DATE_TILE_RATIO : entry.ratio || 1;
      const h = colW / ratio;
      heights[col] = y + h + gap;
      positions.set(entry, { x, y, localTop: y, w: colW, h });
    }

    let maxH = 0;
    for (let c = 0; c < columns; c += 1) if (heights[c] > maxH) maxH = heights[c];
    const totalH = Math.max(0, maxH - gap);
    return { positions, totalH, colW };
  }

  function layout() {
    const width = surface?.clientWidth || 0;
    if (!width) return;
    lastWidth = width;
    const { cols: columns } = resolveColumns(width);
    updateDensityButtons(width);

    const plan = computePlan(width, columns);
    for (const [entry, pos] of plan.positions) {
      entry.x = pos.x;
      entry.y = pos.y;
      entry.w = pos.w;
      entry.h = pos.h;
    }

    if (overview) {
      albumGrid.style.setProperty("--gallery-album-cols", String(columns));
      return;
    }

    grid.style.height = `${plan.totalH}px`;
    const activeSet = new Set(visible);
    for (const entry of mountedSet) {
      if (!activeSet.has(entry)) {
        entry.mounted = false;
        mountedSet.delete(entry);
        entry.element.remove();
      } else {
        applyEntryBox(entry);
      }
    }
  }

  // =========================================================================
  // OneDrive-style Dual-Layer Crossfade-Scale Zoom Engine
  // Only 2 viewport-clipped layers animate (opacity + scale) at 120fps;
  // ZERO per-tile reflow, ZERO 28,000px composite layer, ZERO image decoding.
  // =========================================================================

  let zoomStageEl = null;

  function ensureZoomStage() {
    if (!zoomStageEl) {
      zoomStageEl = document.createElement("div");
      zoomStageEl.className = "gallery-zoom-stage";
      zoomStageEl.setAttribute("aria-hidden", "true");
      zoomStageEl.hidden = true;
      document.body.append(zoomStageEl);
    }
    return zoomStageEl;
  }

  function findAnchor(localX, localY) {
    let best = null;
    let bestDist = Infinity;
    for (const entry of visible) {
      const top = entry.block.top + entry.y;
      if (localX >= entry.x && localX <= entry.x + entry.w && localY >= top && localY <= top + entry.h) {
        return entry;
      }
      const d = Math.hypot(entry.x + entry.w / 2 - localX, top + entry.h / 2 - localY);
      if (d < bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  function buildZoomLayer(session, stopIdx) {
    const cached = session.layers.get(stopIdx);
    if (cached) return cached;

    const { cols } = session.stops[stopIdx];
    const plan = computePlan(session.width, cols);
    const anchorPos = session.anchor ? plan.positions.get(session.anchor) : null;
    const anchorLocalY = anchorPos ? anchorPos.localTop + session.fracY * anchorPos.h : 0;
    const anchorStageY = session.pinTop ? 0 : session.anchorScreenY - session.clipTop;
    const offsetY = session.pinTop ? 0 : anchorStageY - anchorLocalY;

    const wrapper = document.createElement("div");
    wrapper.className = "gallery-zoom-layer";
    wrapper.style.opacity = "0";
    wrapper.style.display = "none";

    const scaler = document.createElement("div");
    scaler.className = "gallery-zoom-scaler";
    scaler.style.transformOrigin = `${session.originX}px ${anchorStageY}px`;

    // Render ONLY tiles intersecting the clipped stage (plus buffer for scaling down).
    const pad = Math.max(360, session.stageHeight * 0.7);
    const minY = -pad;
    const maxY = session.stageHeight + pad;
    const frag = document.createDocumentFragment();

    for (const [entry, pos] of plan.positions) {
      const tileY = pos.localTop + offsetY;
      if (tileY + pos.h < minY || tileY > maxY) continue;
      if (entry.kind === "date") {
        const tile = entry.element.cloneNode(true);
        tile.className = "gallery-zoom-tile gallery-zoom-tile--date";
        tile.style.width = `${pos.w}px`;
        tile.style.height = `${pos.h}px`;
        tile.style.transform = `translate3d(${pos.x}px, ${tileY}px, 0)`;
        frag.append(tile);
        continue;
      }
      const tile = document.createElement("div");
      tile.className = "gallery-zoom-tile";
      tile.style.width = `${pos.w}px`;
      tile.style.height = `${pos.h}px`;
      tile.style.transform = `translate3d(${pos.x}px, ${tileY}px, 0)`;
      if (entry.placeholder) tile.style.backgroundImage = `url('${entry.placeholder}')`;
      const imgSrc = entry.thumbSrc || (entry.loaded ? entry.image.currentSrc : "");
      if (imgSrc) {
        const img = document.createElement("img");
        img.src = imgSrc;
        img.alt = "";
        img.decoding = "sync";
        tile.append(img);
      }
      frag.append(tile);
    }

    scaler.append(frag);
    wrapper.append(scaler);
    session.stage.append(wrapper);

    const layer = { stopIdx, cols, plan, offsetY, wrapper, scaler };
    session.layers.set(stopIdx, layer);
    return layer;
  }

  function renderDualLayerFrame(session, virtualW) {
    const { stops } = session;
    const minW = stops[0].tileW;
    const maxW = stops.at(-1).tileW;

    // Soft rubber-band outside min/max zoom bounds.
    let clampedW = virtualW;
    if (virtualW < minW) clampedW = minW * (1 - Math.tanh((1 - virtualW / minW) * 1.4) * 0.08);
    else if (virtualW > maxW) clampedW = maxW * (1 + Math.tanh((virtualW / maxW - 1) * 1.4) * 0.08);

    let lo = 0;
    for (let i = 0; i < stops.length - 1; i += 1) {
      if (clampedW >= stops[i].tileW) lo = i;
    }
    const hi = Math.min(lo + 1, stops.length - 1);
    const wLo = stops[lo].tileW;
    const wHi = stops[hi].tileW;
    const t = hi === lo ? 0 : Math.max(0, Math.min(1, Math.log(Math.max(wLo, Math.min(wHi, clampedW)) / wLo) / Math.log(wHi / wLo)));

    const layerLo = buildZoomLayer(session, lo);
    const layerHi = hi !== lo && t > 0.002 ? buildZoomLayer(session, hi) : null;

    // Hide any other layers cached from earlier stops in this gesture.
    for (const [idx, layer] of session.layers) {
      if (idx !== lo && idx !== (layerHi ? hi : -1)) {
        layer.wrapper.style.display = "none";
        layer.wrapper.style.opacity = "0";
      }
    }

    const scaleLo = clampedW / wLo;
    layerLo.wrapper.style.display = "block";
    layerLo.wrapper.style.opacity = String(layerHi ? 1 - t : 1);
    layerLo.scaler.style.transform = `scale(${scaleLo})`;

    if (layerHi) {
      const scaleHi = clampedW / wHi;
      layerHi.wrapper.style.display = "block";
      layerHi.wrapper.style.opacity = String(t);
      layerHi.scaler.style.transform = `scale(${scaleHi})`;
    }

    session.virtualW = virtualW;
    session.lo = lo;
    session.hi = hi;
    session.t = t;
  }

  function startZoomSession(fx, fy) {
    const width = lastWidth || surface?.clientWidth || 0;
    if (!width || !visible.length) return null;

    // Interrupt an in-flight settle seamlessly if user pinches again mid-animation!
    if (zoomSession) {
      cancelAnimationFrame(zoomSession.settleFrame);
      zoomSession.settleFrame = 0;
      zoomSession.startW = zoomSession.virtualW;
      return zoomSession;
    }

    const surfaceRect = surface.getBoundingClientRect();
    const navbar = document.querySelector(".navbar");
    const navbarBottom = navbar ? Math.max(0, navbar.getBoundingClientRect().bottom) : 0;
    const clipTop = Math.max(navbarBottom, Math.min(surfaceRect.top, innerHeight));
    const stageHeight = Math.max(1, innerHeight - clipTop);
    const pinTop = window.scrollY < 40 && surfaceRect.top >= navbarBottom - 2;

    const { stops, bounds } = getStops(width);
    const currentCols = Math.max(bounds.min, Math.min(bounds.max, bounds.base - zoomOffset));
    const startIdx = Math.max(0, stops.findIndex((s) => s.cols === currentCols));
    const startW = stops[startIdx].tileW;

    const anchorX = fx ?? surfaceRect.left + width / 2;
    const anchorY = fy ?? Math.max(clipTop + 40, Math.min(innerHeight * 0.48, clipTop + stageHeight * 0.4));
    const localX = anchorX - surfaceRect.left;
    const localY = anchorY - surfaceRect.top;
    const anchor = pinTop ? null : findAnchor(localX, localY);
    const anchorTop = anchor ? anchor.block.top + anchor.y : 0;
    const fracY = anchor?.h ? Math.min(1, Math.max(0, (localY - anchorTop) / anchor.h)) : 0.5;
    const anchorScreenY = anchor ? surfaceRect.top + anchorTop + fracY * anchor.h : anchorY;

    const stage = ensureZoomStage();
    stage.replaceChildren();
    stage.style.left = `${surfaceRect.left}px`;
    stage.style.top = `${clipTop}px`;
    stage.style.width = `${width}px`;
    stage.style.height = `${stageHeight}px`;
    stage.hidden = false;

    const session = {
      width,
      clipTop,
      stageHeight,
      pinTop,
      stops,
      bounds,
      startIdx,
      targetIdx: startIdx,
      startW,
      virtualW: startW,
      lo: startIdx,
      hi: startIdx,
      t: 0,
      anchor,
      fracY,
      anchorScreenY,
      originX: width / 2,
      stage,
      layers: new Map(),
      settleFrame: 0,
    };

    zoomSession = session;
    renderDualLayerFrame(session, startW);
    // Keep surface hit-testable (opacity: 0, NOT visibility: hidden) so ongoing
    // pinch/wheel events never fall through to document and trigger browser page zoom!
    surface.style.opacity = "0";
    return session;
  }

  function finishZoomSession(session, targetIdx) {
    if (zoomSession !== session) return;
    cancelAnimationFrame(session.settleFrame);
    const targetCols = session.stops[targetIdx].cols;
    zoomOffset = session.bounds.base - targetCols;
    saveZoomOffset(zoomKey, zoomOffset);
    zoomSession = null;

    layout();
    if (session.anchor) {
      const surfaceTop = surface.getBoundingClientRect().top;
      const newLocalY = session.anchor.block.top + session.anchor.y + session.fracY * session.anchor.h;
      const deltaY = surfaceTop + newLocalY - session.anchorScreenY;
      if (Math.abs(deltaY) > 1) window.scrollBy(0, deltaY);
    }
    if (!overview) syncWindow();

    surface.style.opacity = "";
    session.stage.hidden = true;
    session.stage.replaceChildren();
    imageQueue.resume();
  }

  function settleZoomSession(targetIdxOverride = null, durationMs = 220) {
    const session = zoomSession;
    if (!session) return;

    let targetIdx = targetIdxOverride;
    if (targetIdx === null) {
      const { stops, startIdx, virtualW, lo, hi, t } = session;
      if (virtualW <= stops[0].tileW) targetIdx = 0;
      else if (virtualW >= stops.at(-1).tileW) targetIdx = stops.length - 1;
      else if (lo === startIdx && t > 0.22) targetIdx = hi;
      else if (hi === startIdx && t < 0.78) targetIdx = lo;
      else targetIdx = t >= 0.5 ? hi : lo;
    }
    targetIdx = Math.max(0, Math.min(session.stops.length - 1, targetIdx));
    session.targetIdx = targetIdx;
    const targetW = session.stops[targetIdx].tileW;

    if (reducedMotion() || Math.abs(session.virtualW - targetW) < 0.5) {
      finishZoomSession(session, targetIdx);
      return;
    }

    const fromW = session.virtualW;
    const t0 = performance.now();
    cancelAnimationFrame(session.settleFrame);
    const tick = (now) => {
      if (zoomSession !== session) return;
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - (1 - p) ** 3;
      renderDualLayerFrame(session, fromW + (targetW - fromW) * eased);
      if (p < 1) {
        session.settleFrame = requestAnimationFrame(tick);
      } else {
        finishZoomSession(session, targetIdx);
      }
    };
    session.settleFrame = requestAnimationFrame(tick);
  }

  attachGridZoom(root, surface, {
    isDisabled: () => menuOpen || Boolean(viewer?.isOpen()),
    isZooming: () => Boolean(zoomSession),
    onZoomStart: (fx, fy) => {
      startZoomSession(fx, fy);
    },
    onZoomScale: (factor, fx, fy) => {
      const session = zoomSession || startZoomSession(fx, fy);
      if (!session) return;
      renderDualLayerFrame(session, session.startW * factor);
    },
    onZoomEnd: () => {
      settleZoomSession(null, 210);
    },
  });

  function stepZoomButton(direction) {
    const width = lastWidth || surface?.clientWidth || 0;
    if (!width) return;
    const wasActive = Boolean(zoomSession);
    const session = startZoomSession(undefined, undefined);
    if (!session) return;
    const baseIdx = wasActive ? session.targetIdx : session.startIdx;
    const targetIdx = Math.max(0, Math.min(session.stops.length - 1, baseIdx + direction));
    settleZoomSession(targetIdx, 240);
  }

  zoomInBtn?.addEventListener("click", () => stepZoomButton(1));
  zoomOutBtn?.addEventListener("click", () => stepZoomButton(-1));

  applyFilters = () => {
    if (zoomSession) finishZoomSession(zoomSession, zoomSession.startIdx);
    const state = readFilters();
    const matchedEntries = [];
    for (const entry of entries) {
      const matched = matchesGalleryFilters(entry.filterGroups, state);
      entry.hidden = !matched;
      if (overview) entry.element.hidden = !matched;
      if (matched) matchedEntries.push(entry);
    }
    visiblePhotos = matchedEntries;

    if (overview) {
      visible = matchedEntries;
    } else {
      const dateCounts = new Map();
      for (const entry of matchedEntries) {
        const date = String(entry.date || "").slice(0, 10);
        if (date) dateCounts.set(date, (dateCounts.get(date) || 0) + 1);
      }
      const tiles = [];
      let prevDate = "";
      for (const entry of matchedEntries) {
        const date = String(entry.date || "").slice(0, 10);
        if (date && date !== prevDate) {
          prevDate = date;
          const dateTile = dateTileMap.get(date);
          if (dateTile) {
            const cnt = dateTile.element.querySelector("[data-date-count]");
            if (cnt) cnt.textContent = String(dateCounts.get(date) || 0);
            tiles.push(dateTile);
          }
        }
        tiles.push(entry);
      }
      visible = tiles;
    }

    lastFilterState = state;
    syncFilterControls(state);

    if (countEl) {
      countEl.textContent = visiblePhotos.length < entries.length ? `${visiblePhotos.length} / ${entries.length}` : String(entries.length);
    }

    const firstVisibleYear = visiblePhotos[0]?.year || "";
    if (firstVisibleYear) activeScrollYear = firstVisibleYear;
    updateNavbarContext(state, visiblePhotos.length);

    for (const { link, url } of cardLinks) {
      const selection = { ...state, topics: new Set(state.topics), places: new Set(state.places) };
      if (mode === "topics") selection.topics.clear();
      else selection.places.clear();
      link.href = galleryFilterUrl(url.href, selection);
    }

    if (empty) empty.hidden = visiblePhotos.length > 0;
    layout();
    if (overview) observeAlbums();
    else syncWindow();
  };

  window.addEventListener("popstate", applyFilters);
  applyFilters();

  if (surface) {
    new ResizeObserver((changes) => {
      const nextWidth = changes[0].contentRect.width;
      if (Math.abs(nextWidth - lastWidth) <= 1 || resizeFrame || zoomSession) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        layout();
        syncWindow();
      });
    }).observe(surface);
  }

  if (viewer && surface && !overview) {
    surface.addEventListener("click", (event) => {
      const link = event.target.closest(".gallery-image-link");
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const photoEl = link.closest("[data-gallery-photo]");
      const index = visiblePhotos.findIndex((entry) => entry.element === photoEl);
      if (index < 0) return;
      const items = visiblePhotos.map((entry) => ({
        title: entry.title,
        src: entry.originalSrc,
        original: entry.originalSrc,
        placeholder: entry.placeholder,
        thumbSrc: entry.thumbSrc || (entry.loaded ? entry.image.currentSrc : ""),
        ratio: entry.ratio,
        date: entry.date,
        location: entry.location,
        latitude: entry.latitude,
        longitude: entry.longitude,
        sourceEntry: entry,
      }));
      viewer.open(items, index, link);
    });
  }
}

(window.__gnixPrerender?.runWhenActivated || ((callback) => callback()))(initGallery);
