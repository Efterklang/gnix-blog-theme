import { galleryFilterUrl, matchesGalleryFilters, parseGalleryFilters, sameGalleryFilters } from "./gallery-filters.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { attachGridZoom } from "./gallery-zoom.js";

const ZOOM_STORAGE_KEY = "gnix:gallery-zoom";
const ALBUM_ZOOM_STORAGE_KEY = "gnix:gallery-album-zoom";
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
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

function initGallery() {
  const root = document.querySelector("[data-gallery]");
  if (!root) return;

  const mode = root.dataset.galleryMode || "topics";
  const isMap = mode === "map";
  const overview = mode === "topics" || mode === "locations";
  const removeFilterLabel = root.dataset.removeFilterLabel || "Remove filter";

  const viewPopover = document.querySelector("[data-gallery-view-popover]");
  const viewTrigger = document.querySelector("[data-gallery-view-trigger]");
  const viewLinks = [...document.querySelectorAll("[data-gallery-view-link]")];
  const sheet = document.querySelector("[data-filter-sheet]");
  const sheetTrigger = document.querySelector("[data-filter-sheet-trigger]");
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

  viewPopover?.addEventListener("toggle", (event) => {
    viewTrigger?.setAttribute("aria-expanded", String(event.newState === "open"));
  });

  const views = new Map([
    ["time", new URL(root.dataset.galleryUrlTime || "/gallery/all/", location.href).href],
    ["topics", new URL(root.dataset.galleryUrlTopics || "/gallery/", location.href).href],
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
    const labelSpan = match.querySelector(".gallery-sheet__option-name") || match.querySelector("span:first-child");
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
    const hasChips = visibleChips.length > 0;
    if (sheetTrigger) sheetTrigger.dataset.active = hasChips ? "true" : "false";
    if (filterBadge) filterBadge.hidden = !hasChips;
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
    for (const button of topicControls) {
      button.hidden = button.dataset.galleryTopicFilter !== "all" && !button.textContent.toLocaleLowerCase().includes(query);
    }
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

  const viewer = createGalleryViewer(viewerEl, {
    onShow: (item) => {
      if (item.sourceEntry?.image.dataset.gallerySrc) imageQueue.loadNow(item.sourceEntry);
    },
    onClose: () => imageQueue.resume(),
  });

  const zoomKey = overview ? ALBUM_ZOOM_STORAGE_KEY : ZOOM_STORAGE_KEY;
  let zoomOffset = readZoomOffset(zoomKey);
  let lastWidth = 0;
  let resizeFrame = 0;
  const activeFlipAnimations = new WeakMap();

  const gridBlocks = overview
    ? [
        {
          grid: albumGrid,
          group: null,
          countEl: null,
          entries: [...albumGrid.querySelectorAll("[data-gallery-topic]")].map((element) => ({
            element,
            image: element.querySelector("img"),
            ratio: 4 / 3,
            filterGroups: JSON.parse(element.dataset.filterGroups || "[]"),
          })),
        },
      ]
    : masonryGrids.map((grid) => ({
        grid,
        group: grid.closest("[data-gallery-year-group]"),
        countEl: grid.closest("[data-gallery-year-group]")?.querySelector("[data-year-count]") || null,
        entries: [...grid.querySelectorAll("[data-gallery-photo]")].map((element) => ({
          element,
          image: element.querySelector("img"),
          ratio: Number(element.dataset.ratio) || 1,
          filterGroups: [[element.dataset.year, element.dataset.topic, element.dataset.place]],
        })),
      }));

  const entries = gridBlocks.flatMap((block) => block.entries);
  const entryByImage = new Map(entries.map((entry) => [entry.image, entry]));
  const cardLinks = overview ? [...albumGrid.querySelectorAll("a.gallery-album[href]")].map((link) => ({ link, url: new URL(link.href) })) : [];
  let visible = entries;

  async function finishImage(entry) {
    if (entry.image.naturalWidth <= 1) return;
    try {
      await entry.image.decode();
    } catch {
      return;
    }
    entry.image.classList.add("is-loaded");
    entry.image.parentElement.style.backgroundImage = "none";
    if (!overview) {
      entry.image.style.removeProperty("aspect-ratio");
      const ratio = entry.image.naturalWidth / entry.image.naturalHeight;
      if (Math.abs(ratio - entry.ratio) > 0.005) {
        entry.ratio = ratio;
        if (!resizeFrame) {
          resizeFrame = requestAnimationFrame(() => {
            resizeFrame = 0;
            layout();
          });
        }
      }
    }
  }

  const imageQueue = createImageQueue({
    isPaused: () => menuOpen || Boolean(viewer?.isOpen()),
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
        const onLoad = () => {
          if (image.naturalWidth > 1) settle(true);
        };
        const onError = () => settle(false);
        image.addEventListener("load", onLoad);
        image.addEventListener("error", onError);
        image.loading = "eager";
        image.src = image.dataset.gallerySrc;
        delete image.dataset.gallerySrc;
        imageObserver?.unobserve(image);
      });
      if (loaded) await finishImage(entry);
    },
  });

  for (const popover of popoverElements) {
    popover.addEventListener("beforetoggle", (event) => {
      menuOpen = event.newState === "open" || popoverElements.some((other) => other !== popover && other.matches(":popover-open"));
      if (!menuOpen) imageQueue.resume();
    });
  }

  const imageObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (changes) => {
            for (const change of changes) {
              const entry = entryByImage.get(change.target);
              if (change.isIntersecting) imageQueue.enqueue(entry);
              else imageQueue.remove(entry);
            }
          },
          { rootMargin: "0px" },
        )
      : null;

  function observeImages() {
    imageQueue.clear();
    imageObserver?.disconnect();
    for (const entry of visible) {
      if (entry.image.dataset.gallerySrc) {
        if (imageObserver) imageObserver.observe(entry.image);
        else imageQueue.enqueue(entry);
      }
    }
  }
  if (!imageObserver) window.addEventListener("scroll", observeImages, { passive: true });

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

  function layout() {
    const width = surface?.clientWidth || 0;
    if (!width) return;
    lastWidth = width;
    const { cols: columns } = resolveColumns(width);
    updateDensityButtons(width);

    const shown = new Set(visible);
    const focused = surface?.contains(document.activeElement) ? document.activeElement : null;

    if (overview) {
      albumGrid.style.setProperty("--gallery-album-cols", String(columns));
      for (const entry of entries) entry.element.hidden = !shown.has(entry);
      focused?.focus({ preventScroll: true });
      observeImages();
      return;
    }

    const gap = columns >= 5 ? 4 : Number.parseFloat(getComputedStyle(masonryGrids[0]).columnGap) || 6;
    for (const block of gridBlocks) {
      const blockVisible = block.entries.filter((entry) => shown.has(entry));
      if (block.group) block.group.hidden = blockVisible.length === 0;
      if (block.countEl) block.countEl.textContent = String(blockVisible.length);
      for (const entry of block.entries) entry.element.hidden = !shown.has(entry);
      if (!blockVisible.length) {
        block.grid.style.height = "0px";
        continue;
      }
      const gridWidth = block.grid.clientWidth || width;
      const columnWidth = (gridWidth - gap * (columns - 1)) / columns;
      const heights = Array(columns).fill(0);
      for (const entry of blockVisible) {
        const column = heights.indexOf(Math.min(...heights));
        entry.element.style.width = `${columnWidth}px`;
        entry.element.style.left = `${column * (columnWidth + gap)}px`;
        entry.element.style.top = `${heights[column]}px`;
        heights[column] += columnWidth / entry.ratio + gap;
      }
      block.grid.style.height = `${Math.max(0, ...heights) - gap}px`;
      block.grid.dataset.masonry = "";
    }

    focused?.focus({ preventScroll: true });
    observeImages();
  }

  function snapshotVisibleRects() {
    const rects = new Map();
    const margin = 320;
    for (const entry of visible) {
      const el = entry.element;
      const running = activeFlipAnimations.get(el);
      if (running) {
        // Capture current mid-flight visual bounds before cancelling for seamless interruption.
        const current = el.getBoundingClientRect();
        running.cancel();
        activeFlipAnimations.delete(el);
        if (current.width > 0 && current.height > 0 && current.bottom > -margin && current.top < innerHeight + margin) {
          rects.set(el, current);
        }
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.bottom > -margin && rect.top < innerHeight + margin) {
        rects.set(el, rect);
      }
    }
    return rects;
  }

  function playFlip(oldRects) {
    if (reducedMotion()) return;
    const margin = 220;
    for (const entry of visible) {
      const el = entry.element;
      const next = el.getBoundingClientRect();
      if (next.width === 0 || next.height === 0 || next.bottom < -margin || next.top > innerHeight + margin) continue;
      const prev = oldRects.get(el);
      let anim = null;
      if (prev) {
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        const sx = prev.width / next.width;
        const sy = prev.height / next.height;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005) continue;
        el.style.transformOrigin = "0 0";
        anim = el.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
            { transform: "translate3d(0, 0, 0) scale(1, 1)" },
          ],
          { duration: 300, easing: EASE_OUT },
        );
      } else {
        anim = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
      }
      activeFlipAnimations.set(el, anim);
      anim.onfinish = anim.oncancel = () => {
        if (activeFlipAnimations.get(el) === anim) {
          activeFlipAnimations.delete(el);
          el.style.removeProperty("transform-origin");
        }
      };
    }
  }

  function findAnchorElement(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const entry of visible) {
      const rect = entry.element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return entry.element;
      const cx = (rect.left + rect.right) / 2;
      const cy = (rect.top + rect.bottom) / 2;
      const d = Math.hypot(cx - x, cy - y);
      if (d < bestDist) {
        bestDist = d;
        best = entry.element;
      }
    }
    return best;
  }

  function stepZoom(direction, { anchorX, anchorY, releasePreview } = {}) {
    const width = lastWidth || surface?.clientWidth || 0;
    if (!width) return false;
    const bounds = overview ? albumColumnBounds(width) : photoColumnBounds(width);
    const currentCols = Math.max(bounds.min, Math.min(bounds.max, bounds.base - zoomOffset));
    const nextCols = Math.max(bounds.min, Math.min(bounds.max, currentCols - direction));
    if (nextCols === currentCols) return false;

    const fx = anchorX ?? window.innerWidth / 2;
    const fy = anchorY ?? Math.min(window.innerHeight * 0.45, Math.max(120, window.innerHeight / 2));
    // Capture live visual positions (including active pinch scale) before resetting surface transform.
    const oldRects = snapshotVisibleRects();
    const anchor = findAnchorElement(fx, fy);
    const before = anchor ? oldRects.get(anchor) || anchor.getBoundingClientRect() : null;
    const fracY = before?.height ? Math.min(1, Math.max(0, (fy - before.top) / before.height)) : 0.5;

    releasePreview?.();
    zoomOffset = bounds.base - nextCols;
    saveZoomOffset(zoomKey, zoomOffset);
    layout();

    if (anchor) {
      const after = anchor.getBoundingClientRect();
      const deltaY = after.top + fracY * after.height - fy;
      if (Math.abs(deltaY) > 1) window.scrollBy(0, deltaY);
    }
    playFlip(oldRects);
    return true;
  }

  attachGridZoom(surface, {
    isDisabled: () => menuOpen || Boolean(viewer?.isOpen()),
    step: stepZoom,
  });

  zoomInBtn?.addEventListener("click", () => stepZoom(1));
  zoomOutBtn?.addEventListener("click", () => stepZoom(-1));

  applyFilters = () => {
    const state = readFilters();
    visible = entries.filter((entry) => matchesGalleryFilters(entry.filterGroups, state));
    syncFilterControls(state);

    if (countEl) {
      countEl.textContent = visible.length < entries.length ? `${visible.length} / ${entries.length}` : String(entries.length);
    }

    for (const { link, url } of cardLinks) {
      const selection = { ...state, topics: new Set(state.topics), places: new Set(state.places) };
      if (mode === "topics") selection.topics.clear();
      else selection.places.clear();
      link.href = galleryFilterUrl(url.href, selection);
    }

    if (empty) empty.hidden = visible.length > 0;
    layout();
  };

  window.addEventListener("popstate", applyFilters);
  applyFilters();

  if (surface) {
    new ResizeObserver((changes) => {
      const nextWidth = changes[0].contentRect.width;
      if (Math.abs(nextWidth - lastWidth) <= 1 || resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        layout();
      });
    }).observe(surface);
  }

  if (viewer && surface && !overview) {
    surface.addEventListener("click", (event) => {
      const link = event.target.closest(".gallery-image-link");
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const photoEl = link.closest("[data-gallery-photo]");
      const index = visible.findIndex((entry) => entry.element === photoEl);
      if (index < 0) return;
      const items = visible.map((entry) => {
        const el = entry.element;
        const a = el.querySelector("a");
        const bg = entry.image.parentElement.style.backgroundImage;
        const placeholderMatch = bg.match(/^url\(["']?(.*?)["']?\)$/);
        return {
          title: el.dataset.title || "",
          src: a?.href || "",
          original: a?.dataset.original || a?.href || "",
          placeholder: placeholderMatch ? placeholderMatch[1] : "",
          thumbSrc: entry.image.currentSrc && !entry.image.currentSrc.startsWith("data:") ? entry.image.currentSrc : "",
          ratio: entry.ratio,
          date: el.dataset.date || "",
          location: el.dataset.location || "",
          latitude: el.dataset.latitude,
          longitude: el.dataset.longitude,
          sourceEntry: entry,
        };
      });
      viewer.open(items, index, link);
    });
  }
}

(window.__gnixPrerender?.runWhenActivated || ((callback) => callback()))(initGallery);
