import "../data/changelog-data.js";
import "./changelog-template.js";
import { getNavbarBreadcrumb } from "../main.js";

class Changelog extends HTMLElement {
  static get observedAttributes() {
    return ["lang"];
  }

  connectedCallback() {
    this.injectStyles();
    this._filters ||= new Set();
    this._year ||= "all";
    this._activeMonthLabel = "";
    this._scrollFrame = 0;
    if (!this.hasAttribute("data-rendered")) this.render();
    if (!this._listening) {
      this.addEventListener("click", this.handleClick);
      this._listening = true;
    }
    this.enableControls();
    this.bindPopover();
    this.bindBreadcrumb();
    this.openHashEntry();
    window.addEventListener("hashchange", this.openHashEntry);
  }

  disconnectedCallback() {
    window.removeEventListener("scroll", this.handleScroll);
    window.removeEventListener("hashchange", this.openHashEntry);
  }

  attributeChangedCallback(_name, oldValue, newValue) {
    if (oldValue === null && this.hasAttribute("data-rendered")) return;
    if (this.isConnected && oldValue !== newValue) {
      this.render();
      this.bindPopover();
      this.applyFilters();
      this.openHashEntry();
    }
  }

  get lang() {
    return this.getAttribute("lang") === "en" ? "en" : "cn";
  }

  injectStyles() {
    if (document.querySelector('link[href$="/css/changelog.css"]')) return;
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = new URL("../../css/changelog.css", import.meta.url).href;
    document.head.appendChild(style);
  }

  render() {
    this.innerHTML = window.__CHANGELOG_TEMPLATE__.render(window.__CHANGELOG_DATA__ || [], this.lang);
    this.setAttribute("data-rendered", "");
    this.enableControls();
  }

  enableControls() {
    this.querySelectorAll("button[disabled]").forEach((control) => { control.disabled = false; });
  }

  bindPopover() {
    const popover = this.querySelector("#changelog-nav-popover");
    const trigger = document.querySelector('[data-navbar-breadcrumb="changelog"]');
    if (!popover || !trigger || popover.dataset.bound) return;
    popover.dataset.bound = "true";
    popover.addEventListener("beforetoggle", (e) => {
      if (e.newState !== "open") return;
      const r = trigger.getBoundingClientRect();
      const left = Math.max(12, Math.min(innerWidth - 284, Math.round(r.left)));
      popover.style.setProperty("--popup-inset", `${Math.round(r.bottom + 6)}px auto auto ${left}px`);
    });
  }

  bindBreadcrumb() {
    this._breadcrumb = getNavbarBreadcrumb();
    window.removeEventListener("scroll", this.handleScroll);
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    this.updateScrollState();
  }

  handleScroll = () => {
    if (this._scrollFrame) return;
    this._scrollFrame = requestAnimationFrame(() => {
      this._scrollFrame = 0;
      this.updateScrollState();
    });
  };

  updateScrollState() {
    const header = this.querySelector(".changelog-header");
    const months = [...this.querySelectorAll(".changelog-month:not([hidden])")];
    const line = Math.min(180, innerHeight * 0.25);
    let current = months[0] || null;
    for (const month of months) {
      if (month.getBoundingClientRect().top <= line) current = month;
    }
    this.setActiveMonth(current?.dataset.month);
    this._activeMonthLabel = current?.dataset.monthLabel || "";
    this.syncBreadcrumbLabel(header ? header.getBoundingClientRect().bottom <= 80 : false);
  }

  syncBreadcrumbLabel(scrolled) {
    if (!this._breadcrumb) return;
    const { typeNames } = window.__CHANGELOG_TEMPLATE__;
    if (this._filters.size === 1) {
      const only = [...this._filters][0];
      const label = typeNames[only] || only;
      return this._breadcrumb.setLabel(this._year !== "all" ? `${this._year} · ${label}` : label);
    }
    if (this._filters.size > 1) {
      return this._breadcrumb.setLabel(this._year !== "all" ? `${this._year} · ${this._filters.size} types` : `${this._filters.size} types`);
    }
    if (this._year !== "all") {
      return this._breadcrumb.setLabel(scrolled && this._activeMonthLabel ? this._activeMonthLabel : this._year);
    }
    this._breadcrumb.setLabel(scrolled && this._activeMonthLabel ? this._activeMonthLabel : null);
  }

