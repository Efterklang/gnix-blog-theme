import "../data/changelog-data.js";
import "./changelog-template.js";
import { getNavbarBreadcrumb } from "../main.js";

const normalize = (text) => text.normalize("NFKC").toLocaleLowerCase();

class Changelog extends HTMLElement {
  static get observedAttributes() { return ["lang"]; }

  connectedCallback() {
    this.injectStyles();
    this._filters ||= new Set();
    this._year ||= "all";
    this._query ||= "";
    this._scrollFrame = 0;
    if (this.getAttribute("data-rendered") !== window.__CHANGELOG_TEMPLATE__.version) this.render();
    this.cacheElements();
    if (!this._listening) {
      this.addEventListener("click", this.handleClick);
      this.addEventListener("input", this.handleInput);
      this.addEventListener("keydown", this.handleKeyDown);
      this._listening = true;
    }
    this.bindPopover();
    this._breadcrumb = getNavbarBreadcrumb();
    document.addEventListener("click", this.trackPopoverTrigger, true);
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    window.addEventListener("resize", this.handleResize, { passive: true });
    window.addEventListener("hashchange", this.openHashEntry);
    window.addEventListener("popstate", this.restoreLocation);
    this.restoreLocation();
  }

  disconnectedCallback() {
    document.removeEventListener("click", this.trackPopoverTrigger, true);
    window.removeEventListener("scroll", this.handleScroll);
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("hashchange", this.openHashEntry);
    window.removeEventListener("popstate", this.restoreLocation);
    cancelAnimationFrame(this._scrollFrame);
    this._scrollFrame = 0;
  }

  attributeChangedCallback(_name, oldValue, newValue) {
    if (oldValue === null || !this.isConnected || oldValue === newValue) return;
    this.render();
    this.cacheElements();
    this.bindPopover();
    this.applyFilters();
    this.openHashEntry();
  }

  get lang() { return this.getAttribute("lang") === "en" ? "en" : "cn"; }

  injectStyles() {
    if (document.querySelector('link[href$="/css/changelog.css"]')) return;
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = new URL("../../css/changelog.css", import.meta.url).href;
    document.head.appendChild(style);
  }

  render() {
    const template = window.__CHANGELOG_TEMPLATE__;
    this.innerHTML = template.render(window.__CHANGELOG_DATA__ || [], this.lang);
    this.setAttribute("data-rendered", template.version);
  }

  cacheElements() {
    this.querySelectorAll("[data-changelog-control]").forEach((control) => { control.disabled = false; });
    this._search = this.querySelector("[data-changelog-search]");
    this._search.value = this._query || "";
    this._months = [...this.querySelectorAll(".changelog-month")].map((element) => ({
      element,
      link: this.querySelector(`[data-month-link="${element.dataset.month}"]`),
      days: [...element.querySelectorAll(".changelog-day")].map((day) => ({
        element: day,
        entries: [...day.querySelectorAll(".changelog-entry")].map((entry) => ({
          element: entry,
          category: entry.dataset.category,
          text: normalize(`${entry.textContent} ${window.__CHANGELOG_TEMPLATE__.typeNames[entry.dataset.category]} ${day.dataset.day} ${element.dataset.monthLabel}`),
        })),
      })),
    }));
    this._years = new Set(this._months.map((month) => month.element.dataset.year));
  }

  trackPopoverTrigger = (event) => {
    const trigger = event.target.closest?.('[popovertarget="changelog-nav-popover"]');
    if (trigger && !this._popover?.contains(trigger)) this._popoverTrigger = trigger;
  };

  bindPopover() {
    const popover = this.querySelector("#changelog-nav-popover");
    if (this._popover === popover) return;
    this._popover?.removeEventListener("beforetoggle", this.handleBeforeToggle);
    this._popover?.removeEventListener("toggle", this.handleToggle);
    this._popover = popover;
    popover?.addEventListener("beforetoggle", this.handleBeforeToggle);
    popover?.addEventListener("toggle", this.handleToggle);
  }

  handleBeforeToggle = (event) => {
    if (event.newState !== "open") {
      this._restorePopoverFocus = this._popover.contains(document.activeElement);
      return;
    }
    this._popoverTrigger = event.source instanceof HTMLElement ? event.source : this._popoverTrigger || this.querySelector(".changelog-filter-trigger");
    this.positionPopover();
  };

