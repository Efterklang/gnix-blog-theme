import { decryptJson, forgetPasswords, GARDEN_PASSWORD_KEY, readStoredPassword, storePassword } from "./crypto.js";
import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";

const GARDEN_CLICKS = 3;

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
    if (lockBtn) lockBtn.hidden = !next;
  };

  const setView = (view) => {
    if (page.dataset.view === view) return;
    page.dataset.view = view;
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
      a.className = "archive-title text-base";
      a.href = post.url;
      const text = document.createElement("span");
      text.className = "archive-title__text";
      text.textContent = post.title;
      const time = document.createElement("time");
      time.className = "archive-title__date text-xs";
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

function initArchivePreview() {
  const page = document.querySelector(".archive-page");
  const groups = page?.querySelector(".archive-groups");
  const preview = document.getElementById("archive-preview-popover");
  if (!page || !groups || !preview || typeof preview.showPopover !== "function") return;

  const bleedSlots = [...preview.querySelectorAll("[data-bleed-slot]")];
  const pCounter = preview.querySelector("[data-preview-counter]");
  const pStage = preview.querySelector("[data-preview-stage]");
  const pContent = preview.querySelector("[data-preview-content]");
  const pCoverLink = preview.querySelector("[data-cover-wrap]");
  const pFigure = preview.querySelector(".archive-preview__cover");
  const pLqip = preview.querySelector(".archive-preview__lqip");
  const pImg = preview.querySelector(".archive-preview__img");
  const pDate = preview.querySelector(".archive-preview__date");
  const pReadSep = preview.querySelector("[data-read-sep]");
  const pRead = preview.querySelector(".archive-preview__read");
  const pTitleLink = preview.querySelector(".archive-preview__title-link");
  const pExcerpt = preview.querySelector(".archive-preview__excerpt");
  const pMeta = preview.querySelector(".archive-preview__meta");
  const pFoot = preview.querySelector(".archive-preview__foot");
  const pNav = preview.querySelector(".archive-preview__nav");
  const pPrev = preview.querySelector("[data-preview-prev]");
  const pPrevLabel = preview.querySelector("[data-preview-prev-label]");
  const pNext = preview.querySelector("[data-preview-next]");
  const pNextLabel = preview.querySelector("[data-preview-next-label]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const inertBg = new Set();
  const warmedCovers = new Set();

  let activeItem = null;
  let coverToken = 0;
  let bleedSlotIndex = 0;
  let currentBleedSrc = "";
  let swapAnim = null;
  let shouldRestoreFocus = false;

  const getVisibleItems = () => [...groups.querySelectorAll(".archive-group:not(.is-sliced-out) .archive-item:not(.is-sliced-out)")];
  const getItemTitle = (item) => item?.querySelector(".archive-title__text")?.textContent?.trim() || "";
  const cssUrl = (src) => (src ? `url("${String(src).replace(/["\\]/g, "\\$&")}")` : "none");
  const toArticleContentHref = (href) => {
    if (!href) return "";
    try {
      const url = new URL(href, location.href);
      if (url.origin !== location.origin || url.hash) return href;
      return `${href}#article-content`;
    } catch {
      return href;
    }
  };

  function warmCover(item) {
    const src = item?.dataset?.cover;
    if (!src || warmedCovers.has(src) || navigator.connection?.saveData) return;
    warmedCovers.add(src);
    const img = new Image();
    img.decoding = "async";
    img.src = src;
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

  function setBleed(src, { soft = false, immediate = false } = {}) {
    if (!bleedSlots.length) return;
    const nextSrc = src || "";
    if (!nextSrc) {
      currentBleedSrc = "";
      for (const slot of bleedSlots) slot.classList.remove("is-active");
      return;
    }
    const cur = bleedSlots[bleedSlotIndex];
    if (nextSrc === currentBleedSrc && cur?.classList.contains("is-active")) return;
    currentBleedSrc = nextSrc;

    const nextIndex = bleedSlots.length > 1 ? 1 - bleedSlotIndex : 0;
    const incoming = bleedSlots[nextIndex];
    const outgoing = bleedSlots[bleedSlotIndex];

    incoming.style.backgroundImage = cssUrl(nextSrc);
    if (soft) incoming.dataset.soft = "";
    else delete incoming.dataset.soft;

    if (immediate || reducedMotion.matches) {
      incoming.style.transition = "none";
      if (outgoing && outgoing !== incoming) {
        outgoing.style.transition = "none";
        outgoing.classList.remove("is-active");
      }
      incoming.classList.add("is-active");
      requestAnimationFrame(() => requestAnimationFrame(() => {
        incoming.style.transition = "";
        if (outgoing) outgoing.style.transition = "";
      }));
    } else {
      incoming.classList.add("is-active");
      if (outgoing && outgoing !== incoming) outgoing.classList.remove("is-active");
    }
    bleedSlotIndex = nextIndex;
  }

  function syncActiveRow(item) {
    if (activeItem && activeItem !== item) delete activeItem.dataset.previewActive;
    if (item) item.dataset.previewActive = "";
  }

  function setBackgroundInert(active) {
    if (active) {
      for (let node = preview; node && node !== document.body; node = node.parentElement) {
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
  }

  function populate(item, { direction = 0, immediate = false } = {}) {
    if (!item) return;
    swapAnim?.cancel();
    swapAnim = null;

    syncActiveRow(item);
    activeItem = item;

    const visible = getVisibleItems();
    const idx = visible.indexOf(item);
    const total = visible.length;
    const digits = Math.max(2, String(total).length);
    if (pCounter) {
      pCounter.textContent = idx >= 0 ? `${String(idx + 1).padStart(digits, "0")} / ${String(total).padStart(digits, "0")}` : "";
    }

    const prevItem = idx > 0 ? visible[idx - 1] : null;
    const nextItem = idx >= 0 && idx < total - 1 ? visible[idx + 1] : null;
    if (pFoot) pFoot.hidden = total <= 1;
    if (pNav) pNav.hidden = total <= 1;
    if (pPrev) {
      pPrev.disabled = !prevItem;
      const label = getItemTitle(prevItem);
      if (pPrevLabel) pPrevLabel.textContent = label;
      pPrev.setAttribute("aria-label", label ? `Previous: ${label}` : "Previous writing");
    }
    if (pNext) {
      pNext.disabled = !nextItem;
      const label = getItemTitle(nextItem);
      if (pNextLabel) pNextLabel.textContent = label;
      pNext.setAttribute("aria-label", label ? `Next: ${label}` : "Next writing");
    }

    const itemLink = item.querySelector(".archive-title");
    const href = itemLink?.getAttribute("href") || "";
    const readHref = toArticleContentHref(href);
    const text = getItemTitle(item);
    const cover = item.dataset.cover || "";
    const bleed = item.dataset.bleed || cover;
    const bleedSoft = item.hasAttribute("data-bleed-soft");
    const token = ++coverToken;

    if (cover && pImg && pFigure && pCoverLink) {
      pCoverLink.href = readHref;
      pCoverLink.setAttribute("aria-label", text);
      pImg.alt = text;
      const lqipSrc = bleed && bleed !== cover ? bleed : "";
      if (pLqip) {
        if (lqipSrc) {
          if (pLqip.getAttribute("src") !== lqipSrc) pLqip.src = lqipSrc;
          pLqip.hidden = false;
        } else {
          pLqip.hidden = true;
          pLqip.removeAttribute("src");
        }
      }
      setBleed(bleed, { soft: bleedSoft, immediate });

      if (pImg.getAttribute("src") !== cover) {
        pFigure.classList.remove("is-instant");
        pFigure.classList.add("is-loading");
        const reveal = () => {
          if (token !== coverToken) return;
          requestAnimationFrame(() => {
            if (token !== coverToken) return;
            pFigure.classList.remove("is-loading");
          });
        };
        pImg.onload = () => {
          if (typeof pImg.decode === "function") pImg.decode().then(reveal, reveal);
          else reveal();
        };
        pImg.onerror = () => {
          if (token !== coverToken) return;
          pCoverLink.hidden = true;
          if (pLqip) {
            pLqip.hidden = true;
            pLqip.removeAttribute("src");
          }
          preview.dataset.hasCover = "false";
          setBleed(null, { immediate: true });
        };
        pImg.src = cover;
        if (pImg.complete && pImg.naturalWidth > 0) {
          pImg.onload = null;
          pFigure.classList.add("is-instant");
          pFigure.classList.remove("is-loading");
        }
      } else {
        pFigure.classList.add("is-instant");
        pFigure.classList.remove("is-loading");
      }
      pCoverLink.hidden = false;
      preview.dataset.hasCover = "true";
    } else if (pCoverLink) {
      pCoverLink.hidden = true;
      if (pLqip) {
        pLqip.hidden = true;
        pLqip.removeAttribute("src");
      }
      preview.dataset.hasCover = "false";
      setBleed(null, { immediate });
    }

    if (pTitleLink) {
      pTitleLink.textContent = text;
      pTitleLink.href = readHref;
    }

    const data = item.querySelector(".archive-item__data");
    const body = data?.querySelector(".archive-item__excerpt");
    pExcerpt?.replaceChildren(...(body ? [body.cloneNode(true)] : []));

    const read = data?.querySelector(".archive-item__read")?.textContent?.trim() || "";
    const parts = getItemDateParts(item);
    if (pDate) {
      pDate.textContent = parts.fullDate;
      if (parts.datetime) pDate.dateTime = parts.datetime;
      else pDate.removeAttribute("datetime");
    }
    if (pRead) {
      pRead.textContent = read;
      pRead.hidden = !read;
    }
    if (pReadSep) pReadSep.hidden = !(parts.fullDate && read);

    const tags = data ? [...data.querySelectorAll("a.archive-item__tag[href]")] : [];
    const albums = data ? [...data.querySelectorAll("a.archive-item__album[href]")] : [];
    const metaNodes = [];
    if (tags.length) {
      const group = document.createElement("div");
      group.className = "archive-preview__meta-group";
      const dt = document.createElement("dt");
      dt.className = "text-xs";
      dt.textContent = "Tags";
      const dd = document.createElement("dd");
      dd.className = "archive-preview__tags";
      tags.forEach((tag) => {
        const link = tag.cloneNode(true);
        link.className = "archive-preview__tag text-xs";
        dd.append(link);
      });
      group.append(dt, dd);
      metaNodes.push(group);
    }
    if (albums.length) {
      const group = document.createElement("div");
      group.className = "archive-preview__meta-group";
      const dt = document.createElement("dt");
      dt.className = "text-xs";
      dt.textContent = albums.length > 1 ? "Albums" : "Album";
      const dd = document.createElement("dd");
      dd.className = "archive-preview__albums";
      albums.forEach((album) => {
        const link = document.createElement("a");
        link.className = "archive-preview__album text-xs";
        link.href = album.getAttribute("href") || "";
        const label = document.createElement("span");
        label.textContent = album.textContent.trim();
        const arrow = document.createElement("span");
        arrow.className = "archive-preview__album-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";
        link.append(label, arrow);
        dd.append(link);
      });
      group.append(dt, dd);
      metaNodes.push(group);
    }
    const hasMeta = metaNodes.length > 0;
    if (pMeta) {
      pMeta.replaceChildren(...metaNodes);
      pMeta.hidden = !hasMeta;
    }
    preview.dataset.hasMeta = String(hasMeta);
    if (pStage) pStage.scrollTop = 0;

    if (direction && pContent && !reducedMotion.matches && typeof pContent.animate === "function") {
      const shift = direction > 0 ? 16 : -16;
      swapAnim = pContent.animate(
        [
          { opacity: 0.01, transform: `translate3d(${shift}px, 0, 0)` },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }

    warmCover(nextItem);
    warmCover(prevItem);
  }

  function step(delta) {
    const visible = getVisibleItems();
    const idx = visible.indexOf(activeItem);
    const target = idx >= 0 ? visible[idx + delta] : null;
    if (target) populate(target, { direction: delta, immediate: false });
  }

  function openPreview(item) {
    if (!item) return;
    const alreadyOpen = preview.matches(":popover-open");
    populate(item, { direction: 0, immediate: !alreadyOpen });
    if (!alreadyOpen) preview.showPopover();
  }

  groups.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest?.("a.archive-title");
    const item = link?.closest?.(".archive-item");
    if (!link || !item || !groups.contains(item)) return;
    e.preventDefault();
    openPreview(item);
  });

  pPrev?.addEventListener("click", () => step(-1));
  pNext?.addEventListener("click", () => step(1));

  preview.addEventListener("click", (e) => {
    if (e.target.closest?.("a[href]")) {
      setBackgroundInert(false);
      return;
    }
    if (e.target.closest?.("[data-preview-content], .archive-preview__nav")) return;
    preview.hidePopover();
  });

  // Mobile horizontal swipe on the stage to step between writings
  let swipeStart = null;
  pStage?.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { swipeStart = null; return; }
    const t = e.touches[0];
    swipeStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  pStage?.addEventListener("touchend", (e) => {
    if (!swipeStart || e.changedTouches.length !== 1) { swipeStart = null; return; }
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStart.x;
    const dy = t.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      step(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  pStage?.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });

  preview.addEventListener("beforetoggle", (e) => {
    const open = e.newState === "open";
    if (open) {
      shouldRestoreFocus = false;
      document.getElementById("archive-topic-picker")?.hidePopover?.();
      document.getElementById("archive-year-picker")?.hidePopover?.();
      preview.setAttribute("aria-modal", "true");
    } else {
      shouldRestoreFocus = preview.contains(document.activeElement);
      swapAnim?.cancel();
      swapAnim = null;
      preview.removeAttribute("aria-modal");
    }
  });

  preview.addEventListener("toggle", (e) => {
    if (e.newState === "open") {
      setBackgroundInert(true);
      preview.focus({ preventScroll: true });
    } else {
      setBackgroundInert(false);
      const restore = activeItem?.querySelector(".archive-title");
      syncActiveRow(null);
      if (shouldRestoreFocus || preview.contains(document.activeElement)) {
        restore?.focus({ preventScroll: true });
      }
      shouldRestoreFocus = false;
      activeItem = null;
    }
  });

  preview.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      const focusable = [...preview.querySelectorAll('a[href], button:not([disabled])')]
        .filter((el) => !el.hidden && !el.closest("[hidden]") && el.tabIndex >= 0 && el.getClientRects().length);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first) {
        e.preventDefault();
        preview.focus({ preventScroll: true });
      } else if (e.shiftKey && (document.activeElement === first || document.activeElement === preview)) {
        e.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus({ preventScroll: true });
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowRight" || e.key === "j") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft" || e.key === "k") {
      e.preventDefault();
      step(-1);
    }
  });

  page.addEventListener("gnix:archive-sliced", () => {
    if (preview.matches(":popover-open")) preview.hidePopover();
  });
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

runWhenActivated(() => { initArchiveYears(); initArchiveTopicPicker(); initArchivePreview(); initArchiveGarden(); initArchiveBreadcrumb(); });
