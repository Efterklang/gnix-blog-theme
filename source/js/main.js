function runWhenActivated(callback) {
  (
    window.__gnixPrerender?.runWhenActivated ||
    ((fn) => {
      fn();
    })
  )(callback);
}

const lazyAssetPromises = new Map();

function resolveAssetHref(path) {
  return new URL(path, window.location.href).href;
}

function getLazyAssetKey(kind, path) {
  return `${kind}:${resolveAssetHref(path)}`;
}

function findAssetElement(selector, path) {
  const href = resolveAssetHref(path);
  return Array.from(document.querySelectorAll(selector)).find((element) => element.href === href || element.src === href) || null;
}

function setFetchPriority(element, fetchPriority) {
  if (!fetchPriority) return;
  element.setAttribute("fetchpriority", fetchPriority);
  if ("fetchPriority" in element) element.fetchPriority = fetchPriority;
}

function waitForLazyAsset(element, key) {
  if (element.dataset.loadState === "loaded") return Promise.resolve(element);
  if (lazyAssetPromises.has(key)) return lazyAssetPromises.get(key);

  element.dataset.loadState = "loading";
  const promise = new Promise((resolve, reject) => {
    const controller = new AbortController();
    element.addEventListener(
      "load",
      () => {
        controller.abort();
        element.dataset.loadState = "loaded";
        lazyAssetPromises.delete(key);
        resolve(element);
      },
      { once: true, signal: controller.signal },
    );
    element.addEventListener(
      "error",
      () => {
        controller.abort();
        element.dataset.loadState = "error";
        element.remove();
        lazyAssetPromises.delete(key);
        reject(new Error(`Unable to load ${element.href || element.src}`));
      },
      { once: true, signal: controller.signal },
    );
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
  if (existing) {
    return existing.dataset.loadState === "loading" ? waitForLazyAsset(existing, key) : Promise.resolve(existing);
  }

  const script = document.createElement("script");
  script.src = resolveAssetHref(path);
  script.async = options.async ?? true;
  script.defer = options.defer ?? true;
  setFetchPriority(script, options.fetchPriority);

  const promise = waitForLazyAsset(script, key);
  document.head.appendChild(script);
  return promise;
}

function inferLazyAssetType(path) {
  const url = String(path).split(/[?#]/)[0];
  if (url.endsWith(".css")) return "style";
  if (url.endsWith(".js") || url.endsWith(".mjs")) return "script";
  return "fetch";
}

function normalizeLazyAsset(asset) {
  if (!asset) return null;
  if (typeof asset === "string") return { as: inferLazyAssetType(asset), url: asset };

  const url = asset.url || asset.href || asset.src;
  if (!url) return null;
  return {
    ...asset,
    as: asset.as || inferLazyAssetType(url),
    url,
  };
}

function prewarmLazyAssetOnce(asset, options = {}) {
  const normalized = normalizeLazyAsset(asset);
  if (!normalized) return null;

  const { as, rel = options.rel || "prefetch", url } = normalized;
  if (as === "style" && findAssetElement('link[rel~="stylesheet"]', url)) return null;
  if (as === "script" && findAssetElement("script[src]", url)) return null;

  const href = resolveAssetHref(url);
  const existing = Array.from(document.querySelectorAll(`link[rel~="${rel}"][href]`)).find((link) => link.href === href);
  if (existing) return existing;

  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  if (as && rel !== "modulepreload") link.as = as;
  if (normalized.type && normalized.type !== as) link.type = normalized.type;
  if (normalized.crossOrigin) link.crossOrigin = normalized.crossOrigin;
  setFetchPriority(link, normalized.fetchPriority || options.fetchPriority || "low");
  document.head.appendChild(link);
  return link;
}

function prewarmLazyAssets(assets, options = {}) {
  return (Array.isArray(assets) ? assets : [assets]).map((asset) => prewarmLazyAssetOnce(asset, options)).filter(Boolean);
}

function runOnIdle(callback, { fallbackDelay = 250, timeout = 3000 } = {}) {
  if (typeof window.requestIdleCallback === "function") {
    const idleId = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback?.(idleId);
  }

  const timeoutId = window.setTimeout(callback, fallbackDelay);
  return () => window.clearTimeout(timeoutId);
}

function prewarmLazyAssetsOnIdle(assets, options = {}) {
  const { fallbackDelay, timeout, ...prewarmOptions } = options;
  return runOnIdle(() => prewarmLazyAssets(assets, prewarmOptions), { fallbackDelay, timeout });
}

function handleLazyAssetError(error) {
  console.warn("[gnix] Unable to load lazy asset", error);
}

// Optional UI loads on intent, never simply because the page became idle.
// Keep one in-flight request and clear failed promises so the next action retries.
let preferencesPromise;
function loadPreferences() {
  preferencesPromise ||= loadScriptOnce(new URL("./preferences.js", import.meta.url).href).catch((error) => {
    preferencesPromise = null;
    throw error;
  });
  return preferencesPromise;
}

let palettePromise;
function loadCommandPalette() {
  const configNode = document.getElementById("gnix-palette-config");
  if (!configNode) return Promise.resolve();
  palettePromise ||= Promise.all([loadPreferences(), import("./command-palette.js")])
    .then(() => {
      if (window.gnixCommandPalette) return;
      const { config, translation } = JSON.parse(configNode.textContent);
      window.loadCommandPalette(config, translation);
    })
    .catch((error) => {
      palettePromise = null;
      throw error;
    });
  return palettePromise;
}

async function openPreferences() {
  await loadPreferences();
  document.getElementById("preference-popup")?.togglePopover();
}

async function openCommandPalette(query) {
  await loadCommandPalette();
  window.gnixCommandPalette?.open(query);
}

function bindIntentLoader(selector, load, open) {
  for (const trigger of document.querySelectorAll(selector)) {
    trigger.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "touch" || navigator.connection?.saveData) return;
        load().catch(handleLazyAssetError);
      },
      { passive: true },
    );
    trigger.addEventListener("focus", () => load().catch(handleLazyAssetError));
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      open().catch(handleLazyAssetError);
    });
  }
}

