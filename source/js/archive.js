import { decryptJson, forgetPasswords, GARDEN_PASSWORD_KEY, readStoredPassword, storePassword } from "./crypto.js";
import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";
import { createArchivePreviewMotion } from "./archive-preview-motion.js";

const GARDEN_CLICKS = 3;

function initArchiveYears() {
  const page = document.querySelector(".archive-page");
  const button = page?.querySelector(".archive-year");
  const groups = page ? [...page.querySelectorAll(".archive-group[data-years]")].map((group) => ({
    group, items: [...group.querySelectorAll(".archive-item")], badge: group.querySelector(".archive-folio__count"),
  })) : [];
  if (!button || !groups.length) return;
  const picker = document.getElementById("archive-year-picker");
  const options = picker ? [...picker.querySelectorAll("[data-year-option]")] : [];
  const optionFor = new Map(options.map((option) => [option.dataset.yearOption, option]));
  const value = button.querySelector(".archive-year__value");
  const countEl = page.querySelector("[data-archive-count]");
  const wordEl = page.querySelector("[data-archive-count-word]");
  const groupsBox = page.querySelector(".archive-groups");
  const counts = new Map((button.dataset.yearCounts || "").split(" ").filter(Boolean).map((entry) => entry.split(":")));
  const totalCount = button.dataset.totalCount || String([...counts.values()].reduce((sum, count) => sum + Number(count), 0));
  const years = [...counts.keys()].sort((a, b) => Number(b) - Number(a));
  const thisYear = String(new Date().getFullYear());
  const defaultYear = years.includes(thisYear) ? thisYear : years[0];
  const allLabel = optionFor.get("all")?.querySelector(".archive-year-picker__label")?.textContent || "All";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const inertBg = new Set();
  let active = null;
  let restoreFocus = false;
  let sliceAnimation = null;

  const isValidSelection = (year) => year === "all" || years.includes(year);
  const closePicker = () => { if (picker?.matches(":popover-open")) picker.hidePopover(); };

  function focusOption(option) {
    if (!option) return;
    for (const item of options) item.tabIndex = item === option ? 0 : -1;
    option.focus({ preventScroll: true });
  }

  function setBackgroundInert(open) {
    if (open) {
      for (let node = picker; node && node !== document.body; node = node.parentElement) {
        for (const sibling of node.parentElement?.children || []) {
          if (sibling === node || sibling.inert || sibling.matches("script, style, link")) continue;
          inertBg.add(sibling);
          sibling.inert = true;
        }
      }
    } else {
      for (const element of inertBg) element.inert = false;
      inertBg.clear();
    }
  }

  function slice(year, { animate = false, push = false } = {}) {
    if (year === active || !isValidSelection(year)) return;
    sliceAnimation?.cancel();
    active = year;
    page.dataset.year = year;
    for (const { group, items, badge } of groups) {
      let visibleCount = 0;
      for (const item of items) {
        const match = year === "all" || item.dataset.year === year;
        item.classList.toggle("is-sliced-out", !match);
        if (match) visibleCount++;
      }
      group.classList.toggle("is-sliced-out", visibleCount === 0);
      if (badge) badge.textContent = String(visibleCount).padStart(2, "0");
    }
    for (const option of options) {
      const selected = option.dataset.yearOption === year;
      option.setAttribute("aria-selected", String(selected));
      option.tabIndex = selected ? 0 : -1;
    }
    if (value) value.textContent = year === "all" ? allLabel : `’${year.slice(-2)}`;
    button.setAttribute("aria-label", `${year === "all" ? allLabel : year} ${button.dataset.switchLabel || ""}`.trim());
    const count = year === "all" ? totalCount : counts.get(year);
    if (countEl) countEl.textContent = count;
    if (wordEl) wordEl.textContent = count === "1" ? "writing" : "writings";
    page.dispatchEvent(new CustomEvent("gnix:archive-sliced"));
    if (push) {
      const url = new URL(location.href);
      url.searchParams.set("year", year);
      history.pushState({ year }, "", url);
    }
    // Filter immediately. A delayed DOM swap can otherwise outrun Back/Forward
    // and leave the visible posts disagreeing with the address bar.
    if (animate && !reducedMotion.matches && groupsBox?.animate) {
      const easing = getComputedStyle(page).getPropertyValue("--ease-out").trim();
      sliceAnimation = groupsBox.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 150, easing });
      sliceAnimation.finished.catch(() => {});
    }
  }

  if (picker && typeof picker.showPopover === "function") {
    button.addEventListener("click", (event) => {
      if (picker.matches(":popover-open")) { closePicker(); return; }
      picker.dataset.input = event.detail === 0 ? "keyboard" : "pointer";
      picker.showPopover();
    });
    picker.addEventListener("beforetoggle", (event) => {
      const open = event.newState === "open";
      button.setAttribute("aria-expanded", String(open));
      if (open) {
        restoreFocus = false;
        document.getElementById("archive-topic-picker")?.hidePopover?.();
        document.getElementById("archive-preview-popover")?.hidePopover?.();
        picker.setAttribute("aria-modal", "true");
      } else {
        restoreFocus = picker.contains(document.activeElement);
        setBackgroundInert(false);
        picker.removeAttribute("aria-modal");
      }
    });
    picker.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      button.setAttribute("aria-expanded", String(open));
      if (open) {
        setBackgroundInert(true);
        focusOption(optionFor.get(active) || options[0]);
      } else {
        setBackgroundInert(false);
        const anotherPicker = document.querySelector(".archive-topic-picker:popover-open, .archive-preview:popover-open");
        if (restoreFocus && !anotherPicker) button.focus({ preventScroll: true });
        restoreFocus = false;
      }
    });
    picker.addEventListener("click", (event) => {
      const target = event.target.closest?.("[data-year-option]");
      if (target) {
        closePicker();
        slice(target.dataset.yearOption, { animate: event.detail !== 0, push: true });
      } else if (event.target === picker || event.target.closest?.("[data-year-close]")) closePicker();
    });
    picker.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePicker();
        return;
      }
      if (event.key === "Tab") {
        const focusable = [...picker.querySelectorAll("button:not([disabled])")].filter((element) => element.tabIndex >= 0 && element.getClientRects().length);
        const first = focusable[0], last = focusable.at(-1);
        if (event.shiftKey && (document.activeElement === first || document.activeElement === picker)) { event.preventDefault(); last?.focus({ preventScroll: true }); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus({ preventScroll: true }); }
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || !options.length) return;
      const focused = options.indexOf(document.activeElement);
      const index = focused < 0 ? Math.max(0, options.indexOf(optionFor.get(active))) : focused;
      if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
        event.preventDefault();
        focusOption(options[(index + 1 + options.length) % options.length]);
      } else if (event.key === "ArrowUp" || event.key === "ArrowRight") {
        event.preventDefault();
        focusOption(options[(index - 1 + options.length) % options.length]);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        focusOption(event.key === "Home" ? options[0] : options.at(-1));
      }
    });
  } else {
    const selections = [...years, "all"];
    button.addEventListener("click", (event) => slice(selections[(selections.indexOf(active) + 1) % selections.length], { animate: event.detail !== 0, push: true }));
  }

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) sliceAnimation?.cancel();
  });
  window.addEventListener("popstate", () => {
    closePicker();
    const year = new URLSearchParams(location.search).get("year");
    slice(isValidSelection(year) ? year : defaultYear);
  });
  const requested = new URLSearchParams(location.search).get("year");
  slice(isValidSelection(requested) ? requested : defaultYear);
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
  const liveRefs = getPaneRefs(pContent);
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
      const instant = immediate || reducedMotion.matches;
      for (const slot of bleedSlots) {
        if (instant) slot.style.transition = "none";
        slot.classList.remove("is-active");
      }
      if (instant) requestAnimationFrame(() => requestAnimationFrame(() => {
        for (const slot of bleedSlots) slot.style.transition = "";
      }));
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

  function getPaneRefs(pane) {
    return {
      pCoverLink: pane.querySelector("[data-cover-wrap]"), pFigure: pane.querySelector(".archive-preview__cover"),
      pLqip: pane.querySelector(".archive-preview__lqip"), pImg: pane.querySelector(".archive-preview__img"),
      pDate: pane.querySelector(".archive-preview__date"), pReadSep: pane.querySelector("[data-read-sep]"),
      pRead: pane.querySelector(".archive-preview__read"), pTitleLink: pane.querySelector(".archive-preview__title-link"),
      pExcerpt: pane.querySelector(".archive-preview__excerpt"), pMeta: pane.querySelector(".archive-preview__meta"),
    };
  }

  function getNeighbor(delta) {
    const visible = getVisibleItems();
    const index = visible.indexOf(activeItem);
    return index >= 0 ? visible[index + delta] : null;
  }

  const motion = createArchivePreviewMotion({
    preview, stage: pStage, content: pContent, reducedMotion, getNeighbor,
    makePane(item) {
      const pane = pContent.cloneNode(true);
      pane.style.cssText = "";
      pane.querySelectorAll(".archive-preview__cover-link, .archive-preview__copy, .archive-preview__meta").forEach((element) => element.style.removeProperty("transform"));
      renderPane(item, pane, { ghost: true, immediate: true });
      return pane;
    },
    commit: (item, options) => populate(item, options),
  });

  function populate(item, { immediate = false } = {}) {
    if (!item) return;
    const hadFocus = preview.contains(document.activeElement);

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

    renderPane(item, pContent, { immediate });
    if (pStage) pStage.scrollTop = 0;
    if (hadFocus && !preview.contains(document.activeElement)) preview.focus({ preventScroll: true });
    warmCover(nextItem);
    warmCover(prevItem);
  }

  function renderPane(item, pane, { immediate = false, ghost = false } = {}) {
    const { pCoverLink, pFigure, pLqip, pImg, pDate, pReadSep, pRead, pTitleLink, pExcerpt, pMeta } = pane === pContent ? liveRefs : getPaneRefs(pane);
    const itemLink = item.querySelector(".archive-title");
    const href = itemLink?.getAttribute("href") || "";
    const readHref = toArticleContentHref(href);
    const text = getItemTitle(item);
    const cover = item.dataset.cover || "";
    const bleed = item.dataset.bleed || cover;
    const bleedSoft = item.hasAttribute("data-bleed-soft");
    const token = ghost ? 0 : ++coverToken;
    const isCurrent = () => ghost ? pane.isConnected : token === coverToken;

    if (cover && pImg && pFigure && pCoverLink) {
      pImg.fetchPriority = ghost ? "low" : "high";
      pImg.hidden = false;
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
      if (!ghost) setBleed(bleed, { soft: bleedSoft, immediate });

      if (pImg.getAttribute("src") !== cover) {
        pFigure.classList.remove("is-instant");
        pFigure.classList.add("is-loading");
        const reveal = () => {
          if (!isCurrent()) return;
          requestAnimationFrame(() => {
            if (!isCurrent()) return;
            pFigure.classList.remove("is-loading");
          });
        };
        pImg.onload = () => {
          if (typeof pImg.decode === "function") pImg.decode().then(reveal, reveal);
          else reveal();
        };
        pImg.onerror = () => {
          if (!isCurrent()) return;
          if (ghost) {
            pImg.hidden = true;
            pFigure.classList.remove("is-loading");
            return;
          }
          pCoverLink.hidden = true;
          if (pLqip) {
            pLqip.hidden = true;
            pLqip.removeAttribute("src");
          }
          preview.dataset.hasCover = "false";
          pane.dataset.hasCover = "false";
          motion.reset();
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
      pane.dataset.hasCover = "true";
    } else if (pCoverLink) {
      pCoverLink.hidden = true;
      if (pLqip) {
        pLqip.hidden = true;
        pLqip.removeAttribute("src");
      }
      pane.dataset.hasCover = "false";
      if (!ghost) setBleed(null, { immediate });
    }
    if (!ghost) preview.dataset.hasCover = pane.dataset.hasCover;

    if (pTitleLink) {
      pTitleLink.textContent = text;
      pTitleLink.href = readHref;
    }

    const data = item.querySelector(".archive-item__data");
    const body = data?.querySelector(".archive-item__excerpt")?.cloneNode(true);
    if (ghost) body?.querySelectorAll("img, video, iframe, figure, pre").forEach((element) => element.remove());
    pExcerpt?.replaceChildren(...(body ? [body] : []));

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
    pane.dataset.hasMeta = String(hasMeta);
    if (!ghost) preview.dataset.hasMeta = String(hasMeta);
  }

  function step(delta, { animate = true } = {}) {
    const target = getNeighbor(delta);
    if (!target) return false;
    if (animate && !reducedMotion.matches) motion.navigate(target, delta);
    else {
      motion.reset();
      populate(target, { immediate: true });
    }
    return true;
  }

  function openPreview(item) {
    if (!item) return;
    const alreadyOpen = preview.matches(":popover-open");
    motion.reset();
    populate(item, { immediate: !alreadyOpen });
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

  pPrev?.addEventListener("click", (event) => step(-1, { animate: event.detail !== 0 }));
  pNext?.addEventListener("click", (event) => step(1, { animate: event.detail !== 0 }));

  preview.addEventListener("click", (e) => {
    if (e.target.closest?.("a[href]")) {
      setBackgroundInert(false);
      return;
    }
    if (e.target.closest?.("[data-preview-content], .archive-preview__nav")) return;
    preview.hidePopover();
  });

  preview.addEventListener("beforetoggle", (e) => {
    const open = e.newState === "open";
    if (open) {
      shouldRestoreFocus = false;
      document.getElementById("archive-topic-picker")?.hidePopover?.();
      document.getElementById("archive-year-picker")?.hidePopover?.();
      preview.setAttribute("aria-modal", "true");
    } else {
      shouldRestoreFocus = preview.contains(document.activeElement);
      motion.close();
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
        .filter((el) => !el.hidden && !el.closest("[hidden], [inert]") && el.tabIndex >= 0 && el.getClientRects().length);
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
      step(1, { animate: false });
    } else if (e.key === "ArrowLeft" || e.key === "k") {
      e.preventDefault();
      step(-1, { animate: false });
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
