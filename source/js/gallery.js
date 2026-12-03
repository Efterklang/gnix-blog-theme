import { galleryFilterUrl, matchesGalleryFilters, parseGalleryFilters, sameGalleryFilters } from "./gallery-filters.js";
import { createImageQueue } from "./gallery-image-queue.js";
import { createGalleryViewer } from "./gallery-viewer.js";
import { attachGridZoom } from "./gallery-zoom.js";

const ZOOM_STORAGE_KEY = "gnix:gallery-zoom";

function columnBounds(width) {
  if (width < 600) return { min: 1, base: 2, max: 4 };
  if (width < 1020) return { min: 1, base: 2, max: 5 };
  return { min: 1, base: 3, max: 6 };
}

function readZoomOffset() {
  try {
    const raw = Number.parseInt(sessionStorage.getItem(ZOOM_STORAGE_KEY) || "0", 10);
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

function saveZoomOffset(value) {
  try {
    sessionStorage.setItem(ZOOM_STORAGE_KEY, String(value));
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

  const navigation = document.getElementById("gallery-navigation");
  const navigationTrigger = document.querySelector("[data-gallery-context]");
  const contextLabel = document.querySelector("[data-gallery-context-label]");
  const filterValue = document.querySelector("[data-gallery-filter-value]");

  const yearControls = [...document.querySelectorAll("[data-gallery-year]")];
  const topicControls = [...document.querySelectorAll("[data-gallery-topic-filter]")];
  const placeControls = [...document.querySelectorAll("[data-gallery-place-filter]")];
  const viewControls = [...(navigation?.querySelectorAll("[data-gallery-view]") || [])];
  const viewLinks = [...root.querySelectorAll("[data-gallery-view-link]")];
  const topicSearches = [...document.querySelectorAll("[data-gallery-topic-search]")];
  const filterPopovers = [...root.querySelectorAll("[data-filter-popover]")];
  const clearBtn = root.querySelector("[data-gallery-clear]");
  const countEl = root.querySelector("[data-gallery-count]");
  const backLink = root.querySelector("[data-gallery-back]");

  const views = new Map([
    ["time", new URL(root.dataset.galleryUrlTime || "/gallery/all/", location.href).href],
    ["topics", new URL(root.dataset.galleryUrlTopics || "/gallery/", location.href).href],
    ["map", new URL(root.dataset.galleryUrlMap || "/gallery/map/", location.href).href],
  ]);
  for (const button of viewControls) {
    if (button.dataset.galleryView && button.dataset.galleryUrl) {
      views.set(button.dataset.galleryView, new URL(button.dataset.galleryUrl, location.href).href);
    }
  }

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
    const labelSpan = match.querySelector("span:first-child");
    return (labelSpan || match).textContent.trim();
  }

  function syncFilterControls(state) {
    for (const button of viewControls) {
      button.setAttribute("aria-pressed", String(button.dataset.galleryView === state.view));
    }
    for (const button of yearControls) {
      button.disabled = false;
      button.setAttribute("aria-pressed", String(button.dataset.galleryYear === state.year));
    }
    for (const [controls, selected, key, attribute] of [
      [topicControls, state.topics, "topics", "galleryTopicFilter"],
      [placeControls, state.places, "places", "galleryPlaceFilter"],
    ]) {
      for (const button of controls) {
        button.setAttribute("aria-pressed", String(button.dataset[attribute] === "all" ? !selected.size : selected.has(button.dataset[attribute])));
      }
      const label = selected.size ? [...selected].map((id) => labelForValue(controls, attribute, id)).join(", ") : "All";
      if (navigation) {
        for (const field of navigation.querySelectorAll(`[data-gallery-selection="${key}"]`)) {
          field.textContent = label;
          field.hidden = !selected.size;
        }
      }
    }

    // Inline filter bar trigger labels and active states.
    const filterSummary = [
      ["year", state.year !== "all", state.year !== "all" ? state.year : null],
      ["places", state.places.size > 0, state.places.size ? [...state.places].map((id) => labelForValue(placeControls, "galleryPlaceFilter", id)).join(", ") : null],
      ["topics", state.topics.size > 0, state.topics.size ? [...state.topics].map((id) => labelForValue(topicControls, "galleryTopicFilter", id)).join(", ") : null],
    ];
    for (const [key, active, valueLabel] of filterSummary) {
      const trigger = root.querySelector(`[data-filter-trigger="${key}"]`);
      const labelEl = root.querySelector(`[data-filter-label="${key}"]`);
      if (trigger) trigger.dataset.active = active ? "true" : "false";
      if (labelEl && trigger) labelEl.textContent = valueLabel || trigger.dataset.defaultLabel;
    }

    const activeCount = (state.year === "all" ? 0 : 1) + (state.topics.size ? 1 : 0) + (state.places.size ? 1 : 0);
    if (clearBtn) clearBtn.hidden = activeCount === 0;
    if (filterValue) {
      filterValue.hidden = !activeCount;
      filterValue.textContent = `${activeCount} ${activeCount === 1 ? "filter" : "filters"}`;
    }
    if (contextLabel && navigationTrigger) {
      navigationTrigger.setAttribute("aria-label", `${contextLabel.dataset.default}${activeCount ? `, ${activeCount} active filters` : ""}`);
    }

    // Keep view switcher links and album back link carrying current filters.
    for (const link of viewLinks) {
      const key = link.dataset.galleryViewLink;
      const base = views.get(key);
      if (base) link.href = galleryFilterUrl(base, state);
    }
    if (backLink) {
      const backState = { ...state, topics: new Set(), places: new Set(state.places) };
      backLink.href = galleryFilterUrl(views.get("topics"), backState);
    }
  }

  function navigateWithState(state, previous, closePopover, focusTarget) {
    const currentPath = location.pathname.replace(/\/?$/, "/");
    let targetBase = views.get(state.view) || views.get(defaultView);
    // Stay on the current album/location detail route when its primary identity hasn't changed.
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
        closePopover?.();
        location.assign(url);
        return;
      }
    }
    closePopover?.();
    focusTarget?.focus({ preventScroll: true });
  }

  function handleFilterButtonClick(button, closePopover, focusTarget) {
    const previous = readFilters();
    const state = { ...previous, topics: new Set(previous.topics), places: new Set(previous.places) };
    if (button.hasAttribute("data-gallery-view")) state.view = button.dataset.galleryView;
    else if (button.hasAttribute("data-gallery-year")) state.year = button.dataset.galleryYear;
    else if (button.hasAttribute("data-gallery-topic-filter") || button.hasAttribute("data-gallery-place-filter")) {
      const key = button.hasAttribute("data-gallery-topic-filter") ? "topics" : "places";
      const value = button.dataset.galleryTopicFilter || button.dataset.galleryPlaceFilter;
      state[key] = new Set(value === "all" ? [] : [value]);
    } else return;
    navigateWithState(state, previous, closePopover, focusTarget);
  }

  // Navbar full-page picker.
  navigation?.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    const navSearch = navigation.querySelector("[data-gallery-topic-search]");
    if (navSearch) {
      navSearch.value = "";
      for (const button of navigation.querySelectorAll("[data-gallery-topic-filter]")) button.hidden = false;
    }
    syncFilterControls(readFilters());
    navigation.classList.toggle("navigation-picker--instant", navigationTrigger?.matches(":focus-visible"));
  });

  navigation?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    handleFilterButtonClick(button, () => navigation.hidePopover(), navigationTrigger);
  });

  navigation?.addEventListener("toggle", (event) => {
    const open = event.newState === "open";
    navigationTrigger?.setAttribute("aria-expanded", String(open));
    if (open && navigationTrigger?.matches(":focus-visible")) {
      navigation.querySelector('[data-gallery-view][aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  });

  navigation?.addEventListener("keydown", (event) => {
    const navSearch = navigation.querySelector("[data-gallery-topic-search]");
    if (event.key === "Escape") {
      event.preventDefault();
      if (event.target === navSearch && navSearch.value) {
        navSearch.value = "";
        navSearch.dispatchEvent(new Event("input"));
        return;
      }
      navigation.hidePopover();
      navigationTrigger?.focus({ preventScroll: true });
      return;
    }
    if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const horizontal = ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key);
    const group = horizontal ? event.target.closest("nav") || navigation : navigation;
    const controls = [...group.querySelectorAll("a, button:not(:disabled)")].filter((control) => !control.hidden && control.getClientRects().length);
    const current = controls.indexOf(document.activeElement);
    const index =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? controls.length - 1
          : (current + (["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1) + controls.length) % controls.length;
    event.preventDefault();
    controls[index]?.focus({ preventScroll: true });
  });

  // Inline filter popovers positioned neatly under each trigger on desktop, bottom sheet on mobile.
  function positionFilterPopover(popover, trigger) {
    for (const prop of ["top", "left", "max-height"]) popover.style.removeProperty(prop);
    if (window.matchMedia("(max-width: 600px)").matches || !trigger) return;
    const rect = trigger.getBoundingClientRect();
    const margin = 12;
    const gap = 6;
    const width = popover.offsetWidth || 240;
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    const availableBelow = Math.max(160, window.innerHeight - rect.bottom - gap - margin);
    popover.style.left = `${left}px`;
    popover.style.top = `${rect.bottom + gap}px`;
    popover.style.maxHeight = `${Math.min(420, availableBelow)}px`;
  }

  for (const popover of filterPopovers) {
    const key = popover.dataset.filterPopover;
    const trigger = root.querySelector(`[data-filter-trigger="${key}"]`);
    popover.addEventListener("beforetoggle", (event) => {
      if (event.newState !== "open") return;
      const search = popover.querySelector("[data-gallery-topic-search]");
      if (search) {
        search.value = "";
        for (const button of popover.querySelectorAll("[data-gallery-topic-filter]")) button.hidden = false;
      }
      syncFilterControls(readFilters());
      requestAnimationFrame(() => positionFilterPopover(popover, trigger));
    });
    popover.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      trigger?.setAttribute("aria-expanded", String(open));
      if (open) {
        positionFilterPopover(popover, trigger);
        const search = popover.querySelector("[data-gallery-topic-search]");
        if (search && window.matchMedia("(pointer: fine)").matches) search.focus({ preventScroll: true });
      }
    });
    popover.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      handleFilterButtonClick(button, () => popover.hidePopover(), trigger);
    });
  }

  clearBtn?.addEventListener("click", () => {
    const previous = readFilters();
    const cleared = { view: previous.view, year: "all", topics: new Set(), places: new Set() };
    navigateWithState(cleared, previous, null, null);
  });

  // Search filtering inside both the navbar picker and the inline album popover.
  for (const search of topicSearches) {
    const scope = search.closest("[data-filter-popover], #gallery-navigation") || document;
    const buttons = [...scope.querySelectorAll("[data-gallery-topic-filter]")];
    search.addEventListener("input", () => {
      const query = search.value.trim().toLocaleLowerCase();
      for (const button of buttons) {
        button.hidden = button.dataset.galleryTopicFilter !== "all" && !button.textContent.toLocaleLowerCase().includes(query);
      }
    });
  }

  // Grid / Masonry / Zoom / Image Queue (only present on non-map views).
  const surface = root.querySelector("[data-gallery-surface]");
  const grids = [...root.querySelectorAll("[data-gallery-masonry]")];
  const empty = root.querySelector("[data-gallery-empty]");
  const zoomInBtn = root.querySelector("[data-gallery-zoom-in]");
  const zoomOutBtn = root.querySelector("[data-gallery-zoom-out]");
  const siteMenu = document.getElementById("navbar-menu");
  const viewerEl = root.querySelector("[data-gallery-viewer]");

  if (isMap || !grids.length) {
    applyFilters = () => {
      const state = readFilters();
      syncFilterControls(state);
      window.dispatchEvent(new CustomEvent("gnix:gallery-filters-change", { detail: { state } }));
    };
    window.addEventListener("popstate", applyFilters);
    applyFilters();
    return;
  }

  const gridBlocks = grids.map((grid) => ({
    grid,
    group: grid.closest("[data-gallery-year-group]"),
    countEl: grid.closest("[data-gallery-year-group]")?.querySelector("[data-year-count]") || null,
    entries: [...grid.querySelectorAll(overview ? "[data-gallery-topic]" : "[data-gallery-photo]")].map((element) => ({
      element,
      image: element.querySelector("img"),
      ratio: Number(element.dataset.ratio) || 1,
      filterGroups: overview ? JSON.parse(element.dataset.filterGroups || "[]") : [[element.dataset.year, element.dataset.topic, element.dataset.place]],
    })),
  }));

  const entries = gridBlocks.flatMap((block) => block.entries);
  const entryByImage = new Map(entries.map((entry) => [entry.image, entry]));
  const cardLinks = [...root.querySelectorAll("a.gallery-topic[href]")].map((link) => ({ link, url: new URL(link.href) }));

  let visible = entries;
  let lastWidth = 0;
  let resizeFrame = 0;
  let zoomOffset = readZoomOffset();

  const popoverElements = [siteMenu, navigation, ...filterPopovers].filter(Boolean);
  let menuOpen = popoverElements.some((el) => el.matches(":popover-open"));

  const viewer = createGalleryViewer(viewerEl, {
    onShow: (item) => {
      if (item.sourceEntry?.image.dataset.gallerySrc) imageQueue.loadNow(item.sourceEntry);
    },
    onClose: () => imageQueue.resume(),
  });

  async function finishImage(entry) {
    if (entry.image.naturalWidth <= 1) return;
    try {
      await entry.image.decode();
    } catch {
      return;
    }
    entry.image.parentElement.style.backgroundImage = "none";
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
    const bounds = columnBounds(width);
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
    const measureGrid = grids.find((g) => g.clientWidth > 0) || grids[0];
    const width = measureGrid?.clientWidth || surface?.clientWidth || 0;
    if (!width) return;
    lastWidth = width;
    const { cols: columns } = resolveColumns(width);
    updateDensityButtons(width);

    const shown = new Set(visible);
    const focused = surface?.contains(document.activeElement) ? document.activeElement : null;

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
      const gap = Number.parseFloat(getComputedStyle(block.grid).columnGap) || 12;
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

  function stepZoom(direction) {
    const width = lastWidth || surface?.clientWidth || 0;
    if (!width) return false;
    const bounds = columnBounds(width);
    const currentCols = Math.max(bounds.min, Math.min(bounds.max, bounds.base - zoomOffset));
    const nextCols = Math.max(bounds.min, Math.min(bounds.max, currentCols - direction));
    if (nextCols === currentCols) return false;
    zoomOffset = bounds.base - nextCols;
    saveZoomOffset(zoomOffset);
    layout();
    return true;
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

  attachGridZoom(surface, {
    isDisabled: () => menuOpen || Boolean(viewer?.isOpen()),
    step: stepZoom,
    getAnchor: findAnchorElement,
  });

  function stepZoomAnchored(direction) {
    const cx = window.innerWidth / 2;
    const cy = Math.min(window.innerHeight * 0.45, Math.max(120, window.innerHeight / 2));
    const anchor = findAnchorElement(cx, cy);
    const before = anchor?.getBoundingClientRect();
    const fracY = before?.height ? Math.min(1, Math.max(0, (cy - before.top) / before.height)) : 0.5;
    if (stepZoom(direction) && anchor) {
      const after = anchor.getBoundingClientRect();
      const deltaY = after.top + fracY * after.height - cy;
      if (Math.abs(deltaY) > 1) window.scrollBy(0, deltaY);
    }
  }

  zoomInBtn?.addEventListener("click", () => stepZoomAnchored(1));
  zoomOutBtn?.addEventListener("click", () => stepZoomAnchored(-1));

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

  if (viewer && surface) {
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
