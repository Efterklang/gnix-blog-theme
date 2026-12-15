import { decryptJson, forgetPasswords, GARDEN_PASSWORD_KEY, readStoredPassword, storePassword } from "./crypto.js";
import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";

const GARDEN_CLICKS = 3;
const INSPECTOR_MODE_KEY = "gnix-archive-inspector-mode";

function initArchiveYears() {
  const page = document.querySelector(".archive-page");
  const button = page?.querySelector(".archive-year");
  const groups = page ? [...page.querySelectorAll(".archive-group[data-years]")] : [];
  if (!button || !groups.length) return;
  const picker = document.getElementById("archive-year-picker");
  const options = picker ? [...picker.querySelectorAll("[data-year-option]")] : [];
  const value = button.querySelector(".archive-year__value");
  const countEl = page.querySelector("[data-archive-count]");
  const wordEl = page.querySelector("[data-archive-count-word]");
  const groupsBox = page.querySelector(".archive-groups");
  const counts = new Map((button.dataset.yearCounts || "").split(" ").filter(Boolean).map((p) => p.split(":")));
  const totalCount = button.dataset.totalCount || String([...counts.values()].reduce((sum, n) => sum + Number(n), 0));
  const years = [...counts.keys()].sort((a, b) => Number(b) - Number(a));
  const thisYear = String(new Date().getFullYear());
  const defaultYear = years.includes(thisYear) ? thisYear : years[0];
  let active = null;

  const isValidSelection = (y) => y === "all" || years.includes(y);

  function roll(year) {
    const label = year === "all" ? "All" : `’${String(year).slice(-2)}`;
    if (value) {
      value.classList.add("is-rolling");
      value.textContent = label;
      requestAnimationFrame(() => value.classList.remove("is-rolling"));
    }
    const ariaPrefix = year === "all" ? "All" : year;
    button.setAttribute("aria-label", `${ariaPrefix} ${button.dataset.switchLabel || ""}`.trim());
  }

  function positionPicker() {
    if (!picker || !picker.matches(":popover-open")) return;
    const rect = button.getBoundingClientRect();
    const w = picker.offsetWidth || 152;
    const h = picker.offsetHeight || 200;
    const pad = 12;
    const left = Math.round(Math.max(pad, Math.min(innerWidth - w - pad, rect.left)));
    const below = rect.bottom + 8;
    const top = below + h <= innerHeight - pad ? Math.round(below) : Math.round(Math.max(pad, rect.top - h - 8));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;
  }

  function slice(year, { animate = false, push = false } = {}) {
    if (year === active) return;
    active = year;
    const swap = () => {
      page.dataset.year = year;
      for (const group of groups) {
        const items = [...group.querySelectorAll(".archive-item")];
        let visibleCount = 0;
        for (const item of items) {
          const match = year === "all" || item.dataset.year === year;
          item.classList.toggle("is-sliced-out", !match);
          if (match) visibleCount++;
        }
        group.classList.toggle("is-sliced-out", visibleCount === 0);
        const badge = group.querySelector(".archive-folio__count");
        if (badge) badge.textContent = String(visibleCount).padStart(2, "0");
      }
      for (const opt of options) opt.setAttribute("aria-selected", String(opt.dataset.yearOption === year));
      roll(year);
      const count = year === "all" ? totalCount : (counts.get(year) ?? "");
      if (countEl) countEl.textContent = count;
      if (wordEl) wordEl.textContent = count === "1" ? "writing" : "writings";
      page.dispatchEvent(new CustomEvent("gnix:archive-sliced"));
    };
    if (animate && groupsBox) {
      groupsBox.classList.add("is-slicing");
      setTimeout(() => { swap(); requestAnimationFrame(() => groupsBox.classList.remove("is-slicing")); }, 220);
    } else swap();
    if (push) {
      const url = new URL(location.href);
      url.searchParams.set("year", year);
      history.pushState({ year }, "", url);
    }
  }

  if (picker && typeof picker.showPopover === "function") {
    button.addEventListener("click", () => {
      if (picker.matches(":popover-open")) {
        picker.hidePopover();
        return;
      }
      picker.showPopover();
      positionPicker();
      (picker.querySelector('[aria-selected="true"]') || options[0])?.focus({ preventScroll: true });
    });
    picker.addEventListener("toggle", (e) => {
      const open = e.newState === "open";
      button.setAttribute("aria-expanded", String(open));
      if (open) positionPicker();
    });
    picker.addEventListener("click", (e) => {
      const opt = e.target.closest?.("[data-year-option]");
      if (!opt) return;
      const next = opt.dataset.yearOption;
      picker.hidePopover();
      button.focus({ preventScroll: true });
      if (isValidSelection(next)) slice(next, { animate: true, push: true });
    });
    picker.addEventListener("keydown", (e) => {
      if (!options.length) return;
      const idx = options.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); options[(idx + 1 + options.length) % options.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); options[(idx - 1 + options.length) % options.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); options[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); options[options.length - 1].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); picker.hidePopover(); button.focus({ preventScroll: true }); }
    });
    window.addEventListener("resize", positionPicker, { passive: true });
    window.addEventListener("scroll", () => { if (picker.matches(":popover-open")) picker.hidePopover(); }, { passive: true });
  } else {
    button.addEventListener("click", () => slice(years[(years.indexOf(active) + 1) % years.length], { animate: true, push: true }));
  }

  window.addEventListener("popstate", () => {
    const y = new URLSearchParams(location.search).get("year");
    slice(isValidSelection(y) ? y : defaultYear, { animate: true });
  });
  const req = new URLSearchParams(location.search).get("year");
  slice(isValidSelection(req) ? req : defaultYear);
}

