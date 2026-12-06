import { decryptJson, forgetPasswords, GARDEN_PASSWORD_KEY, readStoredPassword, storePassword } from "./crypto.js";
import { getNavbarBreadcrumb, runWhenActivated } from "./main.js";

const GARDEN_CLICKS = 3;

function initArchiveYears() {
  const page = document.querySelector(".archive-page");
  const button = page?.querySelector(".archive-year");
  const groups = page ? [...page.querySelectorAll(".archive-group[data-years]")] : [];
  if (!button || !groups.length) return;
  const value = button.querySelector(".archive-year__value");
  const countEl = page.querySelector("[data-archive-count]");
  const wordEl = page.querySelector("[data-archive-count-word]");
  const groupsBox = page.querySelector(".archive-groups");
  const breadcrumb = getNavbarBreadcrumb();
  const counts = new Map((button.dataset.yearCounts || "").split(" ").filter(Boolean).map((p) => p.split(":")));
  const years = [...counts.keys()].sort((a, b) => Number(b) - Number(a));
  const thisYear = String(new Date().getFullYear());
  const defaultYear = years.includes(thisYear) ? thisYear : years[0];
  let active = null;

  function roll(year) {
    const shortYear = `’${String(year).slice(-2)}`;
    if (value) {
      value.classList.add("is-rolling");
      value.textContent = shortYear;
      requestAnimationFrame(() => value.classList.remove("is-rolling"));
    }
    breadcrumb?.setMeta(shortYear);
    button.setAttribute("aria-label", `${year} ${button.dataset.switchLabel || ""}`.trim());
  }

  function slice(year, { animate = false, push = false } = {}) {
    if (year === active) return;
    active = year;
    const swap = () => {
      for (const group of groups) group.classList.toggle("is-sliced-out", !group.dataset.years.split(" ").includes(year));
      roll(year);
      if (countEl) countEl.textContent = counts.get(year) ?? "";
      if (wordEl) wordEl.textContent = counts.get(year) === "1" ? "writing" : "writings";
      page.dispatchEvent(new CustomEvent("gnix:archive-sliced"));
    };
    if (animate && groupsBox) {
      groupsBox.classList.add("is-slicing");
      setTimeout(() => { swap(); requestAnimationFrame(() => groupsBox.classList.remove("is-slicing")); }, 240);
    } else swap();
    if (push) {
      const url = new URL(location.href);
      url.searchParams.set("year", year);
      history.pushState({ year }, "", url);
    }
  }

  button.addEventListener("click", () => slice(years[(years.indexOf(active) + 1) % years.length], { animate: true, push: true }));
  window.addEventListener("popstate", () => {
    const y = new URLSearchParams(location.search).get("year");
    slice(years.includes(y) ? y : defaultYear, { animate: true });
  });
  const req = new URLSearchParams(location.search).get("year");
  slice(years.includes(req) ? req : defaultYear);
}

