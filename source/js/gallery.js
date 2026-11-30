import { createImageQueue } from "./gallery-image-queue.js";
import { parseGalleryFilters, matchesGalleryFilters, galleryFilterUrl, sameGalleryFilters } from "./gallery-filters.js";

function initGallery() {
  const root = document.querySelector("[data-gallery]");
  if (!root) return;
  const filters = [...document.querySelectorAll("[data-gallery-year]")];
  const navigation = document.getElementById("gallery-navigation");
  const navigationTrigger = document.querySelector("[data-gallery-context]");
  const contextLabel = document.querySelector("[data-gallery-context-label]");
  const filterValue = document.querySelector("[data-gallery-filter-value]");
  const viewControls = [...(navigation?.querySelectorAll("[data-gallery-view]") || [])];
  const topicControls = [...(navigation?.querySelectorAll("[data-gallery-topic-filter]") || [])];
  const placeControls = [...(navigation?.querySelectorAll("[data-gallery-place-filter]") || [])];
  const groups = [...(navigation?.querySelectorAll("[data-gallery-filter-group]") || [])];
  const filterTabs = [...(navigation?.querySelectorAll("[data-gallery-filter-tab]") || [])];
  let activeFilter = "topics";
  function setFilterTab(key) {
    activeFilter = key;
    navigation.dataset.activeFilter = key;
    for (const button of filterTabs) {
      button.setAttribute("aria-selected", String(button.dataset.galleryFilterTab === key));
      button.tabIndex = button.dataset.galleryFilterTab === key ? 0 : -1;
    }
    const mobile = matchMedia("(max-width: 768px)").matches;
    for (const panel of groups) {
      const name = panel.dataset.galleryFilterGroup;
      panel.setAttribute("role", mobile ? "tabpanel" : "region");
      panel.setAttribute("aria-labelledby", `gallery-filter-${mobile ? "tab" : "title"}-${name}`);
      panel.inert = mobile && name !== key;
    }
  }
  const topicSearch = navigation?.querySelector("[data-gallery-topic-search]");
  const apply = navigation?.querySelector("[data-gallery-apply]");
  const views = new Map(viewControls.map((button) => [button.dataset.galleryView, new URL(button.dataset.galleryUrl, location.href).href]));
  const defaultView = root.dataset.galleryMode === "locations" ? "locations" : root.dataset.galleryMode === "topics" ? "topics" : "time";
  const readFilters = () => parseGalleryFilters(location.search, { view: defaultView, topic: root.dataset.galleryTopic, place: root.dataset.galleryPlace }, filters.map((button) => button.dataset.galleryYear));
  let pending = readFilters();
  function updatePicker() {
    for (const button of viewControls) button.setAttribute("aria-pressed", String(button.dataset.galleryView === pending.view));
    for (const button of filters) { button.disabled = false; button.setAttribute("aria-pressed", String(button.dataset.galleryYear === pending.year)); }
    for (const [controls, selected, key, attribute] of [[topicControls, pending.topics, "topics", "galleryTopicFilter"], [placeControls, pending.places, "places", "galleryPlaceFilter"]]) {
      for (const button of controls) button.setAttribute("aria-pressed", String(button.dataset[attribute] === "all" ? !selected.size : selected.has(button.dataset[attribute])));
      const label = selected.size ? [...selected].map((id) => controls.find((button) => button.dataset[attribute] === id)?.textContent || id).join(", ") : "All";
      for (const field of navigation.querySelectorAll(`[data-gallery-selection="${key}"]`)) {
        field.textContent = label;
        field.hidden = !selected.size;
      }
    }
    if (apply) apply.href = galleryFilterUrl(views.get(pending.view), pending);
  }
  navigation?.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    pending = readFilters();
    if (topicSearch) { topicSearch.value = ""; for (const button of topicControls) button.hidden = false; }
    setFilterTab(activeFilter);
    updatePicker();
    navigation.classList.toggle("navigation-picker--instant", navigationTrigger.matches(":focus-visible"));
  });
  navigation?.addEventListener("click", (event) => {
    if (event.target.closest("[data-gallery-apply]") && !event.metaKey && !event.ctrlKey && !event.shiftKey && sameGalleryFilters(pending, readFilters())) {
      event.preventDefault();
      navigation.hidePopover();
      navigationTrigger.focus({ preventScroll: true });
      return;
    }
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-gallery-filter-tab")) {
      setFilterTab(button.dataset.galleryFilterTab);
      return;
    }
    if (button.hasAttribute("data-gallery-view")) pending.view = button.dataset.galleryView;
    else if (button.hasAttribute("data-gallery-year")) pending.year = button.dataset.galleryYear;
    else if (button.hasAttribute("data-gallery-topic-filter") || button.hasAttribute("data-gallery-place-filter")) {
      const key = button.hasAttribute("data-gallery-topic-filter") ? "topics" : "places";
      const value = button.dataset.galleryTopicFilter || button.dataset.galleryPlaceFilter;
      pending[key] = new Set(value === "all" ? [] : [value]);
    } else if (button.hasAttribute("data-gallery-reset")) {
      pending = { ...pending, year: "all", topics: new Set(), places: new Set() };
      if (topicSearch) { topicSearch.value = ""; topicSearch.dispatchEvent(new Event("input")); }
      for (const group of groups) group.querySelector("nav").scrollTop = 0;
    } else return;
    updatePicker();
  });
  topicSearch?.addEventListener("input", () => {
    const query = topicSearch.value.trim().toLocaleLowerCase();
    for (const button of topicControls) button.hidden = button.dataset.galleryTopicFilter !== "all" && !button.textContent.toLocaleLowerCase().includes(query);
  });
  setFilterTab(activeFilter);
  window.addEventListener("resize", () => setFilterTab(activeFilter), { passive: true });
  navigation?.addEventListener("toggle", (event) => {
    const open = event.newState === "open";
    navigationTrigger.setAttribute("aria-expanded", String(open));
    if (open && navigationTrigger.matches(":focus-visible")) navigation.querySelector('[data-gallery-view][aria-pressed="true"]')?.focus({ preventScroll: true });
  });
  navigation?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (event.target === topicSearch && topicSearch.value) {
        topicSearch.value = "";
        topicSearch.dispatchEvent(new Event("input"));
        return;
      }
      navigation.hidePopover();
      navigationTrigger.focus({ preventScroll: true });
      return;
    }
    if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
    const tab = event.target.closest("[data-gallery-filter-tab]");
    if (tab) {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = event.key === "Home" ? 0 : event.key === "End" ? filterTabs.length - 1 : (filterTabs.indexOf(tab) + (event.key === "ArrowRight" ? 1 : -1) + filterTabs.length) % filterTabs.length;
      setFilterTab(filterTabs[index].dataset.galleryFilterTab);
      filterTabs[index].focus({ preventScroll: true });
      return;
    }
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const horizontal = ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key);
    const group = horizontal ? event.target.closest("nav") || navigation : navigation;
    const controls = [...group.querySelectorAll("a, button:not(:disabled)")].filter((control) => !control.hidden && control.getClientRects().length);
    const current = controls.indexOf(document.activeElement);
    const index = event.key === "Home" ? 0 : event.key === "End" ? controls.length - 1 : (current + (["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1) + controls.length) % controls.length;
    event.preventDefault();
    controls[index]?.focus({ preventScroll: true });
  });
  const empty = root.querySelector("[data-gallery-empty]");
  const overview = root.dataset.galleryMode === "topics" || root.dataset.galleryMode === "locations";
  const grid = root.querySelector(overview ? "[data-gallery-topics]" : "[data-gallery-grid]");
  const entries = [...grid.querySelectorAll(overview ? "[data-gallery-topic]" : "[data-gallery-photo]")].map((element) => ({
    element,
    image: element.querySelector("img"),
    ratio: Number(element.dataset.ratio),
    filterGroups: overview ? JSON.parse(element.dataset.filterGroups || "[]") : [[element.dataset.year, element.dataset.topic, element.dataset.place]],
  }));
  const entryByImage = new Map(entries.map((entry) => [entry.image, entry]));
  const viewer = root.querySelector("[data-gallery-viewer]");
  const siteMenu = document.getElementById("navbar-menu");
  let menuOpen = siteMenu?.matches(":popover-open") || navigation?.matches(":popover-open") || false;
  let visible = entries;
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
  for (const menu of [siteMenu, navigation]) menu?.addEventListener("beforetoggle", (event) => {
    const other = menu === siteMenu ? navigation : siteMenu;
    menuOpen = event.newState === "open" || other?.matches(":popover-open") || false;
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

  const cardLinks = [...grid.querySelectorAll("a.gallery-topic[href]")].map((link) => ({ link, url: new URL(link.href) }));
  function applyFilters() {
    const state = readFilters();
    visible = entries.filter((entry) => matchesGalleryFilters(entry.filterGroups, state));
    if (overview) {
      const shown = new Set(visible);
      for (const entry of entries) entry.element.hidden = !shown.has(entry);
    }
    pending = state;
    updatePicker();
    const count = (state.year === "all" ? 0 : 1) + (state.topics.size ? 1 : 0) + (state.places.size ? 1 : 0);
    if (filterValue) { filterValue.hidden = !count; filterValue.textContent = `${count} ${count === 1 ? "filter" : "filters"}`; }
    if (contextLabel && navigationTrigger) navigationTrigger.setAttribute("aria-label", `${contextLabel.dataset.default}${count ? `, ${count} active filters` : ""}`);
    for (const { link, url } of cardLinks) {
      const selection = { ...state, topics: new Set(state.topics), places: new Set(state.places) };
      // The detail route itself identifies the clicked topic/place.
      if (root.dataset.galleryMode === "topics") selection.topics.clear();
      else selection.places.clear();
      link.href = galleryFilterUrl(url.href, selection);
    }
    empty.hidden = visible.length > 0;
    layout();
  }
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
