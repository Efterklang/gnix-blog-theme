import { galleryFilterUrl, matchesGalleryFilters, parseGalleryFilters, sameGalleryFilters } from "./gallery-filters.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { attachGridZoom } from "./gallery-zoom.js";
import { getNavbarBreadcrumb } from "./main.js";

const ZOOM_STORAGE_KEY = "gnix:gallery-zoom";
const ALBUM_ZOOM_STORAGE_KEY = "gnix:gallery-album-zoom";
const DATE_TILE_RATIO = 16 / 10;
const ALBUM_TILE_RATIO = 4 / 3;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const photoColumnBounds = (w) => (w < 600 ? { min: 1, base: 2, max: 4 } : w < 1020 ? { min: 1, base: 2, max: 5 } : { min: 1, base: 3, max: 6 });
const albumColumnBounds = (w) => (w < 600 ? { min: 1, base: 2, max: 3 } : w < 1020 ? { min: 2, base: 3, max: 4 } : { min: 2, base: 4, max: 5 });

function readZoomOffset(key) {
  try { const n = Number.parseInt(sessionStorage.getItem(key) || "0", 10); return Number.isFinite(n) ? n : 0; } catch { return 0; }
}
function saveZoomOffset(key, val) {
  try { sessionStorage.setItem(key, String(val)); } catch {}
}

function loadDetachedImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = async () => {
      if (img.naturalWidth <= 1) return reject(new Error("Empty image"));
      try { await img.decode(); } catch {}
      resolve({ url: src, ratio: img.naturalWidth / img.naturalHeight });
    };
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