function initOptionalUi() {
  window.gnixLoadPreferences = loadPreferences;
  window.gnixLoadCommandPalette = loadCommandPalette;
  window.gnixOpenCommandPalette = openCommandPalette;
  bindIntentLoader('[popovertarget="preference-popup"]', loadPreferences, openPreferences);
  document.getElementById("preference-popup")?.addEventListener("beforetoggle", (event) => {
    if (event.newState === "open") loadPreferences().catch(handleLazyAssetError);
  });
  bindIntentLoader('[popovertarget="command-palette"]', loadCommandPalette, openCommandPalette);
  if (["#command-palette", "#insight-search"].includes(location.hash.trim())) openCommandPalette().catch(handleLazyAssetError);
}

function closeTransientUi() {
  // pagehide keeps bfcache eligibility; pageshow also settles restored popovers.
  if (!("hidePopover" in HTMLElement.prototype)) return;
  for (const popover of document.querySelectorAll(":popover-open")) popover.hidePopover();
}

// #region Keyboard Shortcuts

// 全站快捷键；文章页专属快捷键（图片操作、Esc 关脚注/缩放、Cmd/Ctrl+T 目录）在 article.js
function handleKeyDown(e) {
  const isModifier = e.metaKey || e.ctrlKey;
  if (!isModifier) return;
  if (document.querySelector("dialog:modal, #article-comment-popover:popover-open")) return;

  const tag = e.target.tagName;
  if (["INPUT", "TEXTAREA"].includes(tag) || e.target.isContentEditable) return;

  const isSettingsShortcut = !e.altKey && !e.shiftKey && (e.code === "Comma" || e.key === "," || e.key === "Comma");
  if (isSettingsShortcut) {
    e.preventDefault();
    openPreferences().catch(handleLazyAssetError);
    return;
  }

  // 命令面板（搜索 + 命令）：脚本按需加载，就绪后再打开；加载器都不在时退回直接开 popover
  if (e.code === "KeyK") {
    e.preventDefault();
    if (window.gnixCommandPalette) window.gnixCommandPalette.open();
    else if (window.gnixOpenCommandPalette) window.gnixOpenCommandPalette().catch(handleLazyAssetError);
    else document.getElementById("command-palette")?.showPopover();
  }
}

// #endregion