function initArchiveGarden() {
  const page = document.querySelector(".archive-page");
  const panel = document.getElementById("archive-garden");
  if (!page || !panel) return;
  const title = document.getElementById("archive-title");
  const titleWord = title?.querySelector(".archive-watermark__word");
  const publicTitle = titleWord?.textContent || "";
  const body = page.querySelector(".archive-body");
  const blob = panel.querySelector(".encrypted-data")?.textContent.trim();
  const form = panel.querySelector(".archive-garden__gate");
  const input = form?.querySelector("input");
  const submit = form?.querySelector('button[type="submit"]');
  const list = panel.querySelector(".archive-garden__list");
  const enterBtn = page.querySelector("[data-garden-enter]");
  const exitBtn = page.querySelector("[data-garden-exit]");
  const lockBtn = page.querySelector("[data-garden-lock]");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  if (!blob || !form || !input || !list) return;

  let unlocked = false;
  let bodyAnimTimer = 0;

  const swapTitle = (next) => {
    if (!titleWord || titleWord.textContent === next) return;
    if (reducedMotion?.matches) {
      titleWord.textContent = next;
      return;
    }
    titleWord.classList.add("is-swapping");
    titleWord.textContent = next;
    requestAnimationFrame(() => titleWord.classList.remove("is-swapping"));
  };

  const setUnlockedUi = (next) => {
    unlocked = next;
    page.dataset.gardenUnlocked = next ? "true" : "false";
    if (enterBtn) enterBtn.hidden = !next;
    if (lockBtn) lockBtn.hidden = !next;
  };

  const setView = (view) => {
    if (page.dataset.view === view) return;
    const hadGardenFocus = panel.contains(document.activeElement) || document.activeElement === exitBtn || document.activeElement === lockBtn;
    page.dataset.view = view;
    enterBtn?.setAttribute("aria-pressed", String(view === "garden"));
    swapTitle(view === "garden" ? title?.dataset.gardenTitle || publicTitle : publicTitle);

    if (view === "garden") {
      document.getElementById("archive-topic-picker")?.hidePopover?.();
      document.getElementById("archive-year-picker")?.hidePopover?.();
      document.getElementById("archive-preview-popover")?.hidePopover?.();
      if (matchMedia("(hover: hover)").matches) {
        requestAnimationFrame(() => (unlocked ? exitBtn : input)?.focus({ preventScroll: true }));
      }
      return;
    }

    if (body && !reducedMotion?.matches) {
      clearTimeout(bodyAnimTimer);
      body.classList.remove("is-entering");
      void body.offsetWidth;
      body.classList.add("is-entering");
      bodyAnimTimer = setTimeout(() => body.classList.remove("is-entering"), 280);
    }
    if (hadGardenFocus) requestAnimationFrame(() => enterBtn?.focus({ preventScroll: true }));
  };

  async function unlock(password) {
    const posts = await decryptJson(password, blob);
    if (!Array.isArray(posts)) throw new Error("unexpected garden payload");
    storePassword(GARDEN_PASSWORD_KEY, password);
    const items = document.createElement("ol");
    items.className = "archive-garden__items";
    posts.forEach((post, i) => {
      const li = document.createElement("li");
      li.className = "archive-garden__item";
      li.style.setProperty("--i", String(i));
      const a = document.createElement("a");
      a.className = "archive-title";
      a.href = post.url;
      const text = document.createElement("span");
      text.className = "archive-title__text";
      text.textContent = post.title;
      const time = document.createElement("time");
      time.className = "archive-title__date";
      if (post.dateXml) time.dateTime = post.dateXml;
      time.textContent = post.date;
      a.append(text, time);
      li.append(a);
      items.append(li);
    });
    list.replaceChildren(items);
    setUnlockedUi(true);
    panel.dataset.state = "unlocked";
  }

  enterBtn?.addEventListener("click", () => setView("garden"));
  exitBtn?.addEventListener("click", () => setView("archive"));

  let clicks = 0, clickTimer = 0;
  title?.addEventListener("click", (e) => {
    if (e.target.closest?.(".archive-year")) return;
    clearTimeout(clickTimer);
    if (++clicks < GARDEN_CLICKS) { clickTimer = setTimeout(() => { clicks = 0; }, 900); return; }
    clicks = 0;
    setView(page.dataset.view === "garden" ? "archive" : "garden");
  });

  let typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      typed = "";
      if (page.dataset.view !== "garden" || document.querySelector(":popover-open, dialog[open]")) return;
      if (document.activeElement === input && input.value) {
        e.preventDefault();
        input.value = "";
        if (panel.dataset.state === "error") panel.dataset.state = "locked";
        return;
      }
      e.preventDefault();
      setView("archive");
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
    if (e.target instanceof HTMLElement && (e.target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    typed = (typed + e.key.toLowerCase()).slice(-6);
    if (typed === "garden") { typed = ""; setView(page.dataset.view === "garden" ? "archive" : "garden"); }
  });

  input.addEventListener("input", () => {
    if (panel.dataset.state === "error") panel.dataset.state = "locked";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.getAttribute("aria-busy") === "true") return;
    const pwd = input.value.trim();
    if (!pwd) return;
    form.setAttribute("aria-busy", "true");
    if (submit) submit.disabled = true;
    try {
      await unlock(pwd);
      input.value = "";
    } catch {
      panel.dataset.state = "error";
      input.value = "";
      if (!reducedMotion?.matches) {
        form.classList.remove("is-shaking");
        void form.offsetWidth;
        form.classList.add("is-shaking");
      }
      input.focus();
    } finally {
      form.removeAttribute("aria-busy");
      if (submit) submit.disabled = false;
    }
  });

  lockBtn?.addEventListener("click", () => {
    forgetPasswords();
    list.textContent = "";
    input.value = "";
    setUnlockedUi(false);
    panel.dataset.state = "locked";
    setView("archive");
  });

  const saved = readStoredPassword(GARDEN_PASSWORD_KEY);
  if (saved) unlock(saved).catch(() => storePassword(GARDEN_PASSWORD_KEY, null));
}