async function loadGridImageWithRetry(src) {
  let err;
  for (let i = 0; i < 3; i += 1) {
    if (i) await new Promise((r) => setTimeout(r, i === 1 ? 400 : 1200));
    try { return await loadDetachedImage(src); } catch (e) { err = e; }
  }
  throw err || new Error("Unable to load image");
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function createPhotoElement(entry) {
  const fig = el("figure", "gallery-photo");
  fig.dataset.galleryPhoto = "";
  const link = el("a", "gallery-image-link");
  link.href = entry.originalSrc;
  link.setAttribute("aria-label", `View photograph · ${entry.title}`);
  link.setAttribute("aria-haspopup", "dialog");
  if (entry.placeholder) Object.assign(link.style, { backgroundImage: `url('${entry.placeholder}')`, backgroundSize: "cover", backgroundPosition: "center" });
  const img = el("img", entry.loaded ? "gallery-lazy is-loaded" : "gallery-lazy");
  img.src = entry.loaded ? entry.thumbSrc || entry.src : EMPTY_IMAGE;
  img.alt = entry.title;
  img.decoding = "async";
  link.append(img);
  const cap = el("figcaption", "gallery-caption");
  cap.append(el("span", "gallery-caption-title", entry.title));
  fig.append(link, cap);
  entry.element = fig;
  entry.image = img;
  return fig;
}

function createDateElement(date, place, count) {
  const [year = "", monthStr = "", dayStr = ""] = String(date || "").split("-");
  const mIdx = Math.max(0, Math.min(11, Number.parseInt(monthStr, 10) - 1));
  const dayNum = Number.parseInt(dayStr, 10);
  const node = el("div", "gallery-date-tile");
  node.dataset.galleryDate = date;
  node.dataset.year = year;
  node.setAttribute("aria-label", date);
  const head = el("div", "gallery-date-tile__head");
  head.append(el("span", "gallery-date-tile__month", Number.isNaN(mIdx) ? monthStr : MONTHS[mIdx]), el("span", "gallery-date-tile__year", year));
  const day = el("span", "gallery-date-tile__day", Number.isNaN(dayNum) ? dayStr : String(dayNum).padStart(2, "0"));
  const foot = el("div", "gallery-date-tile__foot");
  if (place) foot.append(el("span", "gallery-date-tile__place", place));
  const cnt = el("span", "gallery-date-tile__count", String(count));
  cnt.dataset.dateCount = "";
  foot.append(cnt);
  node.append(head, day, foot);
  return node;
}

function initGallery() {
  const root = document.querySelector("[data-gallery]");
  if (!root) return;

  const mode = root.dataset.galleryMode || "time";
  const isMap = mode === "map";
  const overview = mode === "topics" || mode === "locations";
  const removeFilterLabel = root.dataset.removeFilterLabel || "Remove filter";

  const viewPopover = document.querySelector("[data-gallery-view-popover]");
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
    if (!headerPassed) return breadcrumb.setLabel(null);
    if (mode === "time") return breadcrumb.setLabel(activeScrollYear ? `${titleText} · ${activeScrollYear}` : titleText || null);
    breadcrumb.setLabel(titleText ? `${titleText} · ${visibleCount}` : null);
  }

  // Dismiss open gallery popovers on outside tap/click without click-through.
  const galleryPopovers = [sheet, viewPopover].filter(Boolean);
  let dismissedId = null;
  let blockClick = false;
  let clearTimer = 0;

  document.addEventListener("pointerdown", (e) => {
    const open = galleryPopovers.find((p) => p.matches(":popover-open"));
    if (!open || open.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    dismissedId = e.pointerId;
    blockClick = true;
    clearTimeout(clearTimer);
    open.hidePopover();
  }, { capture: true });

  const endDismiss = (e) => {
    if (dismissedId === null || e.pointerId !== dismissedId) return;
    dismissedId = null;
    clearTimeout(clearTimer);
    clearTimer = setTimeout(() => { blockClick = false; }, 120);
  };
  document.addEventListener("pointerup", endDismiss, { capture: true, passive: true });
  document.addEventListener("pointercancel", endDismiss, { capture: true, passive: true });
  document.addEventListener("click", (e) => {
    if (!blockClick) return;
    blockClick = false;
    clearTimeout(clearTimer);
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });

  const views = new Map([
    ["time", new URL(root.dataset.galleryUrlTime || "/gallery/", location.href).href],
    ["topics", new URL(root.dataset.galleryUrlTopics || "/gallery/albums/", location.href).href],
    ["map", new URL(root.dataset.galleryUrlMap || "/gallery/map/", location.href).href],
  ]);
  const defaultView = isMap ? "map" : mode === "topics" ? "topics" : "time";
  const knownYears = [...new Set(yearControls.map((b) => b.dataset.galleryYear).filter((y) => y && y !== "all"))];
  let applyFilters = () => {};

  const readFilters = () =>
    parseGalleryFilters(location.search, { view: defaultView, topic: root.dataset.galleryTopic, place: root.dataset.galleryPlace }, knownYears);

  const labelForValue = (controls, attr, id) => {
    const match = controls.find((b) => b.dataset[attr] === id);
    return match ? (match.querySelector(".gallery-sheet__cell-name") || match.querySelector("span:first-child") || match).textContent.trim() : id;
  };

  function activeFilterEntries(state) {
    const chips = [];
    if (state.year !== "all") chips.push({ key: "year", value: state.year, label: state.year });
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
    chipsList.replaceChildren(
      ...chips.map((c) => {
        const btn = el("button", "gallery-chip");
        btn.type = "button";
        btn.dataset.removeKey = c.key;
        btn.dataset.removeValue = c.value;
        btn.setAttribute("aria-label", `${removeFilterLabel}: ${c.label}`);
        const x = el("span", "gallery-chip__x", "×");
        x.setAttribute("aria-hidden", "true");
        btn.append(el("span", "", c.label), x);
        return btn;
      }),
    );
    chipsBar.hidden = chips.length === 0;
  }

  function syncFilterControls(state) {
    yearControls.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.galleryYear === state.year)));
    for (const [controls, selected, attr] of [
      [topicControls, state.topics, "galleryTopicFilter"],
      [placeControls, state.places, "galleryPlaceFilter"],
    ]) {
      controls.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[attr] === "all" ? !selected.size : selected.has(b.dataset[attr]))));
    }
    const visibleChips = activeFilterEntries(state);
    const anyFilter = state.year !== "all" || state.topics.size > 0 || state.places.size > 0;
    const activeTotal = (state.year === "all" ? 0 : 1) + state.topics.size + state.places.size;
    if (sheetTrigger) sheetTrigger.dataset.active = visibleChips.length ? "true" : "false";
    if (filterBadge) filterBadge.hidden = !visibleChips.length;
    if (sheetFooter) sheetFooter.hidden = !anyFilter;
    if (sheetStatus) sheetStatus.textContent = `${activeTotal} active`;
    clearButtons.forEach((b) => { b.hidden = !anyFilter; });
    renderChips(state);
    viewLinks.forEach((link) => {
      const base = views.get(link.dataset.galleryViewLink);
      if (base) link.href = galleryFilterUrl(base, state);
    });
  }

  function navigateWithState(state, previous) {
    const currentPath = location.pathname.replace(/\/?$/, "/");
    let targetBase = views.get(state.view) || views.get(defaultView);
    if (
      (root.dataset.galleryTopic && state.view === defaultView && state.topics.size === 1 && state.topics.has(root.dataset.galleryTopic)) ||
      (root.dataset.galleryPlace && state.view === defaultView && state.places.size === 1 && state.places.has(root.dataset.galleryPlace))
    ) {
      targetBase = new URL(currentPath, location.href).href;
    }
    const url = galleryFilterUrl(targetBase, state);
    const sameRoute = new URL(url).pathname === currentPath;
    if (sameGalleryFilters(state, previous) && sameRoute) return;
    if (sameRoute) {
      history.pushState(null, "", url);
      applyFilters();
    } else {
      if (sheet?.matches(":popover-open")) sheet.hidePopover();
      location.assign(url);
    }
  }

  const clearAllFilters = () => {
    const prev = readFilters();
    navigateWithState({ view: prev.view, year: "all", topics: new Set(), places: new Set() }, prev);
  };

  sheet?.addEventListener("beforetoggle", (e) => {
    if (e.newState !== "open") return;
    if (topicSearch) {
      topicSearch.value = "";
      topicControls.forEach((b) => { b.hidden = false; });
      if (albumEmpty) albumEmpty.hidden = true;
    }
    syncFilterControls(readFilters());
  });
  sheet?.addEventListener("toggle", (e) => sheetTrigger?.setAttribute("aria-expanded", String(e.newState === "open")));
  sheet?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.hasAttribute("data-gallery-clear")) return clearAllFilters();
    const prev = readFilters();
    const state = { ...prev, topics: new Set(prev.topics), places: new Set(prev.places) };
    if (btn.hasAttribute("data-gallery-year")) {
      const v = btn.dataset.galleryYear;
      state.year = v === prev.year && v !== "all" ? "all" : v;
    } else if (btn.hasAttribute("data-gallery-place-filter")) {
      const v = btn.dataset.galleryPlaceFilter;
      state.places = new Set(v === "all" || prev.places.has(v) ? [] : [v]);
    } else if (btn.hasAttribute("data-gallery-topic-filter")) {
      const v = btn.dataset.galleryTopicFilter;
      state.topics = new Set(v === "all" || prev.topics.has(v) ? [] : [v]);
    } else return;
    navigateWithState(state, prev);
  });

  topicSearch?.addEventListener("input", () => {
    const q = topicSearch.value.trim().toLocaleLowerCase();
    let shown = 0;
    for (const b of topicControls) {
      const ok = !q || b.textContent.toLocaleLowerCase().includes(q);
      b.hidden = !ok;
      if (ok) shown += 1;
    }
    if (albumEmpty) albumEmpty.hidden = shown > 0;
  });

  chipsBar?.addEventListener("click", (e) => {
    if (e.target.closest("[data-gallery-clear]")) return clearAllFilters();
    const chip = e.target.closest("[data-remove-key]");
    if (!chip) return;
    const prev = readFilters();
    const state = { ...prev, topics: new Set(prev.topics), places: new Set(prev.places) };
    if (chip.dataset.removeKey === "year") state.year = "all";
    else if (chip.dataset.removeKey === "places") state.places.delete(chip.dataset.removeValue);
    else if (chip.dataset.removeKey === "topics") state.topics.delete(chip.dataset.removeValue);
    navigateWithState(state, prev);
  });

  const surface = root.querySelector("[data-gallery-surface]");
  const albumGrid = root.querySelector("[data-gallery-albums]");
  const grid = overview ? null : root.querySelector("[data-gallery-masonry]");
  const empty = root.querySelector("[data-gallery-empty]");
  const zoomInBtn = root.querySelector("[data-gallery-zoom-in]");
  const zoomOutBtn = root.querySelector("[data-gallery-zoom-out]");
  const siteMenu = document.getElementById("navbar-menu");
  const viewerEl = root.querySelector("[data-gallery-viewer]");

  if (isMap || (!albumGrid && !grid)) {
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
  let menuOpen = popoverElements.some((p) => p.matches(":popover-open"));
  let zoomSession = null;
  const viewer = createGalleryViewer(viewerEl, {
    onShow: (item) => { if (item.sourceEntry && !item.sourceEntry.loaded) imageQueue.loadNow(item.sourceEntry); },
    onClose: () => imageQueue.resume(),
  });

  const zoomKey = overview ? ALBUM_ZOOM_STORAGE_KEY : ZOOM_STORAGE_KEY;
  let zoomOffset = readZoomOffset(zoomKey);
  let lastWidth = 0;
  let resizeFrame = 0;
  let scrollFrame = 0;

  const parsePlaceholder = (img) => (img?.parentElement?.style.backgroundImage || "").match(/^url\(["']?(.*?)["']?\)$/)?.[1] || "";
  const dateTileMap = new Map();
  const block = { grid: overview ? albumGrid : grid, top: 0 };

  if (!overview && grid) {
    for (const node of grid.querySelectorAll("[data-gallery-date]")) {
      const date = node.dataset.galleryDate || "";
      if (date) dateTileMap.set(date, { kind: "date", date, year: node.dataset.year || date.slice(0, 4), placeLabel: node.dataset.placeLabel || "", element: node, mounted: false, x: 0, y: 0, w: 0, h: 0, block, hidden: false });
    }
  }

  let entries = overview
    ? [...albumGrid.querySelectorAll("[data-gallery-topic]")].map((node) => {
        const image = node.querySelector("img");
        return { kind: "album", element: node, image, title: node.querySelector(".gallery-album__title")?.textContent?.trim() || "", src: image.dataset.gallerySrc || "", placeholder: parsePlaceholder(image), thumbSrc: "", ratio: ALBUM_TILE_RATIO, filterGroups: JSON.parse(node.dataset.filterGroups || "[]"), loaded: false, mounted: true, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
      })
    : [...grid.querySelectorAll("[data-gallery-photo]")].map((node) => {
        const image = node.querySelector("img");
        const a = node.querySelector("a");
        return { kind: "photo", element: node, image, title: node.dataset.title || "", originalSrc: a?.dataset.original || a?.href || image.dataset.gallerySrc || "", src: image.dataset.gallerySrc || a?.href || "", placeholder: parsePlaceholder(image), thumbSrc: "", date: node.dataset.date || "", year: node.dataset.year || "", placeLabel: "", location: node.dataset.location || "", latitude: node.dataset.latitude, longitude: node.dataset.longitude, ratio: Number(node.dataset.ratio) || 1, filterGroups: [[node.dataset.year, node.dataset.topic, node.dataset.place]], loaded: false, mounted: false, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
      });

  if (!overview && grid) {
    grid.replaceChildren();
    grid.dataset.masonry = "";
  }

  const totalHint = Number(countEl?.dataset.total || entries.length);
  const entryByImage = new Map(entries.map((e) => [e.image, e]));
  const cardLinks = overview ? [...albumGrid.querySelectorAll("a.gallery-album[href]")].map((link) => ({ link, url: new URL(link.href) })) : [];
  let visiblePhotos = entries;
  let visible = entries;
  const mountedSet = new Set();

  if (headerEl && breadcrumb && typeof IntersectionObserver === "function") {
    new IntersectionObserver((changes) => {
      const passed = !changes[0].isIntersecting;
      if (passed === headerPassed) return;
      headerPassed = passed;
      updateNavbarContext(lastFilterState, visiblePhotos.length);
    }, { rootMargin: "-56px 0px 0px 0px", threshold: 0 }).observe(headerEl);
  }

  const imageQueue = createImageQueue({
    isPaused: () => menuOpen || Boolean(zoomSession) || Boolean(viewer?.isOpen()),
    canStart: (entry) => {
      if (entry.kind === "date" || entry.hidden || entry.loaded || !entry.src) return false;
      if (overview) { const r = entry.image.getBoundingClientRect(); return r.bottom > -80 && r.top < innerHeight + 80; }
      if (!entry.mounted) return false;
      const top = surface.getBoundingClientRect().top + entry.y;
      return top + entry.h > -120 && top < innerHeight + 120;
    },
    load: async (entry) => {
      if (!entry.src || entry.loaded) return;
      const res = await loadGridImageWithRetry(entry.src);
      if (!res?.url) return;
      const img = entry.image || (createPhotoElement(entry), entry.image);
      entry.loaded = true;
      entry.thumbSrc = res.url;
      delete img.dataset.gallerySrc;
      img.loading = "eager";
      img.src = res.url;
      try { await img.decode(); } catch {}
      if (!overview) {
        img.style.removeProperty("aspect-ratio");
        if (res.ratio && Math.abs(res.ratio - entry.ratio) > 0.01) {
          entry.ratio = res.ratio;
          if (!resizeFrame && !zoomSession) resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; layout(); syncWindow(); });
        }
      }
      img.classList.add("is-loaded");
      if (img.parentElement) img.parentElement.style.backgroundImage = "none";
    },
  });

  popoverElements.forEach((p) =>
    p.addEventListener("beforetoggle", (e) => {
      menuOpen = e.newState === "open" || popoverElements.some((o) => o !== p && o.matches(":popover-open"));
      if (!menuOpen) imageQueue.resume();
    }),
  );

  const albumObserver = overview && typeof IntersectionObserver === "function"
    ? new IntersectionObserver((changes) => {
        for (const c of changes) {
          const e = entryByImage.get(c.target);
          if (!e || e.loaded) continue;
          if (c.isIntersecting) imageQueue.enqueue(e);
          else imageQueue.remove(e);
        }
      }, { rootMargin: "120px 0px" })
    : null;

  function observeAlbums() {
    if (!overview) return;
    imageQueue.clear();
    albumObserver?.disconnect();
    for (const e of visible) if (!e.loaded) albumObserver ? albumObserver.observe(e.image) : imageQueue.enqueue(e);
  }

  const ensureElement = (entry) => entry.element || (entry.kind === "date" ? (entry.element = createDateElement(entry.date, entry.placeLabel, entry.count || 0)) : createPhotoElement(entry));
  const applyEntryBox = (entry) => Object.assign(ensureElement(entry).style, { width: `${entry.w}px`, height: `${entry.h}px`, transform: `translate3d(${entry.x}px, ${entry.y}px, 0)` });

  function syncWindow() {
    if (overview || !surface || !grid) return;
    const sTop = surface.getBoundingClientRect().top;
    const over = Math.max(480, innerHeight * 0.75);
    const mTop = -sTop - over, mBot = -sTop + innerHeight + over;
    const uTop = -sTop - over * 1.6, uBot = -sTop + innerHeight + over * 1.6;
    const lTop = -sTop - 120, lBot = -sTop + innerHeight + 120;
    const focused = document.activeElement;
    const frag = document.createDocumentFragment();
    let currentYear = "";
    const yearLine = -sTop + Math.min(180, innerHeight * 0.25);

    for (const entry of visible) {
      const top = entry.y, bot = top + entry.h;
      if (entry.year && (!currentYear || top <= yearLine)) currentYear = entry.year;
      if (bot > mTop && top < mBot) {
        if (!entry.mounted) {
          entry.mounted = true;
          mountedSet.add(entry);
          applyEntryBox(entry);
          frag.append(entry.element);
        }
        if (entry.kind === "photo" && !entry.loaded && bot > lTop && top < lBot) imageQueue.enqueue(entry);
      } else if (entry.mounted && !(bot > uTop && top < uBot) && !(focused && entry.element?.contains(focused))) {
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
      scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; syncWindow(); });
    }, { passive: true });
  }

  const getGap = (cols) => (overview ? 16 : cols >= 5 ? 4 : 6);
  const getTileWidth = (w, cols) => (w - getGap(cols) * (cols - 1)) / cols;
  const getStops = (w) => {
    const bounds = overview ? albumColumnBounds(w) : photoColumnBounds(w);
    const stops = [];
    for (let cols = bounds.max; cols >= bounds.min; cols -= 1) stops.push({ cols, tileW: getTileWidth(w, cols) });
    return { stops, bounds };
  };
  const resolveColumns = (w) => {
    const bounds = overview ? albumColumnBounds(w) : photoColumnBounds(w);
    const cols = Math.max(bounds.min, Math.min(bounds.max, bounds.base - zoomOffset));
    zoomOffset = bounds.base - cols;
    return { cols, ...bounds };
  };

  function computePlan(width, columns) {
    const gap = getGap(columns);
    const colW = (width - gap * (columns - 1)) / columns;
    const positions = new Map();
    if (overview) {
      const tileH = colW / ALBUM_TILE_RATIO;
      visible.forEach((entry, idx) => {
        const y = Math.floor(idx / columns) * (tileH + gap);
        positions.set(entry, { x: (idx % columns) * (colW + gap), y, localTop: y, w: colW, h: tileH });
      });
      const rows = Math.ceil(visible.length / columns);
      return { positions, totalH: rows ? rows * tileH + (rows - 1) * gap : 0, colW };
    }
    const heights = new Float64Array(columns);
    for (const entry of visible) {
      let col = 0, minH = heights[0];
      for (let c = 1; c < columns; c += 1) if (heights[c] < minH) { minH = heights[c]; col = c; }
      if (entry.kind === "date") {
        for (let c = 0; c < col; c += 1) if (heights[c] - minH <= 48) { col = c; minH = heights[c]; break; }
      }
      const x = col * (colW + gap), y = minH;
      const h = colW / (entry.kind === "date" ? DATE_TILE_RATIO : entry.ratio || 1);
      heights[col] = y + h + gap;
      positions.set(entry, { x, y, localTop: y, w: colW, h });
    }
    return { positions, totalH: Math.max(0, Math.max(...heights) - gap), colW };
  }

  function layout() {
    const width = surface?.clientWidth || 0;
    if (!width) return;
    lastWidth = width;
    const { cols, min, max } = resolveColumns(width);
    if (zoomInBtn) zoomInBtn.disabled = cols <= min;
    if (zoomOutBtn) zoomOutBtn.disabled = cols >= max;
    const plan = computePlan(width, cols);
    for (const [entry, pos] of plan.positions) Object.assign(entry, pos);
    if (overview) { albumGrid.style.setProperty("--gallery-album-cols", String(cols)); return; }
    grid.style.height = `${plan.totalH}px`;
    const active = new Set(visible);
    for (const entry of mountedSet) {
      if (!active.has(entry)) { entry.mounted = false; mountedSet.delete(entry); entry.element.remove(); }
      else applyEntryBox(entry);
    }
  }

  // Dual-layer viewport-clipped zoom stage (120fps pinch & button zoom).
  let zoomStageEl = null;
  const ensureZoomStage = () => {
    if (!zoomStageEl) {
      zoomStageEl = el("div", "gallery-zoom-stage");
      zoomStageEl.setAttribute("aria-hidden", "true");
      zoomStageEl.hidden = true;
      document.body.append(zoomStageEl);
    }
    return zoomStageEl;
  };

  function findAnchor(lx, ly) {
    let best = null, bestD = Infinity;
    for (const e of visible) {
      if (lx >= e.x && lx <= e.x + e.w && ly >= e.y && ly <= e.y + e.h) return e;
      const d = Math.hypot(e.x + e.w / 2 - lx, e.y + e.h / 2 - ly);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function buildZoomLayer(session, stopIdx) {
    const cached = session.layers.get(stopIdx);
    if (cached) return cached;
    const { cols } = session.stops[stopIdx];
    const plan = computePlan(session.width, cols);
    const aPos = session.anchor ? plan.positions.get(session.anchor) : null;
    const aStageY = session.pinTop ? 0 : session.anchorScreenY - session.clipTop;
    const offsetY = session.pinTop ? 0 : aStageY - (aPos ? aPos.localTop + session.fracY * aPos.h : 0);
    const wrapper = el("div", "gallery-zoom-layer");
    Object.assign(wrapper.style, { opacity: "0", display: "none" });
    const scaler = el("div", "gallery-zoom-scaler");
    scaler.style.transformOrigin = `${session.originX}px ${aStageY}px`;
    const pad = Math.max(360, session.stageHeight * 0.7);
    const minY = -pad, maxY = session.stageHeight + pad;
    const frag = document.createDocumentFragment();

    for (const [entry, pos] of plan.positions) {
      const tileY = pos.localTop + offsetY;
      if (tileY + pos.h < minY || tileY > maxY) continue;
      if (entry.kind === "date") {
        const tile = ensureElement(entry).cloneNode(true);
        tile.className = "gallery-zoom-tile gallery-zoom-tile--date";
        Object.assign(tile.style, { width: `${pos.w}px`, height: `${pos.h}px`, transform: `translate3d(${pos.x}px, ${tileY}px, 0)` });
        frag.append(tile);
        continue;
      }
      const tile = el("div", "gallery-zoom-tile");
      Object.assign(tile.style, { width: `${pos.w}px`, height: `${pos.h}px`, transform: `translate3d(${pos.x}px, ${tileY}px, 0)` });
      if (entry.placeholder) tile.style.backgroundImage = `url('${entry.placeholder}')`;
      const imgSrc = entry.thumbSrc || (entry.loaded && entry.image ? entry.image.currentSrc : "");
      if (imgSrc) {
        const img = el("img");
        img.src = imgSrc; img.alt = ""; img.decoding = "sync";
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
    const minW = stops[0].tileW, maxW = stops.at(-1).tileW;
    let clampedW = virtualW;
    if (virtualW < minW) clampedW = minW * (1 - Math.tanh((1 - virtualW / minW) * 1.4) * 0.08);
    else if (virtualW > maxW) clampedW = maxW * (1 + Math.tanh((virtualW / maxW - 1) * 1.4) * 0.08);
    let lo = 0;
    for (let i = 0; i < stops.length - 1; i += 1) if (clampedW >= stops[i].tileW) lo = i;
    const hi = Math.min(lo + 1, stops.length - 1);
    const wLo = stops[lo].tileW, wHi = stops[hi].tileW;
    const t = hi === lo ? 0 : Math.max(0, Math.min(1, Math.log(Math.max(wLo, Math.min(wHi, clampedW)) / wLo) / Math.log(wHi / wLo)));
    const layerLo = buildZoomLayer(session, lo);
    const layerHi = hi !== lo && t > 0.002 ? buildZoomLayer(session, hi) : null;
    for (const [idx, l] of session.layers) if (idx !== lo && idx !== (layerHi ? hi : -1)) Object.assign(l.wrapper.style, { display: "none", opacity: "0" });
    Object.assign(layerLo.wrapper.style, { display: "block", opacity: String(layerHi ? 1 - t : 1) });
    layerLo.scaler.style.transform = `scale(${clampedW / wLo})`;
    if (layerHi) {
      Object.assign(layerHi.wrapper.style, { display: "block", opacity: String(t) });
      layerHi.scaler.style.transform = `scale(${clampedW / wHi})`;
    }
    Object.assign(session, { virtualW, lo, hi, t });
  }

  function startZoomSession(fx, fy) {
    const width = lastWidth || surface?.clientWidth || 0;
    if (!width || !visible.length) return null;
    if (zoomSession) {
      cancelAnimationFrame(zoomSession.settleFrame);
      zoomSession.settleFrame = 0;
      zoomSession.startW = zoomSession.virtualW;
      return zoomSession;
    }
    const sRect = surface.getBoundingClientRect();
    const navBot = Math.max(0, document.querySelector(".navbar")?.getBoundingClientRect().bottom || 0);
    const clipTop = Math.max(navBot, Math.min(sRect.top, innerHeight));
    const stageHeight = Math.max(1, innerHeight - clipTop);
    const pinTop = window.scrollY < 40 && sRect.top >= navBot - 2;
    const { stops, bounds } = getStops(width);
    const startIdx = Math.max(0, stops.findIndex((s) => s.cols === Math.max(bounds.min, Math.min(bounds.max, bounds.base - zoomOffset))));
    const startW = stops[startIdx].tileW;
    const ax = fx ?? sRect.left + width / 2;
    const ay = fy ?? Math.max(clipTop + 40, Math.min(innerHeight * 0.48, clipTop + stageHeight * 0.4));
    const anchor = pinTop ? null : findAnchor(ax - sRect.left, ay - sRect.top);
    const fracY = anchor?.h ? Math.min(1, Math.max(0, (ay - sRect.top - anchor.y) / anchor.h)) : 0.5;
    const stage = ensureZoomStage();
    stage.replaceChildren();
    Object.assign(stage.style, { left: `${sRect.left}px`, top: `${clipTop}px`, width: `${width}px`, height: `${stageHeight}px` });
    stage.hidden = false;
    zoomSession = { width, clipTop, stageHeight, pinTop, stops, bounds, startIdx, targetIdx: startIdx, startW, virtualW: startW, lo: startIdx, hi: startIdx, t: 0, anchor, fracY, anchorScreenY: anchor ? sRect.top + anchor.y + fracY * anchor.h : ay, originX: width / 2, stage, layers: new Map(), settleFrame: 0 };
    renderDualLayerFrame(zoomSession, startW);
    surface.style.opacity = "0";
    return zoomSession;
  }

  function finishZoomSession(session, targetIdx) {
    if (zoomSession !== session) return;
    cancelAnimationFrame(session.settleFrame);
    zoomOffset = session.bounds.base - session.stops[targetIdx].cols;
    saveZoomOffset(zoomKey, zoomOffset);
    zoomSession = null;
    layout();
    if (session.anchor) {
      const deltaY = surface.getBoundingClientRect().top + session.anchor.y + session.fracY * session.anchor.h - session.anchorScreenY;
      if (Math.abs(deltaY) > 1) window.scrollBy(0, deltaY);
    }
    if (!overview) syncWindow();
    surface.style.opacity = "";
    session.stage.hidden = true;
    session.stage.replaceChildren();
    imageQueue.resume();
  }

  function settleZoomSession(targetIdxOverride = null, durationMs = 220) {
    const s = zoomSession;
    if (!s) return;
    let targetIdx = targetIdxOverride;
    if (targetIdx === null) {
      const { stops, startIdx, virtualW, lo, hi, t } = s;
      targetIdx = virtualW <= stops[0].tileW ? 0 : virtualW >= stops.at(-1).tileW ? stops.length - 1 : lo === startIdx && t > 0.22 ? hi : hi === startIdx && t < 0.78 ? lo : t >= 0.5 ? hi : lo;
    }
    targetIdx = Math.max(0, Math.min(s.stops.length - 1, targetIdx));
    s.targetIdx = targetIdx;
    const targetW = s.stops[targetIdx].tileW;
    if (reducedMotion() || Math.abs(s.virtualW - targetW) < 0.5) return finishZoomSession(s, targetIdx);
    const fromW = s.virtualW, t0 = performance.now();
    cancelAnimationFrame(s.settleFrame);
    const tick = (now) => {
      if (zoomSession !== s) return;
      const p = Math.min(1, (now - t0) / durationMs);
      renderDualLayerFrame(s, fromW + (targetW - fromW) * (1 - (1 - p) ** 3));
      if (p < 1) s.settleFrame = requestAnimationFrame(tick);
      else finishZoomSession(s, targetIdx);
    };
    s.settleFrame = requestAnimationFrame(tick);
  }

  attachGridZoom(root, surface, {
    isDisabled: () => menuOpen || Boolean(viewer?.isOpen()),
    isZooming: () => Boolean(zoomSession),
    onZoomStart: (fx, fy) => startZoomSession(fx, fy),
    onZoomScale: (factor, fx, fy) => { const s = zoomSession || startZoomSession(fx, fy); if (s) renderDualLayerFrame(s, s.startW * factor); },
    onZoomEnd: () => settleZoomSession(null, 210),
  });

  const stepZoom = (dir) => {
    const wasActive = Boolean(zoomSession);
    const s = startZoomSession();
    if (!s) return;
    settleZoomSession(Math.max(0, Math.min(s.stops.length - 1, (wasActive ? s.targetIdx : s.startIdx) + dir)), 240);
  };
  zoomInBtn?.addEventListener("click", () => stepZoom(1));
  zoomOutBtn?.addEventListener("click", () => stepZoom(-1));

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
      const dateCounts = new Map(), datePlaces = new Map();
      for (const e of matchedEntries) {
        const d = String(e.date || "").slice(0, 10);
        if (!d) continue;
        dateCounts.set(d, (dateCounts.get(d) || 0) + 1);
        if (e.placeLabel && !datePlaces.has(d)) datePlaces.set(d, e.placeLabel);
      }
      const tiles = [];
      let prevDate = "";
      for (const e of matchedEntries) {
        const d = String(e.date || "").slice(0, 10);
        if (d && d !== prevDate) {
          prevDate = d;
          let tile = dateTileMap.get(d);
          const count = dateCounts.get(d) || 0;
          if (!tile) {
            tile = { kind: "date", date: d, year: d.slice(0, 4), placeLabel: datePlaces.get(d) || "", count, element: null, mounted: false, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
            dateTileMap.set(d, tile);
          } else {
            tile.count = count;
            const cnt = tile.element?.querySelector("[data-date-count]");
            if (cnt) cnt.textContent = String(count);
          }
          tiles.push(tile);
        }
        tiles.push(e);
      }
      visible = tiles;
    }

    lastFilterState = state;
    syncFilterControls(state);
    const denom = Math.max(entries.length, totalHint);
    if (countEl) {
      const anyFilter = state.year !== "all" || state.topics.size > 0 || state.places.size > 0;
      countEl.textContent = anyFilter && visiblePhotos.length < denom ? `${visiblePhotos.length} / ${denom}` : String(denom);
    }
    if (visiblePhotos[0]?.year) activeScrollYear = visiblePhotos[0].year;
    updateNavbarContext(state, visiblePhotos.length);
    for (const { link, url } of cardLinks) {
      const sel = { ...state, topics: new Set(state.topics), places: new Set(state.places) };
      if (mode === "topics") sel.topics.clear(); else sel.places.clear();
      link.href = galleryFilterUrl(url.href, sel);
    }
    if (empty) empty.hidden = visiblePhotos.length > 0;
    layout();
    if (overview) observeAlbums(); else syncWindow();
  };

  window.addEventListener("popstate", applyFilters);
  applyFilters();

  const photosSrc = !overview && root.dataset.photosSrc;
  if (photosSrc) {
    fetch(photosSrc)
      .then((res) => (res.ok ? res.json() : null))
      .then((manifest) => {
        if (!Array.isArray(manifest) || manifest.length <= entries.length) return;
        const ssrBySrc = new Map(entries.map((e) => [e.originalSrc, e]));
        entries = manifest.map((item) => {
          const existing = ssrBySrc.get(item.o);
          if (existing) { existing.placeLabel = item.pl || existing.placeLabel; return existing; }
          return { kind: "photo", element: null, image: null, title: item.t || "", originalSrc: item.o, src: item.s, placeholder: item.ph || "", thumbSrc: "", date: item.d || "", year: item.y || "", placeLabel: item.pl || "", location: item.l || "", latitude: item.lat, longitude: item.lng, ratio: item.r || 1, filterGroups: [[item.y, item.tp, item.p]], loaded: false, mounted: false, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
        });
        applyFilters();
      })
      .catch(() => {});
  }

  if (surface) {
    new ResizeObserver((changes) => {
      if (Math.abs(changes[0].contentRect.width - lastWidth) <= 1 || resizeFrame || zoomSession) return;
      resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; layout(); syncWindow(); });
    }).observe(surface);
  }

  if (viewer && surface && !overview) {
    surface.addEventListener("click", (e) => {
      const link = e.target.closest(".gallery-image-link");
      if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const photoEl = link.closest("[data-gallery-photo]");
      const index = visiblePhotos.findIndex((entry) => entry.element === photoEl);
      if (index < 0) return;
      viewer.open(
        visiblePhotos.map((en) => ({ title: en.title, src: en.originalSrc, original: en.originalSrc, placeholder: en.placeholder, thumbSrc: en.thumbSrc || (en.loaded && en.image ? en.image.currentSrc : ""), ratio: en.ratio, date: en.date, location: en.location, latitude: en.latitude, longitude: en.longitude, sourceEntry: en })),
        index,
        link,
      );
    });
  }
}

(window.__gnixPrerender?.runWhenActivated || ((cb) => cb()))(initGallery);