function initArchiveGarden() {
  const page = document.querySelector(".archive-page");
  const panel = document.getElementById("archive-garden");
  if (!page || !panel) return;
  const title = document.getElementById("archive-title");
  const titleWord = title?.querySelector(".archive-watermark__word");
  const publicTitle = titleWord?.textContent || "";
  const blob = panel.querySelector(".encrypted-data")?.textContent.trim();
  const form = panel.querySelector(".archive-garden__gate");
  const input = form?.querySelector("input");
  const list = panel.querySelector(".archive-garden__list");
  const lock = panel.querySelector(".archive-garden__lock");
  if (!blob || !form || !input || !list) return;

  let unlocked = false;
  const setView = (view) => {
    if (page.dataset.view === view) return;
    page.dataset.view = view;
    if (titleWord) titleWord.textContent = view === "garden" ? title.dataset.gardenTitle || publicTitle : publicTitle;
    if (view !== "garden") return;
    document.getElementById("archive-topic-picker")?.hidePopover?.();
    if (matchMedia("(hover: hover)").matches) (unlocked ? lock : input)?.focus();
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
      li.style.setProperty("--i", i);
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
    unlocked = true;
    panel.dataset.state = "unlocked";
  }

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
    if (e.key === "Escape") { typed = ""; return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
    if (e.target instanceof HTMLElement && (e.target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    typed = (typed + e.key.toLowerCase()).slice(-6);
    if (typed === "garden") { typed = ""; setView("garden"); }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pwd = input.value.trim();
    if (!pwd) return;
    try { await unlock(pwd); } catch { panel.dataset.state = "error"; input.value = ""; input.focus(); }
  });

  lock?.addEventListener("click", () => {
    forgetPasswords(); list.textContent = ""; input.value = ""; unlocked = false; panel.dataset.state = "locked"; setView("archive");
  });

  const saved = readStoredPassword(GARDEN_PASSWORD_KEY);
  if (saved) unlock(saved).catch(() => storePassword(GARDEN_PASSWORD_KEY, null));
}

function initArchiveInspector() {
  const page = document.querySelector(".archive-page");
  const panel = page?.querySelector(".archive-inspector");
  if (!page || !panel) return;
  const figure = panel.querySelector(".archive-inspector__cover");
  const img = panel.querySelector(".archive-inspector__img");
  const title = panel.querySelector(".archive-inspector__title");
  const excerpt = panel.querySelector(".archive-inspector__excerpt");
  const meta = panel.querySelector(".archive-inspector__meta");
  const groups = page.querySelector(".archive-groups");
  const column = panel.parentElement;
  let current = null, pending = null, restTimer = 0;
  const trail = [];

  const dot = document.createElement("span");
  dot.className = "archive-inspect-dot";
  dot.setAttribute("aria-hidden", "true");
  dot.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
  groups?.append(dot);

  function placeDot() {
    if (!groups || !current?.isConnected || current.closest(".is-sliced-out")) { dot.classList.remove("is-placed"); return; }
    const t = current.querySelector(".archive-title");
    if (!t) return;
    const cs = getComputedStyle(t);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.45;
    dot.style.translate = `0 ${Math.round(t.getBoundingClientRect().top - groups.getBoundingClientRect().top + (parseFloat(cs.paddingTop) || 0) + lh / 2 - 7)}px`;
    dot.classList.add("is-placed");
  }

  const hold = (item) => { clearTimeout(restTimer); pending = item; if (item) restTimer = setTimeout(() => show(item), 150); };

  function show(item) {
    if (!item) return;
    hold(null);
    if (item === current) return;
    current = item;
    delete panel.dataset.empty;
    for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected;
    item.dataset.inspected = "";
    placeDot();

    const cover = item.dataset.cover;
    if (cover && img) {
      if (img.getAttribute("src") !== cover) {
        figure.classList.add("is-loading");
        img.onload = () => figure.classList.remove("is-loading");
        img.onerror = () => { figure.hidden = true; };
        img.src = cover;
      }
      figure.hidden = false;
    } else figure.hidden = true;

    title.textContent = item.querySelector(".archive-title__text")?.textContent || "";
    const data = item.querySelector(".archive-item__data");
    const body = data?.querySelector(".archive-item__excerpt");
    excerpt.replaceChildren(...(body ? [body.cloneNode(true)] : []));

    const rows = [];
    const time = item.querySelector(".archive-title__date");
    const parsed = time?.getAttribute("datetime") ? new Date(time.getAttribute("datetime")) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) rows.push(["Date", `${parsed.toLocaleDateString("en", { month: "short" })} ${String(parsed.getDate()).padStart(2, "0")}, ${parsed.getFullYear()}`]);
    else if (time?.textContent) rows.push(["Date", time.textContent]);
    const read = data?.querySelector(".archive-item__read")?.textContent;
    if (read) rows.push(["Reading", read]);
    const tags = data ? [...data.querySelectorAll("a.archive-item__tag[href]")] : [];
    if (tags.length) {
      const frag = document.createDocumentFragment();
      tags.forEach((tag, i) => { if (i) frag.append(document.createTextNode(" · ")); frag.append(tag.cloneNode(true)); });
      rows.push(["Tags", frag]);
    }
    meta.replaceChildren(...rows.flatMap(([k, v]) => { const dt = document.createElement("dt"); dt.textContent = k; const dd = document.createElement("dd"); typeof v === "string" ? (dd.textContent = v) : dd.append(v); return [dt, dd]; }));
    meta.hidden = !rows.length;
  }

  const track = (e) => { trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); while (trail.length > 2 && e.timeStamp - trail[1].t > 100) trail.shift(); };
  const isAiming = () => {
    const from = trail[0], to = trail.at(-1);
    if (!current?.isConnected || !from || !column) return false;
    const edge = column.getBoundingClientRect();
    if (!edge.width || to.x <= from.x || from.x >= edge.left) return false;
    const reach = (to.x - from.x) / (edge.left - from.x), rise = to.y - from.y;
    return rise >= (Math.max(edge.top, 0) - from.y) * reach && rise <= (Math.min(edge.bottom, innerHeight) - from.y) * reach;
  };
  const aim = (item) => (item === current ? hold(null) : isAiming() ? hold(item) : show(item));

  page.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    track(e);
    const item = e.target.closest?.(".archive-item");
    if (item && page.contains(item)) aim(item); else hold(null);
  });
  page.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { track(e); if (pending) aim(pending); } }, { passive: true });
  page.addEventListener("pointerleave", () => hold(null));
  page.addEventListener("focusin", (e) => { const item = e.target.closest?.(".archive-item"); if (item) show(item); });
  page.addEventListener("gnix:archive-sliced", () => {
    hold(null);
    if (current?.closest(".is-sliced-out")) { current = null; panel.dataset.empty = ""; for (const o of page.querySelectorAll(".archive-item[data-inspected]")) delete o.dataset.inspected; placeDot(); }
    requestAnimationFrame(placeDot);
  });
  window.addEventListener("resize", placeDot, { passive: true });
  window.addEventListener("gnix:article-font-settings-change", placeDot);
  document.fonts?.ready.then(placeDot).catch(() => {});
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
        if (t) cur = t.charAt(0).toUpperCase() + t.slice(1);
      }
    }
    breadcrumb.setLabel(cur || null);
  };
  window.addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
  page.addEventListener("gnix:archive-sliced", () => requestAnimationFrame(update));
}

runWhenActivated(() => { initArchiveYears(); initArchiveInspector(); initArchiveGarden(); initArchiveBreadcrumb(); });
