import { galleryFilterUrl, matchesGalleryFilters, parseGalleryFilters, sameGalleryFilters } from "./gallery-filters.js";
import { createExifIcon } from "./gallery-icons.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { clamp, createFrameLoop, createVelocityTracker, project, reducedMotion, rubberband, stepSpring } from "./gallery-spring.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { attachGridZoom } from "./gallery-zoom.js";
import { getNavbarBreadcrumb } from "./main.js";

const ZOOM_STORAGE_KEY = "gnix:gallery-zoom";
const ALBUM_ZOOM_STORAGE_KEY = "gnix:gallery-album-zoom";
const ALBUM_TILE_RATIO = 4 / 3;
const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const photoColumnBounds = (w) => (w < 600 ? { min: 1, base: 2, max: 4 } : w < 1020 ? { min: 1, base: 2, max: 5 } : { min: 2, base: 3, max: 6 });
const albumColumnBounds = (w) => (w < 600 ? { min: 1, base: 2, max: 3 } : w < 1020 ? { min: 2, base: 3, max: 4 } : { min: 2, base: 4, max: 5 });

function readZoomOffset(key) {
  try { const n = Number.parseInt(sessionStorage.getItem(key) || "0", 10); return Number.isFinite(n) ? n : 0; } catch { return 0; }
}
function saveZoomOffset(key, val) {
  try { sessionStorage.setItem(key, String(val)); } catch {}
}

function loadImageIntoElement(img, src, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      img.removeEventListener("load", onLoad);
      img.removeEventListener("error", onError);
    };
    const finish = async () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (img.naturalWidth <= 1) return reject(new Error("Empty image"));
      try { await img.decode(); } catch {}
      resolve({ url: src, ratio: img.naturalWidth / img.naturalHeight });
    };
    const onLoad = () => { finish(); };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Image load failed"));
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Image load timeout"));
    }, timeoutMs);
    img.loading = "eager";
    img.decoding = "async";
    img.addEventListener("load", onLoad, { once: true });
    img.addEventListener("error", onError, { once: true });
    if (img.getAttribute("src") === src) img.src = EMPTY_IMAGE;
    img.src = src;
    if (img.complete && img.naturalWidth > 1) finish();
  });
}

