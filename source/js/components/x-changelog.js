import "../data/changelog-data.js";
import "./changelog-template.js";

class Changelog extends HTMLElement {
  static get observedAttributes() {
    return ["lang"];
  }

  connectedCallback() {
    this.injectStyles();
    this._filters ||= new Set();
    this._year ||= "all";
    if (!this.hasAttribute("data-rendered")) this.render();
    if (!this._listening) {
      this.addEventListener("click", this.handleClick);
      this.addEventListener("change", this.handleChange);
      this._listening = true;
    }
    this.enableControls();
    this.observeMonths();
    this.openHashEntry();
    window.addEventListener("hashchange", this.openHashEntry);
  }

  disconnectedCallback() {
    this._observer?.disconnect();
    window.removeEventListener("hashchange", this.openHashEntry);
  }

  attributeChangedCallback(_name, oldValue, newValue) {
    if (oldValue === null && this.hasAttribute("data-rendered")) return;
    if (this.isConnected && oldValue !== newValue) {
      this.render();
      this.applyFilters();
      this.observeMonths();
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
    this.querySelectorAll("button[disabled], select[disabled]").forEach((control) => { control.disabled = false; });
  }

  handleClick = (event) => {
    const filter = event.target.closest("[data-filter]");
    if (filter && this.contains(filter)) {
      const category = filter.dataset.filter;
      if (category === "all") this._filters.clear();
      else if (this._filters.has(category)) this._filters.delete(category);
      else this._filters.add(category);
      this.applyFilters();
    }
    if (event.target.closest("[data-clear]")) {
      this._filters.clear();
      this._year = "all";
      this.applyFilters();
    }
    const monthLink = event.target.closest("[data-month-link]");
    if (monthLink) {
      this.setActiveMonth(monthLink.dataset.monthLink);
      // Native fragment navigation also moves keyboard focus to the heading.
      const section = this.querySelector(monthLink.getAttribute("href"));
      const heading = section?.querySelector("h2");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  };

  handleChange = (event) => {
    if (!event.target.matches("[data-year-filter]")) return;
    this._year = event.target.value;
    this.applyFilters();
  };

  applyFilters() {
    const text = window.__CHANGELOG_TEMPLATE__.labels[this.lang];
    this._filters ||= new Set();
    this._year ||= "all";
    let count = 0;
    const categoryCounts = {};
    this.querySelectorAll(".changelog-month").forEach((month) => {
      const inYear = this._year === "all" || month.dataset.year === this._year;
      let visible = 0;
      month.querySelectorAll(".changelog-entry").forEach((entry) => {
        const category = entry.dataset.category;
        if (inYear) categoryCounts[category] = (categoryCounts[category] || 0) + 1;
        entry.hidden = !inYear || (this._filters.size > 0 && !this._filters.has(category));
        if (!entry.hidden) visible++;
      });
      month.hidden = visible === 0;
      month.querySelector("[data-group-count]").textContent = text.count(visible);
      const link = this.querySelector(`[data-month-link="${month.dataset.month}"]`);
      link.hidden = month.hidden;
      link.querySelector("[data-month-count]").textContent = visible;
      count += visible;
    });
    this.querySelectorAll("[data-nav-year]").forEach((year) => {
      year.hidden = ![...year.querySelectorAll("[data-month-link]")].some((link) => !link.hidden);
      if (this._year !== "all" && !year.hidden) year.open = true;
    });
    this.querySelectorAll("[data-filter]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.filter === "all" ? this._filters.size === 0 : this._filters.has(button.dataset.filter)));
    });
    this.querySelectorAll("[data-category-count]").forEach((label) => { label.textContent = categoryCounts[label.dataset.categoryCount] || 0; });
    this.querySelector("[data-year-filter]").value = this._year;
    const total = this.querySelector(".changelog-total");
    total.textContent = `[${String(count).padStart(2, "0")}]`;
    total.setAttribute("aria-label", text.count(count));
    this.querySelector(".changelog-empty").hidden = count > 0;
    this.setActiveMonth(this.querySelector(".changelog-month:not([hidden])")?.dataset.month);
  }

  setActiveMonth(month) {
    this.querySelectorAll("[data-month-link]").forEach((link) => {
      if (link.dataset.monthLink === month) {
        link.setAttribute("aria-current", "location");
        link.closest(".changelog-nav-year").open = true;
      }
      else link.removeAttribute("aria-current");
    });
  }

  observeMonths() {
    this._observer?.disconnect();
    if (!("IntersectionObserver" in window)) return;
    this._observer = new IntersectionObserver(() => {
      const months = [...this.querySelectorAll(".changelog-month:not([hidden])")];
      const threshold = 150;
      const current = months.find((month) => {
        const rect = month.getBoundingClientRect();
        return rect.top <= threshold && rect.bottom > threshold;
      }) || months.find((month) => month.getBoundingClientRect().top > threshold);
      if (current) this.setActiveMonth(current.dataset.month);
    }, { rootMargin: "-100px 0px -60% 0px", threshold: 0 });
    this.querySelectorAll(".changelog-month").forEach((month) => this._observer.observe(month));
    this.setActiveMonth(this.querySelector(".changelog-month:not([hidden])")?.dataset.month);
  }

  openHashEntry = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !this.contains(target) || !target.matches(".changelog-entry, .changelog-month")) return;
    if (target.hidden || target.closest(".changelog-month")?.hidden) {
      this._filters.clear();
      this._year = "all";
      this.applyFilters();
    }
    if (target.matches(".changelog-entry")) target.open = true;
    const month = target.closest(".changelog-month");
    if (month) this.setActiveMonth(month.dataset.month);
    target.scrollIntoView({ block: "start", behavior: "instant" });
  };
}

if (!customElements.get("x-changelog")) customElements.define("x-changelog", Changelog);

export { Changelog };
