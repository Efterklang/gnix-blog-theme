import { decryptJson, forgetPasswords, GARDEN_PASSWORD_KEY, readStoredPassword, storePassword } from "./crypto.js";
import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";

const GARDEN_CLICKS = 3;

function initArchiveYears() {
  const page = document.querySelector(".archive-page");
  const button = page?.querySelector(".archive-year");
  const titleTrigger = page?.querySelector(".archive-watermark__trigger");
  const triggers = [button, titleTrigger].filter(Boolean);
  const groups = page ? [...page.querySelectorAll(".archive-group[data-years]")].map((group) => ({
    group, items: [...group.querySelectorAll(".archive-item")],
  })) : [];
  if (!button || !groups.length) return;
  const picker = document.getElementById("archive-year-picker");
  const options = picker ? [...picker.querySelectorAll("[data-year-option]")] : [];
  const optionFor = new Map(options.map((option) => [option.dataset.yearOption, option]));
  const value = button.querySelector(".archive-year__value");
  const groupsBox = page.querySelector(".archive-groups");
  const years = (button.dataset.years || "").split(" ").filter(Boolean).sort((a, b) => Number(b) - Number(a));
  const thisYear = String(new Date().getFullYear());
  const defaultYear = years.includes(thisYear) ? thisYear : years[0];
  const allLabel = optionFor.get("all")?.querySelector(".archive-year-picker__label")?.textContent || "All";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const inertBg = new Set();
  let active = null;
  let restoreFocus = false;
  let returnTrigger = button;
  let sliceAnimation = null;

  const isValidSelection = (year) => year === "all" || years.includes(year);
  const closePicker = () => { if (picker?.matches(":popover-open")) picker.hidePopover(); };
  const syncTriggers = (open) => triggers.forEach((trigger) => {
    if (trigger === titleTrigger && page.dataset.view === "garden") trigger.removeAttribute("aria-expanded");
    else trigger.setAttribute("aria-expanded", String(open));
  });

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
    for (const { group, items } of groups) {
      let visibleCount = 0;
      for (const item of items) {
        const match = year === "all" || item.dataset.year === year;
        item.classList.toggle("is-sliced-out", !match);
        if (match) visibleCount++;
      }
      group.classList.toggle("is-sliced-out", visibleCount === 0);
    }
    for (const option of options) {
      const selected = option.dataset.yearOption === year;
      option.setAttribute("aria-selected", String(selected));
      option.tabIndex = selected ? 0 : -1;
    }
    if (value) value.textContent = year === "all" ? allLabel : `’${year.slice(-2)}`;
    button.setAttribute("aria-label", `${year === "all" ? allLabel : year} ${button.dataset.switchLabel || ""}`.trim());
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
    triggers.forEach((trigger) => trigger.addEventListener("click", (event) => {
      if (page.dataset.view === "garden") return;
      returnTrigger = trigger;
      if (picker.matches(":popover-open")) { closePicker(); return; }
      picker.dataset.input = event.detail === 0 ? "keyboard" : "pointer";
      picker.showPopover();
    }));
    picker.addEventListener("beforetoggle", (event) => {
      const open = event.newState === "open";
      syncTriggers(open);
      if (open) {
        restoreFocus = false;
        document.getElementById("archive-topic-picker")?.hidePopover?.();
        picker.setAttribute("aria-modal", "true");
      } else {
        restoreFocus = picker.contains(document.activeElement);
        setBackgroundInert(false);
        picker.removeAttribute("aria-modal");
      }
    });
    picker.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      syncTriggers(open);
      if (open) {
        setBackgroundInert(true);
        focusOption(optionFor.get(active) || options[0]);
      } else {
        setBackgroundInert(false);
        const anotherPicker = document.querySelector(".archive-topic-picker:popover-open");
        if (restoreFocus && !anotherPicker) returnTrigger?.focus({ preventScroll: true });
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
    triggers.forEach((trigger) => trigger.addEventListener("click", (event) => {
      if (page.dataset.view !== "garden") slice(selections[(selections.indexOf(active) + 1) % selections.length], { animate: event.detail !== 0, push: true });
    }));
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
  const titleTrigger = title?.querySelector(".archive-watermark__trigger");
  const titleHint = titleTrigger?.getAttribute("title");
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
    if (titleTrigger) {
      if (view === "garden") {
        for (const name of ["aria-haspopup", "aria-controls", "aria-expanded", "title"]) titleTrigger.removeAttribute(name);
      } else {
        titleTrigger.setAttribute("aria-haspopup", "dialog");
        titleTrigger.setAttribute("aria-controls", "archive-year-picker");
        titleTrigger.setAttribute("aria-expanded", "false");
        if (titleHint) titleTrigger.setAttribute("title", titleHint);
      }
    }

    if (view === "garden") {
      document.getElementById("archive-topic-picker")?.hidePopover?.();
      document.getElementById("archive-year-picker")?.hidePopover?.();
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
    if (page.dataset.view !== "garden" && e.target.closest?.(".archive-watermark__trigger")) return;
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
    let hasMatches = false;
    let firstMatch = null;
    for (const item of items) {
      const match = !q || (item.dataset.topicName || "").includes(q);
      item.hidden = !match;
      delete item.dataset.topicFirst;
      if (match) {
        hasMatches = true;
        if (q && !firstMatch) firstMatch = item;
      }
    }
    if (firstMatch) firstMatch.dataset.topicFirst = "";
    for (const group of groups) {
      group.hidden = !group.querySelector("[data-topic-item]:not([hidden])");
    }
    if (empty) empty.hidden = hasMatches;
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

runWhenActivated(() => { initArchiveYears(); initArchiveTopicPicker(); initArchiveGarden(); initArchiveBreadcrumb(); });