  handleClick = (event) => {
    const filter = event.target.closest("[data-filter]");
    if (filter && this.contains(filter)) {
      const category = filter.dataset.filter;
      if (category === "all") this._filters.clear();
      else if (this._filters.has(category)) this._filters.delete(category);
      else this._filters.add(category);
      this.applyFilters();
      return;
    }
    const yearBtn = event.target.closest("[data-year-btn]");
    if (yearBtn && this.contains(yearBtn)) {
      const target = yearBtn.dataset.yearBtn;
      this._year = target === this._year && target !== "all" ? "all" : target;
      this.applyFilters();
      return;
    }
    if (event.target.closest("[data-clear]")) {
      this._filters.clear();
      this._year = "all";
      this.applyFilters();
      return;
    }
    const monthLink = event.target.closest("[data-month-link]");
    if (monthLink && this.contains(monthLink)) {
      this.setActiveMonth(monthLink.dataset.monthLink);
      const popover = this.querySelector("#changelog-nav-popover");
      if (popover?.matches(":popover-open")) popover.hidePopover();
      const section = this.querySelector(monthLink.getAttribute("href"));
      const heading = section?.querySelector("h2");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  };

  applyFilters() {
    const { ui, typeNames } = window.__CHANGELOG_TEMPLATE__;
    this._filters ||= new Set();
    this._year ||= "all";
    let count = 0;
    const categoryCounts = {};
    this.querySelectorAll(".changelog-month").forEach((month) => {
      const inYear = this._year === "all" || month.dataset.year === this._year;
      let visibleInMonth = 0;
      month.querySelectorAll(".changelog-day").forEach((day) => {
        let visibleInDay = 0;
        day.querySelectorAll(".changelog-entry").forEach((entry) => {
          const category = entry.dataset.category;
          if (inYear) categoryCounts[category] = (categoryCounts[category] || 0) + 1;
          entry.hidden = !inYear || (this._filters.size > 0 && !this._filters.has(category));
          if (!entry.hidden) visibleInDay++;
        });
        day.hidden = visibleInDay === 0;
        visibleInMonth += visibleInDay;
      });
      month.hidden = visibleInMonth === 0;
      month.querySelector("[data-group-count]").textContent = String(visibleInMonth).padStart(2, "0");
      const link = this.querySelector(`[data-month-link="${month.dataset.month}"]`);
      if (link) {
        link.hidden = month.hidden;
        link.querySelector("[data-month-count]").textContent = visibleInMonth;
      }
      count += visibleInMonth;
    });
    this.querySelectorAll("[data-nav-year]").forEach((year) => {
      year.hidden = ![...year.querySelectorAll("[data-month-link]")].some((link) => !link.hidden);
    });
    this.querySelectorAll("[data-filter]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.filter === "all" ? this._filters.size === 0 : this._filters.has(button.dataset.filter)));
    });
    this.querySelectorAll("[data-year-btn]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.yearBtn === this._year));
    });
    this.querySelectorAll("[data-category-count]").forEach((label) => {
      label.textContent = categoryCounts[label.dataset.categoryCount] || 0;
    });
    const activeParts = [];
    if (this._year !== "all") activeParts.push(this._year);
    if (this._filters.size) activeParts.push([...this._filters].map((c) => typeNames[c] || c).join(", "));
    const total = this.querySelector(".changelog-total");
    if (total) total.textContent = activeParts.length ? `${ui.count(count)} · ${activeParts.join(" · ")}` : ui.count(count);
    const reset = this.querySelector(".changelog-reset");
    if (reset) reset.hidden = activeParts.length === 0;
    const empty = this.querySelector(".changelog-empty");
    if (empty) empty.hidden = count > 0;
    this.updateScrollState();
  }

  setActiveMonth(month) {
    this.querySelectorAll("[data-month-link]").forEach((link) => {
      if (link.dataset.monthLink === month) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  openHashEntry = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !this.contains(target) || !target.matches(".changelog-entry, .changelog-day, .changelog-month")) return;
    if (target.hidden || target.closest(".changelog-month")?.hidden) {
      this._filters.clear();
      this._year = "all";
      this.applyFilters();
    }
    const more = target.querySelector(".changelog-more");
    if (more) more.open = true;
    const month = target.closest(".changelog-month");
    if (month) this.setActiveMonth(month.dataset.month);
    target.scrollIntoView({ block: "start", behavior: "instant" });
  };
}

if (!customElements.get("x-changelog")) customElements.define("x-changelog", Changelog);

export { Changelog };