function initArchiveInspector() {
  const page = document.querySelector(".archive-page");
  const panel = page?.querySelector(".archive-inspector");
  if (!page || !panel) return;
  const coverLink = panel.querySelector(".archive-inspector__cover-link");
  const figure = panel.querySelector(".archive-inspector__cover");
  const img = panel.querySelector(".archive-inspector__img");
  const excerpt = panel.querySelector(".archive-inspector__excerpt");
  const meta = panel.querySelector(".archive-inspector__meta");
  const groups = page.querySelector(".archive-groups");
  const column = panel.parentElement;
  const modeSwitch = page.querySelector(".archive-mode-switch");
  const modeButtons = modeSwitch ? [...modeSwitch.querySelectorAll("[data-archive-mode]")] : [];
  const modeThumb = modeSwitch?.querySelector(":scope > .segmented__thumb");
  const preview = document.getElementById("archive-preview-popover");
  const pScroll = preview?.querySelector(".archive-preview__scroll");
  const pCoverWrap = preview?.querySelector("[data-cover-wrap]");
  const pCoverLink = preview?.querySelector(".archive-preview__cover-link");
  const pFigure = preview?.querySelector(".archive-preview__cover");
  const pImg = preview?.querySelector(".archive-preview__img");
  const pTitle = preview?.querySelector(".archive-preview__title");
  const pStage = preview?.querySelector("[data-preview-stage]");
  const pExcerpt = preview?.querySelector(".archive-preview__excerpt");
  const pDate = preview?.querySelector(".archive-preview__date");
  const pReadSep = preview?.querySelector("[data-read-sep]");
  const pRead = preview?.querySelector(".archive-preview__read");
  const pMeta = preview?.querySelector(".archive-preview__meta");
  const pTagsGroup = preview?.querySelector("[data-meta-tags]");
  const pTags = preview?.querySelector(".archive-preview__tags");
  const pAlbumsGroup = preview?.querySelector("[data-meta-albums]");
  const pAlbumsLabel = preview?.querySelector("[data-meta-albums-label]");
  const pAlbums = preview?.querySelector(".archive-preview__albums");
  const pSwitch = preview?.querySelector("[data-archive-preview-switch]");
  const pCard = preview?.querySelector(".archive-preview__card");
  const pCta = preview?.querySelector(".archive-preview__cta");
  const desktopQuery = matchMedia("(min-width: 1024px)");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = null, pending = null, restTimer = 0, panelAnims = [], previewAnim = null, previewPanelAnim = null, previewStageAnim = null;
  let hoverItem = null, previewItem = null, hoverOpenTimer = 0, hoverCloseTimer = 0, coverToken = 0, previewOpenScrollY = 0;
  let lastPointer = null;
  const trail = [];

  const isPinnedMode = () => page.dataset.inspectorMode === "pinned";

  function syncModeThumb({ animate = false } = {}) {
    if (!modeThumb || !modeSwitch) return;
    const activeBtn = modeSwitch.querySelector(':scope > .segmented__cell[aria-pressed="true"]');
    if (!activeBtn || !activeBtn.offsetWidth || !activeBtn.offsetHeight) {
      modeThumb.classList.remove("is-visible");
      return;
    }
    const alreadyVisible = modeThumb.classList.contains("is-visible");
    modeThumb.classList.toggle("is-animated", animate && alreadyVisible);
    modeThumb.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
    modeThumb.style.width = `${activeBtn.offsetWidth}px`;
    modeThumb.style.height = `${activeBtn.offsetHeight}px`;
    modeThumb.classList.add("is-visible");
  }

  function applyInspectorMode(mode, { persist = false, animate = false } = {}) {
    const next = mode === "pinned" ? "pinned" : "hover";
    page.dataset.inspectorMode = next;
    modeButtons.forEach((btn) => {
      const on = btn.dataset.archiveMode === next;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    syncModeThumb({ animate });
    if (persist) {
      try { localStorage.setItem(INSPECTOR_MODE_KEY, next); } catch {}
    }
    closePreview();
    if (next === "pinned") {
      if (!current || !current.isConnected || current.classList.contains("is-sliced-out") || current.closest(".is-sliced-out")) {
        current = null;
        inspectFirst();
      } else {
        requestAnimationFrame(placeDot);
      }
    } else {
      dot.classList.remove("is-placed");
      for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
      current = null;
    }
  }

  function formatItemDate(item) {
    const time = item.querySelector(".archive-title__date");
    const parsed = time?.getAttribute("datetime") ? new Date(time.getAttribute("datetime")) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) {
      return `${parsed.toLocaleDateString("en", { month: "short" })} ${String(parsed.getDate()).padStart(2, "0")}, ${parsed.getFullYear()}`;
    }
    return time?.textContent || "";
  }

  function getItemDateParts(item) {
    const time = item.querySelector(".archive-title__date");
    const dt = time?.getAttribute("datetime") || "";
    const parsed = dt ? new Date(dt) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) {
      const shortMonth = parsed.toLocaleDateString("en", { month: "short" });
      const dayPadded = String(parsed.getDate()).padStart(2, "0");
      return { fullDate: `${shortMonth} ${dayPadded}, ${parsed.getFullYear()}`, datetime: dt };
    }
    const raw = time?.textContent?.trim() || "";
    const year = item.dataset.year || "";
    return { fullDate: year ? `${raw}, ${year}` : raw, datetime: dt };
  }

  function setPreviewPanel(panelName, { animate = false } = {}) {
    if (!preview) return;
    const isMeta = panelName === "meta";
    const next = isMeta ? "meta" : "excerpt";
    const shouldAnimate = animate && !reducedMotion.matches && preview.matches(":popover-open");
    const beforeH = shouldAnimate && pStage ? pStage.getBoundingClientRect().height : 0;
    previewStageAnim?.cancel();
    preview.dataset.panel = next;
    if (pSwitch) {
      pSwitch.setAttribute("aria-pressed", String(isMeta));
      pSwitch.setAttribute("aria-label", isMeta ? "Show excerpt" : "Show tags and albums");
      pSwitch.title = isMeta ? "Excerpt" : "Tags & Albums";
    }
    if (shouldAnimate) {
      if (pStage && typeof pStage.animate === "function") {
        const afterH = pStage.getBoundingClientRect().height;
        if (beforeH > 0 && afterH > 0 && Math.abs(afterH - beforeH) >= 1) {
          previewStageAnim = pStage.animate(
            [{ height: `${beforeH}px` }, { height: `${afterH}px` }],
            { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
        }
      }
      const target = isMeta ? pMeta : pExcerpt;
      if (target && !target.hidden && typeof target.animate === "function") {
        previewPanelAnim?.cancel();
        previewPanelAnim = target.animate(
          [
            { opacity: 0, transform: "translate3d(0, 4px, 0)", filter: "blur(1.5px)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)", filter: "blur(0px)" },
          ],
          { duration: 190, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      }
    }
  }

  function populatePreview(item) {
    if (!preview || !item) return;
    const changed = item !== previewItem;
    previewItem = item;
    const itemLink = item.querySelector(".archive-title");
    const href = itemLink?.getAttribute("href") || "";
    const text = item.querySelector(".archive-title__text")?.textContent || "";
    const cover = item.dataset.cover;
    const token = ++coverToken;
    if (cover && pImg && pFigure && pCoverLink && pCoverWrap) {
      pCoverLink.href = href;
      pCoverLink.setAttribute("aria-label", text);
      if (pImg.getAttribute("src") !== cover) {
        const reveal = () => {
          if (token !== coverToken) return;
          pFigure.classList.remove("is-loading");
        };
        pImg.onload = () => {
          if (typeof pImg.decode === "function") pImg.decode().then(reveal, reveal);
          else reveal();
        };
        pImg.onerror = () => {
          if (token !== coverToken) return;
          pCoverWrap.hidden = true;
          preview.dataset.hasCover = "false";
        };
        pImg.src = cover;
        pFigure.classList.toggle("is-loading", !(pImg.complete && pImg.naturalWidth > 0));
      } else {
        pFigure.classList.remove("is-loading");
      }
      pCoverWrap.hidden = false;
      preview.dataset.hasCover = "true";
    } else if (pCoverWrap) {
      pCoverWrap.hidden = true;
      preview.dataset.hasCover = "false";
    }
    if (pCta) pCta.href = href;
    if (pScroll && changed) pScroll.scrollTop = 0;
    if (pTitle) pTitle.textContent = text;
    const data = item.querySelector(".archive-item__data");
    const body = data?.querySelector(".archive-item__excerpt");
    pExcerpt?.replaceChildren(...(body ? [body.cloneNode(true)] : []));
    const hasExcerpt = Boolean(body && body.textContent.trim());
    const read = data?.querySelector(".archive-item__read")?.textContent;
    const parts = getItemDateParts(item);
    if (pDate) {
      pDate.textContent = parts.fullDate;
      if (parts.datetime) pDate.dateTime = parts.datetime;
      else pDate.removeAttribute("datetime");
    }
    if (pRead) {
      pRead.textContent = read || "";
      pRead.hidden = !read;
    }
    if (pReadSep) pReadSep.hidden = !(parts.fullDate && read);
    const tags = data ? [...data.querySelectorAll("a.archive-item__tag[href]")] : [];
    const albums = data ? [...data.querySelectorAll("a.archive-item__album[href]")] : [];
    const addSep = (frag) => {
      const sep = document.createElement("span");
      sep.className = "archive-preview__sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "·";
      frag.append(sep);
    };
    if (pTags) {
      const frag = document.createDocumentFragment();
      tags.forEach((tag, i) => {
        if (i) addSep(frag);
        frag.append(tag.cloneNode(true));
      });
      pTags.replaceChildren(frag);
    }
    if (pTagsGroup) pTagsGroup.hidden = !tags.length;
    if (pAlbums) {
      const frag = document.createDocumentFragment();
      albums.forEach((album) => {
        const link = document.createElement("a");
        link.className = "archive-preview__album";
        link.href = album.getAttribute("href") || "";
        const label = document.createElement("span");
        label.className = "archive-preview__album-title";
        label.textContent = album.textContent.trim();
        const arrow = document.createElement("span");
        arrow.className = "archive-preview__album-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";
        link.append(label, arrow);
        frag.append(link);
      });
      pAlbums.replaceChildren(frag);
    }
    if (pAlbumsLabel) pAlbumsLabel.textContent = albums.length > 1 ? "Albums" : "Album";
    if (pAlbumsGroup) pAlbumsGroup.hidden = !albums.length;
    const hasMeta = tags.length > 0 || albums.length > 0;
    if (pMeta) pMeta.hidden = !hasMeta;
    if (pSwitch) pSwitch.hidden = !(hasExcerpt && hasMeta);
    if (changed) setPreviewPanel(!hasExcerpt && hasMeta ? "meta" : "excerpt", { animate: false });
  }

  function positionHoverPreview(item, { glide = false } = {}) {
    if (!preview || !item) return;
    const target = item.querySelector(".archive-title") || item;
    const rect = target.getBoundingClientRect();
    const topSafe = (document.querySelector(".navbar")?.getBoundingClientRect().bottom || 56) + 12;
    const pad = 16, offsetX = 18, offsetY = 14;
    const w = preview.offsetWidth || (preview.dataset.hasCover === "true" ? 336 : 312);
    const h = preview.offsetHeight || 220;
    const px = lastPointer ? lastPointer.x : rect.right;
    const py = lastPointer ? lastPointer.y : rect.bottom;
    const fitsRight = px + offsetX + w <= innerWidth - pad;
    const left = fitsRight
      ? px + offsetX
      : Math.max(pad, Math.min(innerWidth - w - pad, px - w - offsetX));
    const fitsBelow = py + offsetY + h <= innerHeight - pad;
    const top = fitsBelow
      ? Math.max(topSafe, py + offsetY)
      : Math.max(topSafe, Math.min(innerHeight - h - pad, py - h - offsetY));
    preview.dataset.placement = fitsBelow ? "bottom" : "top";
    preview.style.transformOrigin = `${fitsRight ? "left" : "right"} ${fitsBelow ? "top" : "bottom"}`;
    preview.classList.toggle("is-gliding", glide);
    preview.style.setProperty("--preview-x", `${Math.round(left)}px`);
    preview.style.setProperty("--preview-y", `${Math.round(top)}px`);
  }

  function closePreview() {
    clearTimeout(hoverOpenTimer);
    clearTimeout(hoverCloseTimer);
    hoverOpenTimer = hoverCloseTimer = 0;
    if (hoverItem && !isPinnedMode()) {
      for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
    }
    hoverItem = null;
    previewItem = null;
    preview?.classList.remove("is-gliding");
    if (preview?.matches(":popover-open")) preview.hidePopover();
  }

  function openPreview(item, mode) {
    if (!preview || typeof preview.showPopover !== "function" || !item) return;
    clearTimeout(hoverOpenTimer);
    clearTimeout(hoverCloseTimer);
    hoverOpenTimer = hoverCloseTimer = 0;
    const wasOpenHover = mode === "hover" && preview.dataset.mode === "hover" && preview.matches(":popover-open");
    const sameItem = wasOpenHover && hoverItem === item;
    populatePreview(item);
    preview.dataset.mode = mode;
    const popMode = mode === "polaroid" ? "auto" : "manual";
    if (preview.getAttribute("popover") !== popMode) preview.setAttribute("popover", popMode);
    if (mode === "polaroid") {
      preview.classList.remove("is-gliding");
      preview.style.removeProperty("--preview-x");
      preview.style.removeProperty("--preview-y");
      preview.style.removeProperty("transform-origin");
      delete preview.dataset.placement;
    } else {
      for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
      item.dataset.inspected = "";
    }
    if (!preview.matches(":popover-open")) {
      if (mode === "hover") positionHoverPreview(item, { glide: false });
      preview.showPopover();
    }
    previewOpenScrollY = window.scrollY;
    if (mode === "hover") {
      hoverItem = item;
      positionHoverPreview(item, { glide: wasOpenHover });
      if (wasOpenHover && !sameItem && !reducedMotion.matches && pScroll && typeof pScroll.animate === "function") {
        previewAnim?.cancel();
        previewAnim = pScroll.animate(
          [
            { opacity: 0.32, filter: "blur(1.5px)" },
            { opacity: 1, filter: "blur(0px)" },
          ],
          { duration: 165, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      }
    } else {
      hoverItem = null;
      preview.querySelector("[data-archive-preview-close]")?.focus({ preventScroll: true });
    }
  }

  function animateInspector(targets) {
    if (reducedMotion.matches) return;
    for (const anim of panelAnims) anim.cancel();
    panelAnims = targets
      .filter((el) => el && !el.hidden && typeof el.animate === "function")
      .map((el) =>
        el.animate(
          [
            { opacity: 0.18, transform: "translate3d(0, 4px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        ),
      );
  }

  const dot = document.createElement("span");
  dot.className = "archive-inspect-dot";
  dot.setAttribute("aria-hidden", "true");
  dot.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
  groups?.append(dot);

  function placeDot() {
    if (!groups || !desktopQuery.matches || !isPinnedMode() || !current?.isConnected || current.classList.contains("is-sliced-out") || current.closest(".is-sliced-out")) {
      dot.classList.remove("is-placed");
      return;
    }
    const t = current.querySelector(".archive-title");
    if (!t) return;
    const cs = getComputedStyle(t);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.45;
    dot.style.translate = `0 ${Math.round(t.getBoundingClientRect().top - groups.getBoundingClientRect().top + (parseFloat(cs.paddingTop) || 0) + lh / 2 - 6)}px`;
    dot.classList.add("is-placed");
  }

  const hold = (item) => { clearTimeout(restTimer); pending = item; if (item) restTimer = setTimeout(() => show(item), 150); };

  function show(item, { animate = true } = {}) {
    if (!item || !desktopQuery.matches || !isPinnedMode()) return;
    hold(null);
    if (item === current) return;
    const hadCurrent = Boolean(current);
    current = item;
    delete panel.dataset.empty;
    for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
    item.dataset.inspected = "";
    placeDot();

    const itemLink = item.querySelector(".archive-title");
    const href = itemLink?.getAttribute("href") || "";
    const text = item.querySelector(".archive-title__text")?.textContent || "";

    const cover = item.dataset.cover;
    let coverChanged = false;
    if (cover && img && figure && coverLink) {
      coverLink.href = href;
      coverLink.setAttribute("aria-label", text);
      if (img.getAttribute("src") !== cover) {
        coverChanged = true;
        img.onload = () => figure.classList.remove("is-loading");
        img.onerror = () => { coverLink.hidden = true; };
        img.src = cover;
        figure.classList.toggle("is-loading", !(img.complete && img.naturalWidth > 0));
      } else if (coverLink.hidden) {
        coverChanged = true;
      }
      coverLink.hidden = false;
    } else if (coverLink) {
      coverLink.hidden = true;
    }

    const data = item.querySelector(".archive-item__data");
    const body = data?.querySelector(".archive-item__excerpt");
    excerpt.replaceChildren(...(body ? [body.cloneNode(true)] : []));

    const rows = [];
    const dateStr = formatItemDate(item);
    if (dateStr) rows.push(["Date", dateStr]);
    const read = data?.querySelector(".archive-item__read")?.textContent;
    if (read) rows.push(["Reading", read]);
    const tags = data ? [...data.querySelectorAll("a.archive-item__tag[href]")] : [];
    if (tags.length) {
      const frag = document.createDocumentFragment();
      tags.forEach((tag, i) => { if (i) frag.append(document.createTextNode(" · ")); frag.append(tag.cloneNode(true)); });
      rows.push(["Tags", frag]);
    }
    const albums = data ? [...data.querySelectorAll("a.archive-item__album[href]")] : [];
    if (albums.length) {
      const frag = document.createDocumentFragment();
      albums.forEach((album, i) => {
        if (i) frag.append(document.createTextNode(" · "));
        const link = album.cloneNode(true);
        link.append(document.createTextNode(" ↗"));
        frag.append(link);
      });
      rows.push([albums.length > 1 ? "Albums" : "Album", frag]);
    }
    meta.replaceChildren(...rows.flatMap(([k, v]) => { const dt = document.createElement("dt"); dt.textContent = k; const dd = document.createElement("dd"); typeof v === "string" ? (dd.textContent = v) : dd.append(v); return [dt, dd]; }));
    meta.hidden = !rows.length;

    if (animate && hadCurrent) {
      animateInspector([coverChanged ? coverLink : null, excerpt, meta]);
    }
  }

  function inspectFirst({ animate = false } = {}) {
    if (!desktopQuery.matches || !isPinnedMode()) {
      dot.classList.remove("is-placed");
      return;
    }
    const first = page.querySelector(".archive-group:not(.is-sliced-out) .archive-item:not(.is-sliced-out)");
    if (first) {
      show(first, { animate });
      return;
    }
    current = null;
    panel.dataset.empty = "";
    for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
    placeDot();
  }

  const track = (e) => {
    lastPointer = { x: e.clientX, y: e.clientY };
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    while (trail.length > 2 && e.timeStamp - trail[1].t > 100) trail.shift();
  };
  const isAiming = () => {
    const from = trail[0], to = trail.at(-1);
    if (!current?.isConnected || !from || !column) return false;
    const edge = column.getBoundingClientRect();
    if (!edge.width || to.x <= from.x || from.x >= edge.left) return false;
    const reach = (to.x - from.x) / (edge.left - from.x), rise = to.y - from.y;
    return rise >= (Math.max(edge.top, 0) - from.y) * reach && rise <= (Math.min(edge.bottom, innerHeight) - from.y) * reach;
  };
  const aim = (item) => (item === current ? hold(null) : isAiming() ? hold(item) : show(item));

  const isAimingAtPreview = () => {
    const from = trail[0], to = trail.at(-1);
    if (!hoverItem || !preview?.matches(":popover-open") || preview.dataset.mode !== "hover" || !from || !to) return false;
    const box = preview.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const pad = 24;
    if (from.x < box.left && to.x > from.x) {
      const reach = (box.left - from.x) / (to.x - from.x);
      const hitY = from.y + (to.y - from.y) * reach;
      if (hitY >= box.top - pad && hitY <= box.bottom + pad) return true;
    }
    if (from.x > box.right && to.x < from.x) {
      const reach = (box.right - from.x) / (to.x - from.x);
      const hitY = from.y + (to.y - from.y) * reach;
      if (hitY >= box.top - pad && hitY <= box.bottom + pad) return true;
    }
    if (from.y < box.top && to.y > from.y) {
      const reach = (box.top - from.y) / (to.y - from.y);
      const hitX = from.x + (to.x - from.x) * reach;
      if (hitX >= box.left - pad && hitX <= box.right + pad) return true;
    }
    if (from.y > box.bottom && to.y < from.y) {
      const reach = (box.bottom - from.y) / (to.y - from.y);
      const hitX = from.x + (to.x - from.x) * reach;
      if (hitX >= box.left - pad && hitX <= box.right + pad) return true;
    }
    return false;
  };

  let hoverPending = null;
  const scheduleHoverOpen = (item) => {
    clearTimeout(hoverCloseTimer);
    hoverCloseTimer = 0;
    if (hoverItem === item && preview?.matches(":popover-open")) {
      clearTimeout(hoverOpenTimer);
      hoverOpenTimer = 0;
      hoverPending = null;
      return;
    }
    hoverPending = item;
    clearTimeout(hoverOpenTimer);
    const delay = isAimingAtPreview() ? 280 : 80;
    hoverOpenTimer = setTimeout(() => {
      hoverOpenTimer = 0;
      hoverPending = null;
      openPreview(item, "hover");
    }, delay);
  };
  const scheduleHoverClose = () => {
    clearTimeout(hoverOpenTimer);
    hoverOpenTimer = 0;
    hoverPending = null;
    if (!hoverItem) return;
    clearTimeout(hoverCloseTimer);
    const delay = isAimingAtPreview() ? 320 : 200;
    hoverCloseTimer = setTimeout(() => { hoverCloseTimer = 0; closePreview(); }, delay);
  };

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyInspectorMode(btn.dataset.archiveMode, { persist: true, animate: true });
    });
  });
  if (modeSwitch && typeof ResizeObserver === "function") {
    new ResizeObserver(() => syncModeThumb({ animate: false })).observe(modeSwitch);
  }

  preview?.querySelector("[data-archive-preview-close]")?.addEventListener("click", closePreview);
  pSwitch?.addEventListener("click", (e) => {
    e.stopPropagation();
    setPreviewPanel(preview?.dataset.panel === "meta" ? "excerpt" : "meta", { animate: true });
  });
  preview?.addEventListener("toggle", (e) => {
    if (e.newState !== "closed") return;
    clearTimeout(hoverOpenTimer);
    clearTimeout(hoverCloseTimer);
    hoverOpenTimer = hoverCloseTimer = 0;
    hoverPending = null;
    if (hoverItem && !isPinnedMode()) {
      for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
    }
    hoverItem = null;
    previewItem = null;
    preview.classList.remove("is-gliding");
  });
  preview?.addEventListener("pointerenter", () => {
    clearTimeout(hoverOpenTimer);
    clearTimeout(hoverCloseTimer);
    hoverOpenTimer = hoverCloseTimer = 0;
    hoverPending = null;
  }, { passive: true });
  preview?.addEventListener("pointerleave", () => { if (preview.dataset.mode === "hover") scheduleHoverClose(); }, { passive: true });

  // Mobile long-press on .archive-title opens preview without triggering browser callout/menu
  let lpTimer = 0, lpStart = null, lpActive = false, suppressClick = false, suppressTimer = 0, lastTouchAt = 0;
  const cancelLongPress = () => { clearTimeout(lpTimer); lpTimer = 0; lpStart = null; };
  const releaseLongPress = () => {
    cancelLongPress();
    if (!lpActive) return;
    lpActive = false;
    clearTimeout(suppressTimer);
    suppressTimer = setTimeout(() => { suppressClick = false; }, 450);
  };
  groups?.addEventListener("touchstart", (e) => {
    lastTouchAt = Date.now();
    if (e.touches.length !== 1) return cancelLongPress();
    const item = e.target.closest?.(".archive-item");
    if (!item || !e.target.closest?.(".archive-title")) return;
    const t = e.touches[0];
    lpStart = { x: t.clientX, y: t.clientY, item };
    clearTimeout(lpTimer);
    lpTimer = setTimeout(() => {
      lpTimer = 0;
      const targetItem = lpStart?.item;
      lpStart = null;
      if (!targetItem) return;
      lpActive = true;
      suppressClick = true;
      clearTimeout(suppressTimer);
      window.getSelection?.()?.removeAllRanges?.();
      navigator.vibrate?.(12);
      openPreview(targetItem, "polaroid");
    }, 420);
  }, { passive: true });
  groups?.addEventListener("touchmove", (e) => {
    if (!lpStart || e.touches.length !== 1) return cancelLongPress();
    const t = e.touches[0];
    if (Math.hypot(t.clientX - lpStart.x, t.clientY - lpStart.y) > 10) cancelLongPress();
  }, { passive: true });
  groups?.addEventListener("touchend", releaseLongPress, { passive: true });
  groups?.addEventListener("touchcancel", releaseLongPress, { passive: true });
  groups?.addEventListener("click", (e) => {
    if (!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClick = false;
    clearTimeout(suppressTimer);
  }, true);
  groups?.addEventListener("contextmenu", (e) => {
    if (!e.target.closest?.(".archive-title")) return;
    if (e.pointerType === "touch" || lpTimer || lpActive || suppressClick || Date.now() - lastTouchAt < 1500) {
      e.preventDefault();
    }
  });
  groups?.addEventListener("selectstart", (e) => {
    if ((lpTimer || lpActive) && e.target.closest?.(".archive-title")) e.preventDefault();
  });

  page.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch" || !desktopQuery.matches) return;
    track(e);
    const item = e.target.closest?.(".archive-item");
    if (!isPinnedMode()) {
      if (item && page.contains(item)) scheduleHoverOpen(item);
      else if (!preview?.contains(e.target)) scheduleHoverClose();
      return;
    }
    if (item && page.contains(item)) aim(item); else hold(null);
  });
  page.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || !desktopQuery.matches) return;
    track(e);
    if (isPinnedMode()) {
      if (pending) aim(pending);
      return;
    }
    if (hoverPending && !isAimingAtPreview()) {
      const next = hoverPending;
      hoverPending = null;
      clearTimeout(hoverOpenTimer);
      hoverOpenTimer = 0;
      openPreview(next, "hover");
    } else if (hoverCloseTimer && isAimingAtPreview()) {
      clearTimeout(hoverCloseTimer);
      hoverCloseTimer = setTimeout(() => { hoverCloseTimer = 0; closePreview(); }, 280);
    }
  }, { passive: true });
  page.addEventListener("pointerleave", () => { hold(null); scheduleHoverClose(); });
  page.addEventListener("focusin", (e) => { const item = e.target.closest?.(".archive-item"); if (item && isPinnedMode()) show(item); });
  page.addEventListener("gnix:archive-sliced", () => {
    hold(null);
    closePreview();
    if (isPinnedMode() && (!current || !current.isConnected || current.classList.contains("is-sliced-out") || current.closest(".is-sliced-out"))) {
      current = null;
      inspectFirst();
    }
    requestAnimationFrame(placeDot);
  });
  // Dismiss open preview on outside tap/click without click-through.
  let previewDismissId = null;
  let blockPreviewClick = false;
  let blockPreviewTimer = 0;
  document.addEventListener("pointerdown", (e) => {
    if (!preview?.matches(":popover-open")) return;
    if (pCard ? pCard.contains(e.target) : preview.contains(e.target)) return;
    if (preview.dataset.mode === "hover" && e.target.closest?.(".archive-title")) return;
    previewDismissId = e.pointerId;
    blockPreviewClick = true;
    clearTimeout(blockPreviewTimer);
    if (e.pointerType !== "touch") e.preventDefault();
    e.stopPropagation();
    closePreview();
  }, { capture: true });
  const endPreviewDismiss = (e) => {
    if (previewDismissId === null || e.pointerId !== previewDismissId) return;
    previewDismissId = null;
    clearTimeout(blockPreviewTimer);
    blockPreviewTimer = setTimeout(() => { blockPreviewClick = false; }, 320);
  };
  document.addEventListener("pointerup", endPreviewDismiss, { capture: true, passive: true });
  document.addEventListener("pointercancel", endPreviewDismiss, { capture: true, passive: true });
  document.addEventListener("click", (e) => {
    if (!blockPreviewClick) return;
    blockPreviewClick = false;
    clearTimeout(blockPreviewTimer);
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });

  window.addEventListener("scroll", () => {
    if (!preview?.matches(":popover-open")) return;
    if (preview.dataset.mode === "hover" || Math.abs(window.scrollY - previewOpenScrollY) > 6) closePreview();
  }, { passive: true });
  window.addEventListener("wheel", (e) => {
    if (!preview?.matches(":popover-open")) return;
    if (pCard?.contains(e.target)) return;
    if (Math.abs(e.deltaY) > 4 || Math.abs(e.deltaX) > 4) closePreview();
  }, { passive: true });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && hoverItem && preview?.dataset.mode === "hover" && preview.matches(":popover-open")) closePreview();
  });
  window.addEventListener("resize", () => {
    syncModeThumb({ animate: false });
    if (hoverItem && preview?.dataset.mode === "hover" && preview.matches(":popover-open")) positionHoverPreview(hoverItem, { glide: false });
    if (!current && desktopQuery.matches && isPinnedMode()) inspectFirst();
    else placeDot();
  }, { passive: true });
  window.addEventListener("gnix:article-font-settings-change", placeDot);
  document.fonts?.ready.then(() => { syncModeThumb({ animate: false }); placeDot(); }).catch(() => {});

  let savedMode = "hover";
  try { savedMode = localStorage.getItem(INSPECTOR_MODE_KEY) || "hover"; } catch {}
  applyInspectorMode(savedMode, { animate: false });
}

