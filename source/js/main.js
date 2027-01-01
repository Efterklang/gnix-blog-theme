function runWhenActivated(callback) {
  (window.__gnixPrerender?.runWhenActivated || ((fn) => fn()))(callback);
}

const lazyAssetPromises = new Map();
const resolveAssetHref = (path) => new URL(path, location.href).href;
const getLazyAssetKey = (kind, path) => `${kind}:${resolveAssetHref(path)}`;
const findAssetElement = (sel, path) => {
  const href = resolveAssetHref(path);
  return [...document.querySelectorAll(sel)].find((el) => el.href === href || el.src === href) || null;
};

function setFetchPriority(el, fp) {
  if (!fp) return;
  el.setAttribute("fetchpriority", fp);
  if ("fetchPriority" in el) el.fetchPriority = fp;
}

function waitForLazyAsset(el, key) {
  if (el.dataset.loadState === "loaded") return Promise.resolve(el);
  if (lazyAssetPromises.has(key)) return lazyAssetPromises.get(key);
  el.dataset.loadState = "loading";
  const promise = new Promise((resolve, reject) => {
    const ac = new AbortController();
    el.addEventListener("load", () => { ac.abort(); el.dataset.loadState = "loaded"; lazyAssetPromises.delete(key); resolve(el); }, { once: true, signal: ac.signal });
    el.addEventListener("error", () => { ac.abort(); el.dataset.loadState = "error"; el.remove(); lazyAssetPromises.delete(key); reject(new Error(`Unable to load ${el.href || el.src}`)); }, { once: true, signal: ac.signal });
  });
  lazyAssetPromises.set(key, promise);
  return promise;
}

function loadStyleOnce(path, options = {}) {
  const key = getLazyAssetKey("style", path);
  if (lazyAssetPromises.has(key)) return lazyAssetPromises.get(key);
  const existing = findAssetElement('link[rel~="stylesheet"]', path);
  if (existing) return Promise.resolve(existing);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = resolveAssetHref(path);
  setFetchPriority(link, options.fetchPriority);
  if (options.media) link.media = options.media;
  const promise = waitForLazyAsset(link, key);
  document.head.appendChild(link);
  return promise;
}

function loadScriptOnce(path, options = {}) {
  const key = getLazyAssetKey("script", path);
  if (lazyAssetPromises.has(key)) return lazyAssetPromises.get(key);
  const existing = findAssetElement("script[src]", path);
  if (existing) return existing.dataset.loadState === "loading" ? waitForLazyAsset(existing, key) : Promise.resolve(existing);
  const script = document.createElement("script");
  script.src = resolveAssetHref(path);
  script.async = options.async ?? true;
  script.defer = options.defer ?? true;
  setFetchPriority(script, options.fetchPriority);
  const promise = waitForLazyAsset(script, key);
  document.head.appendChild(script);
  return promise;
}

