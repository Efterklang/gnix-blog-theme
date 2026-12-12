/**
 * Tabs Custom Element
 *
 * Usage:
 * <x-tabs>
 *   <x-tab title="JavaScript" sync-id="js" active>
 *     Content here...
 *   </x-tab>
 *   <x-tab title="CSS" sync-id="css">
 *     More content...
 *   </x-tab>
 * </x-tabs>
 */

let styleSheetInjected = false;
let tabsCounter = 0;

class Tabs extends HTMLElement {
  connectedCallback() {
    this.injectStyles();
    if (!this.hasAttribute("data-initialized")) {
      this.render();
      this.setupListeners();
      this.setAttribute("data-initialized", "true");
    }
    this.syncIndicator({ animate: false });
    this.syncOverflowFade();
  }

  disconnectedCallback() {
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
  }

  injectStyles() {
    if (styleSheetInjected) return;

    const style = `
      x-tabs {
        display: block;
        margin-block: var(--tabs-margin, var(--prose-gap, 1.25em));
      }

      .x-tabs-header {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--tabs-header-gap, 1.375rem);
        padding: var(--tabs-header-padding, 0);
        border-bottom: 0.5px solid var(--tabs-border-color, var(--rule));
        white-space: nowrap;
        overflow-x: auto;
        overflow-y: hidden;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
      }

      .x-tabs-header::-webkit-scrollbar {
        display: none;
      }

      .x-tabs-header[data-fade="right"] {
        -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
        mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
      }

      .x-tabs-header[data-fade="left"] {
        -webkit-mask-image: linear-gradient(to right, transparent, #000 2rem);
        mask-image: linear-gradient(to right, transparent, #000 2rem);
      }

      .x-tabs-header[data-fade="both"] {
        -webkit-mask-image: linear-gradient(to right, transparent, #000 2rem, #000 calc(100% - 2rem), transparent);
        mask-image: linear-gradient(to right, transparent, #000 2rem, #000 calc(100% - 2rem), transparent);
      }

      .x-tabs-tab {
        position: relative;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        min-height: 2.375rem;
        padding: var(--tabs-tab-padding, 0.5rem 0 0.625rem);
        border: 0;
        background: transparent;
        color: var(--tabs-tab-color, var(--sub-text-color));
        font-family: var(--font-sans-serif, inherit);
        font-size: var(--tabs-font-size, var(--type-ui-size, 0.8125rem));
        font-weight: var(--font-weight-medium, 500);
        line-height: 1.25;
        letter-spacing: 0.005em;
        cursor: pointer;
        white-space: nowrap;
        opacity: 0.68;
        transition: color 140ms ease, opacity 140ms ease;
      }

      @media (hover: hover) and (pointer: fine) {
        .x-tabs-tab:hover {
          color: var(--tabs-tab-active-color, var(--title-text-color));
          opacity: 0.92;
        }
      }

      .x-tabs-tab[aria-selected="true"] {
        color: var(--tabs-tab-active-color, var(--title-text-color));
        opacity: 1;
      }

      .x-tabs-tab:focus-visible {
        outline: 2px solid var(--tabs-focus-color, var(--title-text-color));
        outline-offset: -2px;
        border-radius: 4px;
      }

      .x-tabs-indicator {
        position: absolute;
        left: 0;
        bottom: 0;
        height: var(--tabs-indicator-height, 1.5px);
        width: 0;
        border-radius: 1px;
        background: var(--tabs-tab-active-border-color, var(--title-text-color));
        pointer-events: none;
        opacity: 0;
        will-change: transform, width;
      }

      .x-tabs-indicator.is-visible {
        opacity: 1;
      }

      .x-tabs-indicator.is-animated {
        transition:
          transform 240ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
          width 240ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }

      .x-tabs-panels {
        padding: var(--tabs-panel-padding, 1rem 0 0);
      }

      .x-tabs-panel[hidden] {
        display: none;
      }

      .x-tabs-panel > :first-child {
        margin-block-start: 0;
      }

      .x-tabs-panel > :last-child {
        margin-block-end: 0;
      }

      @media (prefers-reduced-motion: reduce) {
        .x-tabs-tab,
        .x-tabs-indicator.is-animated {
          transition: none;
        }
      }
    `;

    const styleEl = document.createElement("style");
    styleEl.textContent = style;
    document.head.appendChild(styleEl);
    styleSheetInjected = true;
  }