  positionPopover() {
    if (!this._popover || !this._popoverTrigger?.isConnected) return;
    const rect = this._popoverTrigger.getBoundingClientRect();
    const label = this._popoverTrigger.querySelector("[data-navbar-label]")?.getBoundingClientRect() || rect;
    const width = Math.min(parseFloat(getComputedStyle(this._popover).width) || 288, innerWidth - 32);
    const left = Math.max(16, Math.min(innerWidth - width - 16, label.left - 12));
    const navbar = document.querySelector(".navbar")?.getBoundingClientRect();
    const top = Math.max((navbar?.bottom || 0) + 8, Math.min(rect.bottom + 8, innerHeight * 0.4));
    this._popover.style.setProperty("--popup-inset", `${Math.round(top)}px auto auto ${Math.round(left)}px`);
    this._popover.style.setProperty("--changelog-popup-top", `${Math.round(top)}px`);
    this._popover.style.setProperty("--popup-origin", `${Math.round(Math.max(0, Math.min(width, (rect.left + rect.right) / 2 - left)))}px top`);
  }

  handleToggle = (event) => {
    const open = event.newState === "open";
    for (const trigger of document.querySelectorAll('[popovertarget="changelog-nav-popover"]:not([popovertargetaction="hide"])')) trigger.setAttribute("aria-expanded", String(open));
    if (open && this._popoverTrigger?.matches(":focus-visible")) this._popover.querySelector('[data-year-btn][aria-pressed="true"]')?.focus({ preventScroll: true });
    if (!open && this._restorePopoverFocus && (document.activeElement === document.body || this._popover.contains(document.activeElement))) this._popoverTrigger?.focus({ preventScroll: true });
    this._restorePopoverFocus = false;
  };

  handleResize = () => {
    if (this._popover?.matches(":popover-open")) this.positionPopover();
    this.handleScroll();
  };

  handleScroll = () => {
    if (this._scrollFrame) return;
    this._scrollFrame = requestAnimationFrame(() => {
      this._scrollFrame = 0;
      this.updateScrollState();
    });
  };

  updateScrollState() {
    const months = this._months.filter((month) => !month.element.hidden);
    const line = (document.querySelector(".navbar")?.getBoundingClientRect().bottom || 64) + 48;
    let current = months[0]?.element;
    for (const month of months) if (month.element.getBoundingClientRect().top <= line) current = month.element;
    this.setActiveMonth(current?.dataset.month);
    const scrolled = (this.querySelector(".changelog-header")?.getBoundingClientRect().bottom || 0) < line;
    this._breadcrumb?.setLabel(scrolled && current ? current.dataset.monthLabel : this._year === "all" ? null : this._year, { animate: false });
  }

  handleInput = (event) => {
    if (event.target !== this._search) return;
    this._query = this._search.value;
    this.applyFilters();
    this.saveLocation("replace");
  };

  handleKeyDown = (event) => {
    if (event.target !== this._search || event.key !== "Escape" || !this._query) return;
    event.preventDefault();
    event.stopPropagation();
    this._query = "";
    this._search.value = "";
    this.applyFilters();
    this.saveLocation("replace");
  };

  handleClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const filter = event.target.closest("[data-filter]");
    if (filter && this.contains(filter)) {
      const category = filter.dataset.filter;
      if (category === "all") this._filters.clear();
      else if (this._filters.has(category)) this._filters.delete(category);
      else this._filters.add(category);
      this.applyFilters();
      this.saveLocation("push");
      return;
    }
    const year = event.target.closest("[data-year-btn]");
    if (year && this.contains(year)) {
      const next = year.dataset.yearBtn;
      this._year = next === this._year && next !== "all" ? "all" : next;
      this.applyFilters();
      this.saveLocation("push");
      return;
    }
    if (event.target.closest("[data-clear]")) {
      this._query = "";
      this._filters.clear();
      this._year = "all";
      this._search.value = "";
      this.applyFilters();
      this.saveLocation("push");
      this._search.focus({ preventScroll: true });
      return;
    }
    const link = event.target.closest("[data-month-link]");
    if (link && this.contains(link)) {
      this.setActiveMonth(link.dataset.monthLink);
      if (this._popover?.matches(":popover-open")) this._popover.hidePopover();
      const heading = document.getElementById(`heading-${link.dataset.monthLink}`);
      if (heading) {
        heading.tabIndex = -1;
        // Native fragment navigation and popover dismissal run after click.
        requestAnimationFrame(() => {
          if (heading.isConnected && location.hash === link.hash) heading.focus({ preventScroll: true });
        });
      }
    }
  };

  applyFilters() {
    const { ui, typeNames } = window.__CHANGELOG_TEMPLATE__;
    const words = normalize(this._query.trim()).split(/\s+/).filter(Boolean);
    const categoryCounts = {};
    let count = 0;
    for (const month of this._months) {
      const inYear = this._year === "all" || month.element.dataset.year === this._year;
      let monthCount = 0;
      for (const day of month.days) {
        let dayCount = 0;
        for (const entry of day.entries) {
          const matches = inYear && words.every((word) => entry.text.includes(word));
          if (matches) categoryCounts[entry.category] = (categoryCounts[entry.category] || 0) + 1;
          const visible = matches && (this._filters.size === 0 || this._filters.has(entry.category));
          entry.element.hidden = !visible;
          if (visible) dayCount++;
        }
        day.element.hidden = dayCount === 0;
        monthCount += dayCount;
      }
      month.element.hidden = monthCount === 0;
      if (month.link) {
        month.link.hidden = monthCount === 0;
        month.link.querySelector("[data-month-count]").textContent = monthCount;
      }
      count += monthCount;
    }
    this.querySelectorAll("[data-nav-year]").forEach((year) => { year.hidden = ![...year.querySelectorAll("[data-month-link]")].some((link) => !link.hidden); });
    this.querySelectorAll("[data-filter]").forEach((button) => { button.setAttribute("aria-pressed", String(button.dataset.filter === "all" ? this._filters.size === 0 : this._filters.has(button.dataset.filter))); });
    this.querySelectorAll("[data-year-btn]").forEach((button) => { button.setAttribute("aria-pressed", String(button.dataset.yearBtn === this._year)); });
    this.querySelectorAll("[data-category-count]").forEach((label) => { label.textContent = categoryCounts[label.dataset.categoryCount] || 0; });
    this.querySelector(".changelog-total").textContent = ui.count(count);
    this.querySelector(".changelog-reset").hidden = !words.length && this._filters.size === 0 && this._year === "all";
    this.querySelector(".changelog-empty").hidden = count > 0;
    this.querySelector(".changelog-nav-empty").hidden = count > 0;
    const activeCount = this._filters.size + (this._year !== "all" ? 1 : 0);
    const badge = this.querySelector("[data-filter-count]");
    badge.textContent = activeCount;
    badge.hidden = activeCount === 0;
    const labels = [...this._filters].map((type) => typeNames[type]);
    if (this._year !== "all") labels.unshift(this._year);
    this.querySelector(".changelog-filter-trigger").setAttribute("aria-label", labels.length ? `${ui.nav}: ${labels.join(", ")}` : ui.nav);
    this.updateScrollState();
  }

  saveLocation(mode) {
    const url = new URL(location.href);
    for (const name of ["year", "type", "q"]) url.searchParams.delete(name);
    if (this._year !== "all") url.searchParams.set("year", this._year);
    if (this._filters.size) url.searchParams.set("type", window.__CHANGELOG_TEMPLATE__.categories.filter((type) => this._filters.has(type)).join(","));
    if (this._query.trim()) url.searchParams.set("q", this._query.trim());
    if (url.hash) {
      let target;
      try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch {}
      if (target && this.contains(target) && (target.hidden || target.closest(".changelog-day")?.hidden || target.closest(".changelog-month")?.hidden)) url.hash = "";
    }
    if (url.href !== location.href) history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
  }

  restoreLocation = () => {
    const params = new URL(location.href).searchParams;
    const year = params.get("year");
    this._year = this._years.has(year) ? year : "all";
    this._filters = new Set((params.get("type") || "").split(",").filter((type) => window.__CHANGELOG_TEMPLATE__.categories.includes(type)));
    this._query = params.get("q") || "";
    this._search.value = this._query;
    this.applyFilters();
    this.openHashEntry();
  };

  setActiveMonth(month) {
    for (const entry of this._months) {
      if (entry.link?.dataset.monthLink === month) entry.link.setAttribute("aria-current", "location");
      else entry.link?.removeAttribute("aria-current");
    }
  }

  openHashEntry = () => {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target || !this.contains(target) || !target.matches(".changelog-entry, .changelog-day, .changelog-month")) return;
    if (target.hidden || target.closest(".changelog-day")?.hidden || target.closest(".changelog-month")?.hidden) {
      this._filters.clear();
      this._year = "all";
      this._query = "";
      this._search.value = "";
      this.applyFilters();
      this.saveLocation("replace");
    }
    const month = target.closest(".changelog-month");
    if (month) this.setActiveMonth(month.dataset.month);
    target.scrollIntoView({ block: "start", behavior: "instant" });
  };
}

if (!customElements.get("x-changelog")) customElements.define("x-changelog", Changelog);
export { Changelog };