function prewarmLazyAssetsOnIdle(assets, options = {}) {
  const { fallbackDelay = 250, timeout = 3000, ...opts } = options;
  const run = () => {
    for (const raw of Array.isArray(assets) ? assets : [assets]) {
      const url = typeof raw === "string" ? raw : raw?.url || raw?.href || raw?.src;
      if (!url) continue;
      const clean = String(url).split(/[?#]/)[0];
      const as = (typeof raw === "object" && raw?.as) || (clean.endsWith(".css") ? "style" : /\.m?js$/.test(clean) ? "script" : "fetch");
      const rel = (typeof raw === "object" && raw?.rel) || opts.rel || "prefetch";
      if ((as === "style" && findAssetElement('link[rel~="stylesheet"]', url)) || (as === "script" && findAssetElement("script[src]", url))) continue;
      const href = resolveAssetHref(url);
      if ([...document.querySelectorAll(`link[rel~="${rel}"][href]`)].some((l) => l.href === href)) continue;
      const link = document.createElement("link");
      link.rel = rel;
      link.href = href;
      if (as && rel !== "modulepreload") link.as = as;
      if (raw?.type && raw.type !== as) link.type = raw.type;
      if (raw?.crossOrigin) link.crossOrigin = raw.crossOrigin;
      setFetchPriority(link, raw?.fetchPriority || opts.fetchPriority || "low");
      document.head.appendChild(link);
    }
  };
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = setTimeout(run, fallbackDelay);
  return () => clearTimeout(id);
}

const handleLazyAssetError = (err) => console.warn("[gnix] Unable to load lazy asset", err);

let preferencesPromise, palettePromise;
function loadPreferences() {
  preferencesPromise ||= loadScriptOnce(new URL("./preferences.js", import.meta.url).href).catch((e) => { preferencesPromise = null; throw e; });
  return preferencesPromise;
}
function loadCommandPalette() {
  const node = document.getElementById("gnix-palette-config");
  if (!node) return Promise.resolve();
  palettePromise ||= Promise.all([loadPreferences(), import("./command-palette.js")])
    .then(() => {
      if (window.gnixCommandPalette) return;
      const { config, translation } = JSON.parse(node.textContent);
      window.loadCommandPalette(config, translation);
    })
    .catch((e) => { palettePromise = null; throw e; });
  return palettePromise;
}

const openPreferences = async () => { await loadPreferences(); document.getElementById("preference-popup")?.togglePopover(); };
const openCommandPalette = async (q) => { await loadCommandPalette(); window.gnixCommandPalette?.open(q); };

function bindIntentLoader(selector, load, open) {
  for (const trigger of document.querySelectorAll(selector)) {
    trigger.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch" && !navigator.connection?.saveData) load().catch(handleLazyAssetError); }, { passive: true });
    trigger.addEventListener("focus", () => load().catch(handleLazyAssetError));
    trigger.addEventListener("click", (e) => { e.preventDefault(); open().catch(handleLazyAssetError); });
  }
}

function initOptionalUi() {
  window.gnixLoadPreferences = loadPreferences;
  window.gnixLoadCommandPalette = loadCommandPalette;
  window.gnixOpenCommandPalette = openCommandPalette;
  bindIntentLoader('[popovertarget="preference-popup"]', loadPreferences, openPreferences);
  document.getElementById("preference-popup")?.addEventListener("beforetoggle", (e) => { if (e.newState === "open") loadPreferences().catch(handleLazyAssetError); });
  bindIntentLoader('[popovertarget="command-palette"]', loadCommandPalette, openCommandPalette);
  if (["#command-palette", "#insight-search"].includes(location.hash.trim())) openCommandPalette().catch(handleLazyAssetError);
}

function closeTransientUi() {
  if ("hidePopover" in HTMLElement.prototype) {
    for (const p of document.querySelectorAll(":popover-open")) p.hidePopover();
  }
}

function handleKeyDown(e) {
  if (!(e.metaKey || e.ctrlKey) || document.querySelector("dialog:modal, #article-comment-popover:popover-open")) return;
  if (["INPUT", "TEXTAREA"].includes(e.target.tagName) || e.target.isContentEditable) return;
  if (!e.altKey && !e.shiftKey && (e.code === "Comma" || e.key === "," || e.key === "Comma")) {
    e.preventDefault();
    openPreferences().catch(handleLazyAssetError);
    return;
  }
  if (e.code === "KeyK") {
    e.preventDefault();
    if (window.gnixCommandPalette) window.gnixCommandPalette.open();
    else openCommandPalette().catch(handleLazyAssetError);
  }
}

function initNavbarMenu() {
  const menu = document.getElementById("navbar-menu");
  const trigger = document.querySelector('[data-navbar-menu-trigger][popovertarget="navbar-menu"]');
  if (!menu || !trigger) return;
  const exit = menu.querySelector(".navbar-menu__exit");
  const inertBg = new Set();
  let kbOpen = false;
  trigger.addEventListener("click", (e) => { kbOpen = e.detail === 0; });
  menu.addEventListener("click", (e) => {
    if (!e.target.closest(".navbar-menu__item, .navbar-menu__exit")) menu.hidePopover();
  });
  menu.addEventListener("beforetoggle", (e) => {
    const open = e.newState === "open";
    trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      menu.setAttribute("aria-modal", "true");
      for (const el of document.body.children) {
        if (el.contains(menu) || el.inert || el.matches("script, style, link")) continue;
        inertBg.add(el);
        el.inert = true;
      }
    } else {
      for (const el of inertBg) el.inert = false;
      inertBg.clear();
      menu.removeAttribute("aria-modal");
      if (menu.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    }
  });
  menu.addEventListener("toggle", (e) => {
    if (e.newState !== "open") return;
    if (kbOpen) (menu.querySelector(".navbar-menu__item.is-active") || menu.querySelector(".navbar-menu__item"))?.focus({ preventScroll: true });
    else exit?.focus({ preventScroll: true });
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const items = [...menu.querySelectorAll("button:not([disabled]), a[href]")].filter((el) => el.tabIndex >= 0 && el.getClientRects().length);
    const first = items[0], last = items.at(-1);
    if (!first) { e.preventDefault(); menu.focus({ preventScroll: true }); }
    else if (e.shiftKey && (document.activeElement === first || document.activeElement === menu)) { e.preventDefault(); last.focus({ preventScroll: true }); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus({ preventScroll: true }); }
  });
}

function getNavbarBreadcrumb() {
  const trigger = document.querySelector("[data-navbar-breadcrumb]");
  if (!trigger) return null;
  const metaEl = trigger.querySelector("[data-navbar-meta]");
  const labelEl = trigger.querySelector("[data-navbar-label]");
  const defaultMeta = metaEl?.dataset.default || "";
  const defaultLabel = labelEl?.dataset.default || "";
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    trigger, metaEl, labelEl, defaultMeta, defaultLabel,
    setMeta(next) {
      if (!metaEl) return;
      const v = next == null || next === "" ? defaultMeta : String(next);
      if (metaEl.textContent !== v) metaEl.textContent = v;
    },
    setLabel(next, { animate = true } = {}) {
      if (!labelEl) return;
      const v = next == null || next === "" ? defaultLabel : String(next);
      if (labelEl.textContent === v) return;
      if (!animate || reduced?.matches) { labelEl.textContent = v; return; }
      labelEl.classList.add("is-swapping");
      labelEl.textContent = v;
      requestAnimationFrame(() => labelEl.classList.remove("is-swapping"));
    },
    setLabelVisible(visible) {
      labelEl?.closest(".navbar-breadcrumb__slot")?.toggleAttribute("hidden", !visible);
    },
    reset({ animate = true } = {}) { this.setMeta(defaultMeta); this.setLabel(defaultLabel, { animate }); },
  };
}

function initNavbarBreadcrumb() {
  const trigger = document.querySelector("[data-navbar-breadcrumb][popovertarget]");
  const target = trigger && document.getElementById(trigger.getAttribute("popovertarget"));
  target?.addEventListener("toggle", (e) => trigger.setAttribute("aria-expanded", String(e.newState === "open")));
}

runWhenActivated(() => {
  document.addEventListener("keydown", handleKeyDown, { capture: true, passive: false });
  initNavbarMenu();
  initNavbarBreadcrumb();
  initOptionalUi();
});
window.addEventListener("pagehide", closeTransientUi);
window.addEventListener("pageshow", (e) => { if (e.persisted) closeTransientUi(); });

export { getNavbarBreadcrumb, handleLazyAssetError, loadScriptOnce, loadStyleOnce, prewarmLazyAssetsOnIdle, runWhenActivated };