function initArchiveBreadcrumb() {
  const page = document.querySelector(".archive-page");
  const hero = page?.querySelector(".archive-hero");
  const breadcrumb = getNavbarBreadcrumb();
  const groups = page ? [...page.querySelectorAll(".archive-group")] : [];
  if (!page || !hero || !breadcrumb || !groups.length) return;
  let frame = 0;
  const update = () => {
    frame = 0;
    if (hero.getBoundingClientRect().bottom > 80) return breadcrumb.setLabel(null);
    const line = Math.min(180, innerHeight * 0.25);
    let cur = "";
    for (const g of groups) {
      if (g.classList.contains("is-sliced-out")) continue;
      if (!cur || g.getBoundingClientRect().top <= line) {
        const t = g.querySelector(".archive-folio__title")?.textContent?.trim() || "";
        const y = page.dataset.year === "all" ? g.querySelector(".archive-folio__year")?.textContent?.trim() || "" : "";
        if (t) cur = `${t.charAt(0).toUpperCase() + t.slice(1)}${y ? ` ${y}` : ""}`;
      }
    }
    breadcrumb.setLabel(cur || null);
  };
  window.addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
  page.addEventListener("gnix:archive-sliced", () => requestAnimationFrame(update));
}

function initArchiveTopicPicker() {
  const picker = document.getElementById("archive-topic-picker");
  if (!picker) return;
  const triggers = [...document.querySelectorAll('[aria-controls="archive-topic-picker"]')];
  const input = picker.querySelector("[data-topic-search]");
  const clearBtn = picker.querySelector("[data-topic-clear]");
  const tally = picker.querySelector("[data-topic-tally]");
  const totalCount = tally?.dataset.total || tally?.textContent?.trim() || "";
  const body = picker.querySelector(".archive-topic-picker__body");
  const items = [...picker.querySelectorAll("[data-topic-item]")];
  const groups = [...picker.querySelectorAll("[data-topic-group]")];
  const empty = picker.querySelector("[data-topic-empty]");
  const inertBg = new Set();
  let lastTrigger = null;

  const syncTriggers = (open) => {
    triggers.forEach((t) => t.setAttribute("aria-expanded", String(open)));
  };

  triggers.forEach((t) => {
    t.addEventListener("click", () => { lastTrigger = t; });
  });

  const applyFilter = (raw = "") => {
    const q = raw.trim().toLowerCase();
    picker.dataset.filtering = q ? "true" : "false";
    if (clearBtn) clearBtn.hidden = !q;
    let visibleTotal = 0;
    let firstMatch = null;
    for (const item of items) {
      const match = !q || (item.dataset.topicName || "").includes(q);
      item.hidden = !match;
      delete item.dataset.topicFirst;
      if (match) {
        visibleTotal++;
        if (q && !firstMatch) firstMatch = item;
      }
    }
    if (firstMatch) firstMatch.dataset.topicFirst = "";
    for (const group of groups) {
      const visibleInGroup = group.querySelectorAll("[data-topic-item]:not([hidden])").length;
      group.hidden = visibleInGroup === 0;
      const countEl = group.querySelector("[data-topic-group-count]");
      if (countEl) countEl.textContent = String(visibleInGroup).padStart(2, "0");
    }
    if (tally && totalCount) tally.textContent = q ? `${visibleTotal} / ${totalCount}` : totalCount;
    if (empty) empty.hidden = visibleTotal > 0;
  };

  const setBackgroundInert = (active) => {
    if (active) {
      for (let node = picker; node && node !== document.body; node = node.parentElement) {
        const parent = node.parentElement;
        if (!parent) break;
        for (const sibling of parent.children) {
          if (sibling === node || sibling.inert || sibling.matches("script, style, link")) continue;
          inertBg.add(sibling);
          sibling.inert = true;
        }
      }
    } else {
      for (const el of inertBg) el.inert = false;
      inertBg.clear();
    }
  };

  picker.addEventListener("beforetoggle", (e) => {
    const open = e.newState === "open";
    syncTriggers(open);
    if (open) {
      document.getElementById("archive-preview-popover")?.hidePopover?.();
      document.getElementById("archive-year-picker")?.hidePopover?.();
      picker.setAttribute("aria-modal", "true");
      setBackgroundInert(true);
    } else {
      setBackgroundInert(false);
      picker.removeAttribute("aria-modal");
      if (picker.contains(document.activeElement)) {
        (lastTrigger || triggers[0])?.focus({ preventScroll: true });
      }
    }
  });

  picker.addEventListener("toggle", (e) => {
    const open = e.newState === "open";
    syncTriggers(open);
    if (open) {
      if (body) body.scrollTop = 0;
      if (input) {
        input.value = "";
        applyFilter("");
        if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
          requestAnimationFrame(() => input.focus({ preventScroll: true }));
        } else {
          picker.focus({ preventScroll: true });
        }
      }
    } else if (input && input.value) {
      input.value = "";
      applyFilter("");
    }
  });

  input?.addEventListener("input", () => applyFilter(input.value));
  clearBtn?.addEventListener("click", () => {
    if (!input) return;
    input.value = "";
    applyFilter("");
    input.focus({ preventScroll: true });
  });

  picker.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      const focusable = [...picker.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])')]
        .filter((el) => !el.hidden && !el.closest("[hidden]") && el.tabIndex >= 0 && el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (!first) {
        e.preventDefault();
        picker.focus({ preventScroll: true });
      } else if (e.shiftKey && (document.activeElement === first || document.activeElement === picker)) {
        e.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus({ preventScroll: true });
      }
      return;
    }

    if (document.activeElement === input) {
      if (e.key === "Enter") {
        const first = picker.querySelector("[data-topic-item]:not([hidden])");
        if (first?.href) {
          e.preventDefault();
          location.assign(first.href);
        }
      } else if (e.key === "ArrowDown") {
        const first = picker.querySelector("[data-topic-item]:not([hidden])");
        if (first) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      } else if (e.key === "Escape" && input.value) {
        e.preventDefault();
        e.stopPropagation();
        input.value = "";
        applyFilter("");
      }
      return;
    }

    const activeTopic = document.activeElement?.closest?.("[data-topic-item]");
    if (activeTopic && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const visible = items.filter((el) => !el.hidden && !el.closest("[hidden]"));
      const idx = visible.indexOf(activeTopic);
      if (idx === -1) return;
      e.preventDefault();
      if (e.key === "ArrowDown") {
        visible[(idx + 1) % visible.length]?.focus({ preventScroll: true });
      } else if (idx === 0 && input) {
        input.focus({ preventScroll: true });
      } else {
        visible[(idx - 1 + visible.length) % visible.length]?.focus({ preventScroll: true });
      }
    }
  });

  syncTriggers(picker.matches(":popover-open"));
}

runWhenActivated(() => { initArchiveYears(); initArchiveTopicPicker(); initArchiveInspector(); initArchiveGarden(); initArchiveBreadcrumb(); });