  render() {
    const tabs = Array.from(this.children).filter((child) => child.tagName.toLowerCase() === "x-tab");
    if (tabs.length === 0) return;

    const instanceId = tabsCounter++;
    const activeIndex = Math.max(
      0,
      tabs.findIndex((tab) => tab.hasAttribute("active")),
    );

    const header = document.createElement("div");
    header.className = "x-tabs-header";
    header.setAttribute("role", "tablist");

    const panelsContainer = document.createElement("div");
    panelsContainer.className = "x-tabs-panels";

    tabs.forEach((tab, index) => {
      const title = tab.getAttribute("title") || `Tab ${index + 1}`;
      const syncId = tab.getAttribute("sync-id") || "";
      const selected = index === activeIndex;

      const button = document.createElement("button");
      button.className = "x-tabs-tab";
      button.type = "button";
      button.setAttribute("role", "tab");
      button.id = `x-tabs-${instanceId}-tab-${index}`;
      button.setAttribute("aria-controls", `x-tabs-${instanceId}-panel-${index}`);
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
      button.dataset.index = String(index);
      if (syncId) button.dataset.syncId = syncId;
      button.textContent = title;
      header.append(button);

      const panel = document.createElement("div");
      panel.className = "x-tabs-panel content";
      panel.setAttribute("role", "tabpanel");
      panel.id = `x-tabs-${instanceId}-panel-${index}`;
      panel.setAttribute("aria-labelledby", button.id);
      panel.dataset.index = String(index);
      panel.hidden = !selected;
      panel.append(...Array.from(tab.childNodes));
      panelsContainer.append(panel);
    });

    const indicator = document.createElement("span");
    indicator.className = "x-tabs-indicator";
    indicator.setAttribute("aria-hidden", "true");
    header.append(indicator);

    this.replaceChildren(header, panelsContainer);
  }