async function loadGridImageWithRetry(img, src, fallbackSrc) {
  const candidates = fallbackSrc && fallbackSrc !== src ? [src, src, fallbackSrc] : [src, src];
  let err;
  for (let i = 0; i < candidates.length; i += 1) {
    if (i) await new Promise((r) => setTimeout(r, 300));
    try { return await loadImageIntoElement(img, candidates[i]); } catch (e) { err = e; }
  }
  if (!img.classList.contains("is-loaded")) img.src = EMPTY_IMAGE;
  throw err || new Error("Unable to load image");
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function formatByteSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)}MB` : `${Math.round(n / 1024)}KB`;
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

  const cap = el("figcaption", "gallery-caption text-sm");
  const head = el("div", "gallery-caption-head");
  head.append(el("span", "gallery-caption-title text-base", entry.title));
  if (entry.topicTitle) head.append(el("span", "gallery-caption-tag text-xs", entry.topicTitle));
  const note = entry.city || entry.date;
  if (note) head.append(el("span", "gallery-caption-date text-xs", note));
  cap.append(head);

  const specs = [entry.format, entry.dimensions, formatByteSize(entry.size)].filter(Boolean).join(" · ");
  if (specs) cap.append(el("span", "gallery-caption-specs text-xs", specs));

  const ex = entry.exif || {};
  const chips = [
    ["lens", ex.focalLength35 || ex.focalLength],
    ["aperture", ex.aperture],
    ["shutter", ex.shutter],
    ["iso", ex.iso != null ? `ISO ${ex.iso}` : ""],
  ].filter(([, v]) => Boolean(v));
  if (chips.length) {
    const exifGrid = el("div", "gallery-caption-exif");
    for (const [kind, val] of chips) {
      const chip = el("span", "gallery-caption-chip text-xs");
      const iconWrap = el("span", "gallery-caption-chip__icon");
      const svg = createExifIcon(kind);
      if (svg) iconWrap.append(svg);
      chip.append(iconWrap, el("span", "", String(val)));
      exifGrid.append(chip);
    }
    cap.append(exifGrid);
  }

  fig.append(link, cap);
  entry.element = fig;
  entry.image = img;
  return fig;
}

function initGallery() {
  const root = document.querySelector("[data-gallery]");
  if (!root) return;

  const mode = root.dataset.galleryMode || "time";
  const isMap = mode === "map";
  const overview = mode === "topics" || mode === "locations";
  const removeFilterLabel = root.dataset.removeFilterLabel || "Remove filter";

  const viewLinks = [...document.querySelectorAll("[data-gallery-view-link]")];
  const sheet = document.querySelector("[data-filter-sheet]");
  const sheetTrigger = document.querySelector("[data-filter-sheet-trigger]");
  const sheetFooter = sheet?.querySelector("[data-sheet-footer]");
  const sheetStatus = sheet?.querySelector("[data-sheet-status]");
  const albumEmpty = sheet?.querySelector("[data-gallery-album-empty]");
  const chipsBar = root.querySelector("[data-gallery-chips]");
  const chipsList = root.querySelector("[data-gallery-chips-list]");
  const clearButtons = [...document.querySelectorAll("[data-gallery-clear]")];
  const topicSearch = sheet?.querySelector("[data-gallery-topic-search]");
  const yearControls = [...(sheet?.querySelectorAll("[data-gallery-year]") || [])];
  const topicControls = [...(sheet?.querySelectorAll("[data-gallery-topic-filter]") || [])];
  const placeControls = [...(sheet?.querySelectorAll("[data-gallery-place-filter]") || [])];
  const countEl = root.querySelector("[data-gallery-count]");
  const sortBtn = root.querySelector("[data-gallery-sort]");
  const headerEl = root.querySelector(".gallery-header");
  const titleText = root.querySelector(".gallery-title")?.textContent?.trim() || "";
  const breadcrumb = getNavbarBreadcrumb();

  let activeScrollContext = "";
  let headerPassed = false;
  let lastFilterState = null;

  function updateNavbarContext(state) {
    if (!breadcrumb) return;
    const chips = state ? activeFilterEntries(state) : [];
    const chipLabel = chips.length ? (chips.find((c) => c.key !== "year")?.label || chips[0].label) : "";
    if (!headerPassed) return breadcrumb.setLabel(chipLabel || null);
    if (!overview && !isMap) return breadcrumb.setLabel(activeScrollContext || chipLabel || titleText || null);
    breadcrumb.setLabel(chipLabel || titleText || null);
  }

  // Dismiss open filter popover on outside tap/click without click-through.
  const galleryPopovers = [sheet].filter(Boolean);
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
    if (match) return (match.querySelector(".gallery-sheet__cell-name") || match.querySelector("span:first-child") || match).textContent.trim();
    if (attr === "galleryTopicFilter") {
      const card = root.querySelector(`[data-gallery-topic="${CSS.escape(id)}"] .gallery-album__title`);
      if (card) return card.textContent.trim();
    }
    return id;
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
        const btn = el("button", "gallery-chip text-sm");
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

  const unitLabel = root.dataset.galleryUnit || "photos";
  const totalHint = Number(root.dataset.galleryTotal || 0);
  let currentMatchedCount = totalHint;
  let currentTotalCount = totalHint;

  function updateSheetStatus(matched = currentMatchedCount, total = currentTotalCount) {
    currentMatchedCount = matched;
    currentTotalCount = total;
    if (!sheetStatus) return;
    if (!total) {
      sheetStatus.textContent = `0 ${unitLabel}`;
      return;
    }
    sheetStatus.textContent = matched < total ? `${matched} / ${total} ${unitLabel}` : `${total} ${unitLabel}`;
  }

  function positionFilterSheet() {
    if (!sheet || !sheetTrigger) return;
    if (innerWidth <= 640) {
      sheet.style.removeProperty("--popup-inset");
      return;
    }
    const r = sheetTrigger.getBoundingClientRect();
    const sheetW = Math.min(392, innerWidth - 32);
    const left = Math.max(12, Math.min(innerWidth - sheetW - 12, Math.round(r.left)));
    sheet.style.setProperty("--popup-inset", `${Math.round(r.bottom + 6)}px auto auto ${left}px`);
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
    if (sheetTrigger) sheetTrigger.dataset.active = visibleChips.length ? "true" : "false";
    if (sheetFooter) sheetFooter.dataset.hasFilter = anyFilter ? "true" : "false";
    updateSheetStatus();
    clearButtons.forEach((b) => { b.hidden = !anyFilter; });
    if (sortBtn) {
      const order = state.sort === "asc" ? "asc" : "desc";
      const label = order === "asc" ? sortBtn.dataset.labelAsc : sortBtn.dataset.labelDesc;
      sortBtn.dataset.order = order;
      if (label) {
        sortBtn.setAttribute("aria-label", label);
        sortBtn.title = label;
      }
    }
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
    navigateWithState({ view: prev.view, year: "all", topics: new Set(), places: new Set(), sort: prev.sort }, prev);
  };

  sortBtn?.addEventListener("click", () => {
    const prev = readFilters();
    const state = { ...prev, topics: new Set(prev.topics), places: new Set(prev.places), sort: prev.sort === "asc" ? "desc" : "asc" };
    navigateWithState(state, prev);
  });

  sheet?.addEventListener("beforetoggle", (e) => {
    if (e.newState !== "open") {
      sheet.classList.remove("is-sheet-dragging");
      sheet.style.removeProperty("transform");
      return;
    }
    sheet.classList.remove("is-sheet-dragging");
    sheet.style.removeProperty("transform");
    positionFilterSheet();
    if (topicSearch) {
      topicSearch.value = "";
      topicControls.forEach((b) => { b.hidden = false; });
      if (albumEmpty) albumEmpty.hidden = true;
    }
    syncFilterControls(readFilters());
  });
  sheet?.addEventListener("toggle", (e) => sheetTrigger?.setAttribute("aria-expanded", String(e.newState === "open")));

  // Mobile swipe-down to dismiss the filter bottom sheet.
  if (sheet) {
    const sheetAlbums = sheet.querySelector("[data-gallery-album-list]");
    const sheetVel = createVelocityTracker(90);
    let sheetDrag = null;
    let sheetY = 0;
    let sheetVy = 0;
    let sheetTargetY = 0;
    let sheetDismissing = false;
    let suppressSheetClickUntil = 0;

    sheet.addEventListener("click", (e) => {
      if (Date.now() < suppressSheetClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, { capture: true });

    const filterSheetLoop = createFrameLoop((dt) => {
      const res = stepSpring(sheetY, sheetVy, sheetTargetY, dt, {
        damping: 1.0,
        response: sheetDismissing ? 0.24 : 0.30,
        epsPos: 0.4,
        epsVel: 3,
      });
      sheetY = res.pos;
      sheetVy = res.vel;
      sheet.style.transform = `translate3d(0, ${sheetY.toFixed(2)}px, 0)`;
      if (!res.settled) return true;
      sheet.classList.remove("is-sheet-dragging");
      sheet.style.removeProperty("transform");
      const shouldHide = sheetDismissing;
      sheetDismissing = false;
      sheetY = 0;
      sheetVy = 0;
      if (shouldHide && sheet.matches(":popover-open")) sheet.hidePopover();
      return false;
    });

    sheet.addEventListener("touchstart", (e) => {
      if (innerWidth > 640 || !sheet.matches(":popover-open") || e.touches.length !== 1) return;
      if (e.target.closest("input")) return;
      const t = e.touches[0];
      const inAlbums = Boolean(sheetAlbums?.contains(e.target));
      if (inAlbums && sheetAlbums.scrollTop > 1) return;
      filterSheetLoop.stop();
      sheetVel.reset();
      sheetVel.push(t.clientX, t.clientY);
      sheetDrag = { id: t.identifier, x: t.clientX, y: t.clientY, lockY: t.clientY, startY: sheetY, inAlbums, locked: false, rejected: false };
    }, { passive: true });

    sheet.addEventListener("touchmove", (e) => {
      if (!sheetDrag) return;
      if (e.touches.length > 1) { sheetDrag = null; return; }
      let t = null;
      for (let i = 0; i < e.touches.length; i += 1) if (e.touches[i].identifier === sheetDrag.id) { t = e.touches[i]; break; }
      if (!t) return;
      const dx = t.clientX - sheetDrag.x;
      const dy = t.clientY - sheetDrag.y;
      if (!sheetDrag.locked && !sheetDrag.rejected) {
        const atTop = !sheetDrag.inAlbums || !sheetAlbums || sheetAlbums.scrollTop <= 1;
        if (dy > 0 && dy >= Math.abs(dx) && atTop) {
          if (e.cancelable) e.preventDefault();
          if (dy >= 5) {
            sheetDrag.locked = true;
            sheetDrag.lockY = t.clientY;
            sheet.classList.add("is-sheet-dragging");
          } else {
            return;
          }
        } else if (dy < -4 || Math.abs(dx) > 8) {
          sheetDrag.rejected = true;
          return;
        } else {
          return;
        }
      }
      if (!sheetDrag.locked) return;
      if (e.cancelable) e.preventDefault();
      sheetVel.push(t.clientX, t.clientY);
      const raw = sheetDrag.startY + (t.clientY - sheetDrag.lockY);
      sheetY = raw >= 0 ? raw : rubberband(raw, 48, 0.35);
      sheet.style.transform = `translate3d(0, ${sheetY.toFixed(2)}px, 0)`;
    }, { passive: false });

    const endFilterSheetTouch = (e) => {
      if (!sheetDrag) return;
      let t = null;
      for (let i = 0; i < e.changedTouches.length; i += 1) if (e.changedTouches[i].identifier === sheetDrag.id) { t = e.changedTouches[i]; break; }
      if (!t) return;
      const g = sheetDrag;
      sheetDrag = null;
      if (!g.locked) return;
      suppressSheetClickUntil = Date.now() + 320;
      const { vy } = e.type === "touchend" ? sheetVel.get() : { vy: 0 };
      const h = sheet.offsetHeight || 360;
      const projected = sheetY + project(vy, 0.996);
      const shouldClose = sheetY > 88 || projected > h * 0.42 || vy > 500;
      if (reducedMotion()) {
        sheet.classList.remove("is-sheet-dragging");
        sheet.style.removeProperty("transform");
        sheetY = 0; sheetVy = 0;
        if (shouldClose && sheet.matches(":popover-open")) sheet.hidePopover();
        return;
      }
      sheetVy = vy;
      sheetDismissing = shouldClose;
      sheetTargetY = shouldClose ? h + 24 : 0;
      filterSheetLoop.start();
    };
    sheet.addEventListener("touchend", endFilterSheetTouch, { passive: true });
    sheet.addEventListener("touchcancel", endFilterSheetTouch, { passive: true });
  }
  window.addEventListener("resize", () => { if (sheet?.matches(":popover-open")) positionFilterSheet(); }, { passive: true });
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
  topicSearch?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const firstMatch = topicControls.find((b) => !b.hidden);
      if (firstMatch) {
        e.preventDefault();
        firstMatch.click();
      }
      return;
    }
    if (e.key !== "Escape" || !topicSearch.value) return;
    e.preventDefault();
    e.stopPropagation();
    topicSearch.value = "";
    topicSearch.dispatchEvent(new Event("input"));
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
  empty?.addEventListener("click", (e) => {
    if (e.target.closest("[data-gallery-clear]")) clearAllFilters();
  });
  const zoomInBtn = root.querySelector("[data-gallery-zoom-in]");
  const zoomOutBtn = root.querySelector("[data-gallery-zoom-out]");
  const siteMenu = document.getElementById("navbar-menu");
  const viewerEl = root.querySelector("[data-gallery-viewer]");

  if (isMap || (!albumGrid && !grid)) {
    window.addEventListener("gnix:gallery-map-count", (e) => {
      if (e.detail) updateSheetStatus(e.detail.matched, e.detail.total);
    });
    applyFilters = () => {
      const state = readFilters();
      lastFilterState = state;
      syncFilterControls(state);
      updateNavbarContext(state);
      window.dispatchEvent(new CustomEvent("gnix:gallery-filters-change", { detail: { state } }));
    };
    window.addEventListener("popstate", applyFilters);
    applyFilters();
    return;
  }

  const popoverElements = [siteMenu, sheet].filter(Boolean);
  let menuOpen = popoverElements.some((p) => p.matches(":popover-open"));
  let zoomSession = null;
  function revealEntry(entry, url, ratio) {
    const img = entry.image || (createPhotoElement(entry), entry.image);
    entry.loaded = true;
    entry.thumbSrc = url;
    delete img.dataset.gallerySrc;
    if (img.getAttribute("src") !== url) {
      img.loading = "eager";
      img.src = url;
    }
    if (!overview) {
      img.style.removeProperty("aspect-ratio");
      if (ratio && Math.abs(ratio - entry.ratio) > 0.01) {
        entry.ratio = ratio;
        if (!resizeFrame && !zoomSession) resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; layout(); syncWindow(); });
      }
    }
    img.classList.add("is-loaded");
    const parent = img.parentElement;
    if (parent && parent.style.backgroundImage && parent.style.backgroundImage !== "none") {
      if (reducedMotion()) parent.style.backgroundImage = "none";
      else setTimeout(() => { if (img.classList.contains("is-loaded")) parent.style.backgroundImage = "none"; }, 280);
    }
  }

  const viewer = createGalleryViewer(viewerEl, {
    mapBase: root.dataset.galleryUrlMap || "/gallery/map/",
    onShow: (item) => { if (item.sourceEntry && !item.sourceEntry.loaded) imageQueue.loadNow(item.sourceEntry); },
    onLoad: (item, loadedImg) => {
      item.thumbSrc = item.src;
      if (item.sourceEntry && !item.sourceEntry.loaded) {
        const ratio = loadedImg.naturalWidth > 1 && loadedImg.naturalHeight > 1 ? loadedImg.naturalWidth / loadedImg.naturalHeight : 0;
        revealEntry(item.sourceEntry, item.src, ratio);
      }
    },
    onClose: () => imageQueue.resume(),
  });

  const zoomKey = overview ? ALBUM_ZOOM_STORAGE_KEY : ZOOM_STORAGE_KEY;
  let zoomOffset = readZoomOffset(zoomKey);
  let lastWidth = 0;
  let resizeFrame = 0;
  let scrollFrame = 0;

  const parsePlaceholder = (img) => (img?.parentElement?.style.backgroundImage || "").match(/^url\(["']?(.*?)["']?\)$/)?.[1] || "";
  const block = { grid: overview ? albumGrid : grid, top: 0 };

  const albumBase = (root.dataset.galleryAlbumBase || "/gallery/").replace(/\/?$/, "/");
  const topicTitleById = new Map(
    topicControls.map((b) => [b.dataset.galleryTopicFilter, (b.querySelector(".gallery-sheet__cell-name") || b).textContent.trim()]),
  );
  const placeTitleById = new Map(
    placeControls.map((b) => [b.dataset.galleryPlaceFilter, (b.querySelector(".gallery-sheet__cell-name") || b).textContent.trim()]),
  );

  let entries = overview
    ? [...albumGrid.querySelectorAll("[data-gallery-topic]")].map((node) => {
        const image = node.querySelector("img");
        return { kind: "album", element: node, image, title: node.querySelector(".gallery-album__title")?.textContent?.trim() || "", src: image.dataset.gallerySrc || "", placeholder: parsePlaceholder(image), thumbSrc: "", ratio: ALBUM_TILE_RATIO, filterGroups: JSON.parse(node.dataset.filterGroups || "[]"), loaded: false, mounted: true, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
      })
    : [...grid.querySelectorAll("[data-gallery-photo]")].map((node) => {
        const image = node.querySelector("img");
        const a = node.querySelector("a");
        const topicId = node.dataset.topic || "";
        let exif = null, tone = null;
        try { if (node.dataset.exif) exif = JSON.parse(node.dataset.exif); } catch {}
        try { if (node.dataset.tone) tone = JSON.parse(node.dataset.tone); } catch {}
        return { kind: "photo", id: node.dataset.id || "", element: node, image, title: node.dataset.title || "", originalSrc: a?.dataset.original || a?.href || image.dataset.gallerySrc || "", src: image.dataset.gallerySrc || a?.href || "", placeholder: parsePlaceholder(image), thumbSrc: "", date: node.dataset.date || "", dateTaken: node.dataset.taken || "", year: node.dataset.year || "", city: node.dataset.city || "", topicId, topicTitle: node.dataset.topicTitle || topicTitleById.get(topicId) || "", width: Number(node.dataset.width) || 0, height: Number(node.dataset.height) || 0, size: Number(node.dataset.size) || 0, format: node.dataset.format || "", dimensions: node.dataset.dimensions || "", placeLabel: "", location: node.dataset.location || "", latitude: node.dataset.latitude, longitude: node.dataset.longitude, exif, tone, ratio: Number(node.dataset.ratio) || 1, filterGroups: [[node.dataset.year, topicId, node.dataset.place]], loaded: false, mounted: false, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
      });

  if (!overview && grid) {
    grid.replaceChildren();
    grid.dataset.masonry = "ready";
  }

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

  const getPreloadMargin = () => Math.max(360, innerHeight * 0.6);

  const imageQueue = createImageQueue({
    concurrency: 8,
    isPaused: () => menuOpen || Boolean(zoomSession) || Boolean(viewer?.isOpen()),
    getContext: () => ({
      height: innerHeight,
      margin: getPreloadMargin(),
      surfaceTop: overview ? 0 : surface.getBoundingClientRect().top,
      rects: new Map(),
    }),
    canStart: (entry, { height, margin, surfaceTop, rects }) => {
      if (entry.kind === "date" || entry.hidden || entry.loaded || !entry.src) return false;
      if (overview) {
        const r = entry.image.getBoundingClientRect();
        rects.set(entry.image, r);
        return r.bottom > -margin && r.top < height + margin;
      }
      if (!entry.mounted) return false;
      const top = surfaceTop + entry.y;
      return top + entry.h > -margin && top < height + margin;
    },
    priority: (entry, { height, surfaceTop, rects }) => {
      if (overview) {
        const r = rects.get(entry.image);
        if (r.bottom > 0 && r.top < height) return Math.max(0, r.top);
        return height + Math.abs(r.top);
      }
      const top = surfaceTop + entry.y;
      if (top + entry.h > 0 && top < height) return Math.max(0, top);
      return height + Math.abs(top);
    },
    load: async (entry) => {
      if (!entry.src || entry.loaded) return;
      const img = entry.image || (createPhotoElement(entry), entry.image);
      const res = await loadGridImageWithRetry(img, entry.src, entry.originalSrc);
      if (!res?.url || entry.loaded) return;
      revealEntry(entry, res.url, res.ratio);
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
      }, { rootMargin: "360px 0px" })
    : null;

  function observeAlbums() {
    if (!overview) return;
    imageQueue.clear();
    albumObserver?.disconnect();
    for (const e of visible) if (!e.loaded) albumObserver ? albumObserver.observe(e.image) : imageQueue.enqueue(e);
  }

  const ensureElement = (entry) => entry.element || createPhotoElement(entry);
  const applyEntryBox = (entry) => Object.assign(ensureElement(entry).style, { width: `${entry.w}px`, height: `${entry.h}px`, transform: `translate3d(${entry.x}px, ${entry.y}px, 0)` });

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function formatViewportRange(firstDate, lastDate, city) {
    if (!firstDate) return "";
    const parseYM = (iso) => {
      const [y, m] = String(iso).split("-");
      const mi = Number(m) - 1;
      return y && mi >= 0 && mi < 12 ? { y, m: MONTHS[mi] } : y ? { y, m: "" } : null;
    };
    const a = parseYM(firstDate);
    const b = parseYM(lastDate || firstDate);
    if (!a) return "";
    let range = a.m ? `${a.m} ${a.y}` : a.y;
    if (b && (a.y !== b.y || a.m !== b.m)) {
      if (a.y === b.y && a.m && b.m) range = `${a.m} – ${b.m} ${a.y}`;
      else range = `${a.m ? `${a.m} ` : ""}${a.y} – ${b.m ? `${b.m} ` : ""}${b.y}`;
    }
    return city ? `${range} · ${city}` : range;
  }

  function syncWindow() {
    if (overview || !surface || !grid) return;
    const sTop = surface.getBoundingClientRect().top;
    const over = Math.max(480, innerHeight * 0.75);
    const mTop = -sTop - over, mBot = -sTop + innerHeight + over;
    const uTop = -sTop - over * 1.6, uBot = -sTop + innerHeight + over * 1.6;
    const preload = getPreloadMargin();
    const lTop = -sTop - preload, lBot = -sTop + innerHeight + preload;
    const vTop = -sTop + 56, vBot = -sTop + innerHeight;
    const focused = document.activeElement;
    const frag = document.createDocumentFragment();
    let minDate = "", maxDate = "";
    const cityCounts = new Map();

    for (const entry of visible) {
      const top = entry.y, bot = top + entry.h;
      if (bot > vTop && top < vBot) {
        if (entry.date) {
          if (!minDate || entry.date < minDate) minDate = entry.date;
          if (!maxDate || entry.date > maxDate) maxDate = entry.date;
        }
        if (entry.city) cityCounts.set(entry.city, (cityCounts.get(entry.city) || 0) + 1);
      }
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
    let topCity = "", topCount = 0;
    for (const [c, n] of cityCounts) if (n > topCount) { topCity = c; topCount = n; }
    const nextContext = formatViewportRange(minDate, maxDate, topCity);
    if (nextContext !== activeScrollContext) {
      activeScrollContext = nextContext;
      updateNavbarContext(lastFilterState);
    }
  }

  if (!overview) {
    window.addEventListener("scroll", () => {
      if (scrollFrame || zoomSession) return;
      scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; syncWindow(); });
    }, { passive: true });
  }

  const getAlbumMetrics = () => {
    if (!overview || !albumGrid) return { colGap: 16, rowGap: 26, metaH: 52, padTop: 4 };
    const cs = getComputedStyle(albumGrid);
    const colGap = Number.parseFloat(cs.columnGap) || 16;
    const rowGap = Number.parseFloat(cs.rowGap) || 26;
    const padTop = Number.parseFloat(cs.paddingTop) || 0;
    const sampleMeta = visible[0]?.element?.querySelector(".gallery-album__meta");
    const metaH = sampleMeta?.getBoundingClientRect().height || 52;
    return { colGap, rowGap, metaH, padTop };
  };
  const getPhotoDensity = (w, cols) => {
    if ((w < 600 && cols >= 4) || cols >= 5) return "contact";
    if ((w >= 1020 && cols <= 2) || (w < 1020 && cols <= 1)) return "exhibition";
    return "wall";
  };
  const getPhotoMetrics = (w, cols) => {
    const density = getPhotoDensity(w, cols);
    if (density === "contact") return { density, colGap: 3, rowGap: 3, captionH: 0 };
    if (density === "exhibition") {
      const colGap = w >= 1020 ? Math.round(Math.min(34, Math.max(24, w * 0.024))) : 20;
      return { density, colGap, rowGap: colGap + 18, captionH: 30 };
    }
    return { density, colGap: 6, rowGap: 6, captionH: 0 };
  };
  const getGap = (w, cols) => (overview ? getAlbumMetrics().colGap : getPhotoMetrics(w, cols).colGap);
  const getTileWidth = (w, cols) => (w - getGap(w, cols) * (cols - 1)) / cols;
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
    const positions = new Map();
    if (overview) {
      const { colGap: gap, rowGap, metaH, padTop } = getAlbumMetrics();
      const colW = (width - gap * (columns - 1)) / columns;
      const coverH = colW / ALBUM_TILE_RATIO;
      const cardH = coverH + metaH;
      visible.forEach((entry, idx) => {
        const y = padTop + Math.floor(idx / columns) * (cardH + rowGap);
        positions.set(entry, { x: (idx % columns) * (colW + gap), y, localTop: y, w: colW, h: cardH, coverH });
      });
      const rows = Math.ceil(visible.length / columns);
      return { positions, totalH: rows ? padTop + rows * cardH + (rows - 1) * rowGap : 0, colW, density: "album" };
    }
    const { density, colGap: gap, rowGap, captionH } = getPhotoMetrics(width, columns);
    const colW = (width - gap * (columns - 1)) / columns;
    const heights = new Float64Array(columns);
    for (const entry of visible) {
      let col = 0, minH = heights[0];
      for (let c = 1; c < columns; c += 1) if (heights[c] < minH) { minH = heights[c]; col = c; }
      const x = col * (colW + gap), y = minH;
      const photoH = colW / (entry.ratio || 1);
      const h = photoH + captionH;
      heights[col] = y + h + rowGap;
      positions.set(entry, { x, y, localTop: y, w: colW, h, photoH });
    }
    return { positions, totalH: Math.max(0, Math.max(...heights) - rowGap), colW, density };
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
    grid.dataset.density = plan.density;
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
      const tile = el("div", "gallery-zoom-tile");
      const tileH = pos.coverH ?? pos.photoH ?? pos.h;
      Object.assign(tile.style, { width: `${pos.w}px`, height: `${tileH}px`, transform: `translate3d(${pos.x}px, ${tileY}px, 0)` });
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

  function settleZoomSession(targetIdxOverride = null, logVelocity = 0) {
    const s = zoomSession;
    if (!s) return;
    let targetIdx = targetIdxOverride;
    if (targetIdx === null) {
      const { stops, startIdx, virtualW, lo, hi, t } = s;
      // Project pinch velocity in log-scale space so quick flick-pinches commit naturally.
      const projectedW = virtualW * Math.exp(clamp(logVelocity * 0.14, -0.65, 0.65));
      if (projectedW <= stops[0].tileW) {
        targetIdx = 0;
      } else if (projectedW >= stops.at(-1).tileW) {
        targetIdx = stops.length - 1;
      } else if (Math.abs(logVelocity) > 0.45) {
        let best = 0, bestDist = Infinity;
        for (let i = 0; i < stops.length; i += 1) {
          const dist = Math.abs(Math.log(projectedW / stops[i].tileW));
          if (dist < bestDist) { bestDist = dist; best = i; }
        }
        targetIdx = best;
      } else {
        targetIdx = lo === startIdx && t > 0.22 ? hi : hi === startIdx && t < 0.78 ? lo : t >= 0.5 ? hi : lo;
      }
    }
    targetIdx = Math.max(0, Math.min(s.stops.length - 1, targetIdx));
    s.targetIdx = targetIdx;
    const targetW = s.stops[targetIdx].tileW;
    if (reducedMotion() || Math.abs(s.virtualW - targetW) < 0.5) return finishZoomSession(s, targetIdx);
    let posW = s.virtualW;
    let velW = clamp(logVelocity * posW, -posW * 10, posW * 10);
    let prev = performance.now();
    cancelAnimationFrame(s.settleFrame);
    const tick = (now) => {
      if (zoomSession !== s) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const res = stepSpring(posW, velW, targetW, dt, {
        damping: 1.0,
        response: 0.28,
        epsPos: 0.35,
        epsVel: 3,
      });
      posW = res.pos;
      velW = res.vel;
      renderDualLayerFrame(s, posW);
      if (!res.settled) s.settleFrame = requestAnimationFrame(tick);
      else finishZoomSession(s, targetIdx);
    };
    s.settleFrame = requestAnimationFrame(tick);
  }

  attachGridZoom(root, surface, {
    isDisabled: () => menuOpen || Boolean(viewer?.isOpen()),
    isZooming: () => Boolean(zoomSession),
    onZoomStart: (fx, fy) => startZoomSession(fx, fy),
    onZoomScale: (factor, fx, fy) => { const s = zoomSession || startZoomSession(fx, fy); if (s) renderDualLayerFrame(s, s.startW * factor); },
    onZoomEnd: (logVel = 0) => settleZoomSession(null, logVel),
  });

  const stepZoom = (dir) => {
    const wasActive = Boolean(zoomSession);
    const s = startZoomSession();
    if (!s) return;
    settleZoomSession(Math.max(0, Math.min(s.stops.length - 1, (wasActive ? s.targetIdx : s.startIdx) + dir)), 0);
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
    if (!overview && state.sort === "asc") matchedEntries.reverse();
    visiblePhotos = matchedEntries;
    visible = matchedEntries;
    lastFilterState = state;
    const denom = Math.max(entries.length, totalHint);
    currentMatchedCount = visiblePhotos.length;
    currentTotalCount = denom;
    syncFilterControls(state);
    if (countEl) {
      const anyFilter = state.year !== "all" || state.topics.size > 0 || state.places.size > 0;
      countEl.textContent = anyFilter && visiblePhotos.length < denom ? `${visiblePhotos.length} / ${denom}` : String(denom);
    }
    activeScrollContext = visiblePhotos[0] ? formatViewportRange(visiblePhotos[0].date, visiblePhotos[0].date, visiblePhotos[0].city) : "";
    updateNavbarContext(state);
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
          if (existing) {
            existing.id ||= item.id || "";
            existing.dateTaken ||= item.dt || "";
            existing.width ||= item.w || 0;
            existing.height ||= item.h || 0;
            existing.size ||= item.sz || 0;
            existing.format ||= item.fmt || "";
            existing.exif ||= item.ex || null;
            existing.tone ||= item.tn || null;
            existing.placeLabel = item.pl || existing.placeLabel;
            return existing;
          }
          const topicTitle = topicTitleById.get(item.tp) || "";
          const city = item.p && item.p !== "unmapped" ? (placeTitleById.get(item.p) || (item.pl !== topicTitle ? item.pl : "")) : "";
          const dimensions = item.w && item.h ? `${item.w} × ${item.h}` : "";
          return { kind: "photo", id: item.id || "", element: null, image: null, title: item.t || "", originalSrc: item.o, src: item.s, placeholder: item.ph || "", thumbSrc: "", date: item.d || "", dateTaken: item.dt || "", year: item.y || "", city, topicId: item.tp || "", topicTitle, width: item.w || 0, height: item.h || 0, size: item.sz || 0, format: item.fmt || "", dimensions, placeLabel: item.pl || "", location: item.l || "", latitude: item.lat, longitude: item.lng, exif: item.ex || null, tone: item.tn || null, ratio: item.r || 1, filterGroups: [[item.y, item.tp, item.p]], loaded: false, mounted: false, x: 0, y: 0, w: 0, h: 0, block, hidden: false };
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
      const showAlbumLink = !root.dataset.galleryTopic;
      viewer.open(
        visiblePhotos.map((en) => ({
          id: en.id,
          title: en.title,
          src: en.originalSrc,
          original: en.originalSrc,
          placeholder: en.placeholder,
          thumbSrc: en.thumbSrc || (en.loaded && en.image ? en.image.currentSrc : ""),
          gridThumb: en.src,
          ratio: en.ratio,
          width: en.width,
          height: en.height,
          size: en.size,
          format: en.format,
          date: en.date,
          dateTaken: en.dateTaken,
          city: en.city,
          location: en.location,
          dimensions: en.dimensions,
          albumTitle: showAlbumLink ? en.topicTitle : "",
          albumUrl: showAlbumLink && en.topicId ? `${albumBase}${en.topicId}/` : "",
          latitude: en.latitude,
          longitude: en.longitude,
          exif: en.exif || null,
          tone: en.tone || null,
          sourceEntry: en,
        })),
        index,
        link,
      );
    });
  }
}

(window.__gnixPrerender?.runWhenActivated || ((cb) => cb()))(initGallery);