// #region boot
// main.js 以 <script type="module"> 加载，具备 defer 语义：执行到这里时 DOM 必已解析完毕，
// 无需 DOMContentLoaded 门控；prerender 页面经 runWhenActivated 推迟到激活后初始化
// 栏目页（点站名缩写弹出的整屏 #navbar-menu）：popovertarget 不维护 aria-expanded，这里跟随开合同步；
// 键盘打开时焦点落在当前栏目；鼠标打开时焦点落在同位置的关闭按钮。
// 全屏覆盖期间背景不可交互，Tab 在菜单内循环，关闭后恢复入口焦点。
function initNavbarMenu() {
  const menu = document.getElementById("navbar-menu");
  const trigger = document.querySelector('[data-navbar-menu-trigger][popovertarget="navbar-menu"]');
  if (!menu || !trigger) return;
  const exit = menu.querySelector(".navbar-menu__exit");
  const inertBackground = new Set();
  let openedWithKeyboard = false;
  trigger.addEventListener("click", (event) => {
    openedWithKeyboard = event.detail === 0;
  });
  menu.addEventListener("beforetoggle", (event) => {
    const open = event.newState === "open";
    trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      menu.setAttribute("aria-modal", "true");
      for (const element of document.body.children) {
        if (element.contains(menu) || element.inert || element.matches("script, style, link")) continue;
        inertBackground.add(element);
        element.inert = true;
      }
    } else {
      for (const element of inertBackground) element.inert = false;
      inertBackground.clear();
      menu.removeAttribute("aria-modal");
      if (menu.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    }
  });
  menu.addEventListener("toggle", (event) => {
    const open = event.newState === "open";
    if (open && openedWithKeyboard) (menu.querySelector(".navbar-menu__item.is-active") || menu.querySelector(".navbar-menu__item"))?.focus({ preventScroll: true });
    else if (open) exit?.focus({ preventScroll: true });
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const items = [...menu.querySelectorAll("button:not([disabled]), a[href]")].filter((element) => element.tabIndex >= 0 && element.getClientRects().length);
    const first = items[0];
    const last = items.at(-1);
    if (!first) {
      event.preventDefault();
      menu.focus({ preventScroll: true });
    } else if (event.shiftKey && (document.activeElement === first || document.activeElement === menu)) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  });
}

// 顶栏统一面包屑 API：文章、归档与 Gallery 共用同一套滚切动效、回退逻辑与 aria-expanded 同步。
function getNavbarBreadcrumb() {
  const trigger = document.querySelector("[data-navbar-breadcrumb]");
  if (!trigger) return null;
  const metaEl = trigger.querySelector("[data-navbar-meta]");
  const labelEl = trigger.querySelector("[data-navbar-label]");
  const defaultMeta = metaEl?.dataset.default || "";
  const defaultLabel = labelEl?.dataset.default || "";
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    trigger,
    metaEl,
    labelEl,
    defaultMeta,
    defaultLabel,
    setMeta(next) {
      if (!metaEl) return;
      const value = next == null || next === "" ? defaultMeta : String(next);
      if (metaEl.textContent !== value) metaEl.textContent = value;
    },
    setLabel(next, { animate = true } = {}) {
      if (!labelEl) return;
      const value = next == null || next === "" ? defaultLabel : String(next);
      if (labelEl.textContent === value) return;
      if (!animate || reduced?.matches) {
        labelEl.textContent = value;
        return;
      }
      labelEl.classList.add("is-swapping");
      labelEl.textContent = value;
      requestAnimationFrame(() => labelEl.classList.remove("is-swapping"));
    },
    reset({ animate = true } = {}) {
      this.setMeta(defaultMeta);
      this.setLabel(defaultLabel, { animate });
    },
  };
}

function initNavbarBreadcrumb() {
  const trigger = document.querySelector("[data-navbar-breadcrumb][popovertarget]");
  if (!trigger) return;
  const target = document.getElementById(trigger.getAttribute("popovertarget"));
  if (!target) return;
  target.addEventListener("toggle", (event) => {
    trigger.setAttribute("aria-expanded", String(event.newState === "open"));
  });
}

runWhenActivated(() => {
  document.addEventListener("keydown", handleKeyDown, {
    capture: true, // 捕获阶段监听，优先于浏览器默认处理
    passive: false, // 允许调用 preventDefault
  });
  initNavbarMenu();
  initNavbarBreadcrumb();
  initOptionalUi();
});

window.addEventListener("pagehide", closeTransientUi);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) closeTransientUi();
});

// #endregion

// 文章页专属交互（脚注 tooltip/图片缩放/代码块工具栏/mermaid/TOC/评论/满高首屏）
// 在 article.js，由 scripts.jsx 仅在 post/page 布局注入，共享基础设施从这里导入
export { getNavbarBreadcrumb, handleLazyAssetError, loadScriptOnce, loadStyleOnce, prewarmLazyAssetsOnIdle, runWhenActivated };