  setupListeners() {
    this.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      const button = target?.closest(".x-tabs-tab");
      if (!button || button.closest("x-tabs") !== this) return;

      this.activateTab(Number(button.dataset.index), { animate: true, scrollIntoView: true });
      this.syncRelatedTabs(button.dataset.syncId);
    });

    this.addEventListener("keydown", (event) => {
      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      const button = target?.closest(".x-tabs-tab");
      if (!button || button.closest("x-tabs") !== this) return;

      const buttons = this.tabButtons;
      const currentIndex = buttons.indexOf(button);
      let nextIndex = currentIndex;

      switch (event.key) {
        case "ArrowLeft":
        case "ArrowUp":
          nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
          break;
        case "ArrowRight":
        case "ArrowDown":
          nextIndex = (currentIndex + 1) % buttons.length;
          break;
        case "Home":
          nextIndex = 0;
          break;
        case "End":
          nextIndex = buttons.length - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      buttons[nextIndex]?.focus();
      this.activateTab(nextIndex, { animate: true, scrollIntoView: true });
      this.syncRelatedTabs(buttons[nextIndex]?.dataset.syncId);
    });

    const header = this.headerEl;
    if (header) {
      let frame = 0;
      header.addEventListener(
        "scroll",
        () => {
          if (frame) return;
          frame = requestAnimationFrame(() => {
            frame = 0;
            this.syncOverflowFade();
          });
        },
        { passive: true },
      );

      if (typeof ResizeObserver === "function") {
        this._resizeObserver = new ResizeObserver(() => {
          this.syncIndicator({ animate: false });
          this.syncOverflowFade();
        });
        this._resizeObserver.observe(header);
      }
    }

    document.fonts?.ready
      .then(() => {
        if (!this.isConnected) return;
        this.syncIndicator({ animate: false });
        this.syncOverflowFade();
      })
      .catch(() => {});
  }

  get headerEl() {
    return this.querySelector(":scope > .x-tabs-header");
  }

  get indicatorEl() {
    return this.querySelector(":scope > .x-tabs-header > .x-tabs-indicator");
  }

  get tabButtons() {
    return Array.from(this.querySelectorAll(":scope > .x-tabs-header > .x-tabs-tab"));
  }

  get tabPanels() {
    return Array.from(this.querySelectorAll(":scope > .x-tabs-panels > .x-tabs-panel"));
  }

  syncIndicator({ animate = false } = {}) {
    const indicator = this.indicatorEl;
    const activeButton = this.tabButtons.find((button) => button.getAttribute("aria-selected") === "true");
    if (!indicator || !activeButton || !activeButton.offsetWidth) return;

    indicator.classList.toggle("is-animated", animate);
    indicator.style.transform = `translate3d(${activeButton.offsetLeft}px, 0, 0)`;
    indicator.style.width = `${activeButton.offsetWidth}px`;
    indicator.classList.add("is-visible");
  }

  syncOverflowFade() {
    const header = this.headerEl;
    if (!header) return;
    const overflow = header.scrollWidth - header.clientWidth > 2;
    if (!overflow) {
      delete header.dataset.fade;
      return;
    }
    const left = header.scrollLeft > 2;
    const right = header.scrollLeft < header.scrollWidth - header.clientWidth - 2;
    if (left && right) header.dataset.fade = "both";
    else if (left) header.dataset.fade = "left";
    else if (right) header.dataset.fade = "right";
    else delete header.dataset.fade;
  }

  activateTab(index, { animate = true, scrollIntoView = false } = {}) {
    if (!Number.isInteger(index)) return;

    const buttons = this.tabButtons;
    const panels = this.tabPanels;
    const prevIndex = buttons.findIndex((button) => button.getAttribute("aria-selected") === "true");
    if (prevIndex === index) return;

    buttons.forEach((button, buttonIndex) => {
      const selected = buttonIndex === index;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });

    panels.forEach((panel, panelIndex) => {
      panel.hidden = panelIndex !== index;
    });

    this.syncIndicator({ animate });

    const activeButton = buttons[index];
    if (scrollIntoView && activeButton) {
      const header = this.headerEl;
      if (header && header.scrollWidth > header.clientWidth + 2) {
        const targetLeft = activeButton.offsetLeft - (header.clientWidth - activeButton.offsetWidth) / 2;
        header.scrollTo({
          left: Math.max(0, targetLeft),
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      }
    }

    const activePanel = panels[index];
    if (animate && activePanel && !matchMedia("(prefers-reduced-motion: reduce)").matches && typeof activePanel.animate === "function") {
      this._panelAnim?.cancel();
      this._panelAnim = activePanel.animate(
        [
          { opacity: 0.2, transform: "translate3d(0, 3px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 160, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  }

  syncRelatedTabs(syncId) {
    if (!syncId) return;

    document.querySelectorAll(".x-tabs-tab[data-sync-id]").forEach((button) => {
      if (button.dataset.syncId !== syncId) return;

      const tabs = button.closest("x-tabs");
      if (!tabs || tabs === this) return;
      tabs.activateTab(Number(button.dataset.index), { animate: true, scrollIntoView: false });
    });
  }
}

class Tab extends HTMLElement {}

if (!customElements.get("x-tabs")) customElements.define("x-tabs", Tabs);
if (!customElements.get("x-tab")) customElements.define("x-tab", Tab);

export { Tab, Tabs };
