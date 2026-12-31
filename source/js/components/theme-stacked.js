const PREVIEW_COLORS = [
  "rosewater", "mauve", "red", "peach", "yellow", "green", "teal", "blue", "lavender",
  "title-text-color", "body-text-color", "sub-text-color", "overlay1", "overlay0", "surface1", "surface0",
];

const STYLES = `
:host{display:block;width:100%;padding:2rem 0}
*{box-sizing:border-box}
.stacked-container{display:flex;flex-direction:column;align-items:center;gap:1rem;width:100%;max-width:1100px;margin:0 auto}
.card-stack{position:relative;width:100%;padding:40px 0;perspective:1200px;overflow:hidden;display:grid;place-items:center}
.card-stack:focus-visible{outline:2px solid var(--blue);outline-offset:-2px}
.theme-card{grid-area:1/1;position:relative;width:min(550px,90%);background:var(--base);border:2px solid var(--surface0);border-radius:16px;padding:1.5rem;cursor:grab;transition:transform .5s cubic-bezier(.4,0,.2,1),opacity .5s cubic-bezier(.4,0,.2,1);box-shadow:0 4px 20px rgba(0,0,0,.3);user-select:none;touch-action:pan-y;opacity:0;transform:scale(.8) translateX(200px);pointer-events:none;contain:layout style}
.theme-card.active{opacity:1;transform:scale(1) translateX(0) translateZ(0);z-index:10;pointer-events:auto;box-shadow:0 8px 32px rgba(0,0,0,.4)}
.theme-card.prev{opacity:.6;transform:scale(.85) translateX(-150px) rotateY(10deg);z-index:5;pointer-events:auto}
.theme-card.next{opacity:.6;transform:scale(.85) translateX(150px) rotateY(-10deg);z-index:5;pointer-events:auto}
.theme-card.hidden{opacity:0;transform:scale(.7) translateX(0);z-index:0}
@media (max-width:640px){.theme-card{width:min(340px,90%)}.theme-card.prev{transform:scale(.9) translateY(-15%) translateZ(-50px)}.theme-card.next{transform:scale(.9) translateY(15%) translateZ(-100px)}}
.card-title{font-family:var(--font-handwritten);font-size:2em;font-weight:600;color:var(--title-text-color);margin:0 0 1rem;text-align:center}
.color-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;margin-bottom:1.25rem}
@media (max-width:640px){.color-grid{grid-template-columns:repeat(4,1fr)}}
.color-swatch{aspect-ratio:1;border-radius:8px;background:var(--color);border:1px solid var(--surface1);cursor:pointer;transition:transform .2s ease}
.color-swatch:hover{transform:scale(1.12)}
.card-footer{display:flex;justify-content:center}
.apply-btn{padding:.55rem 1.35rem;border-radius:8px;border:1px solid var(--surface1);background:var(--surface0);color:var(--title-text-color);font-size:.875rem;font-weight:500;cursor:pointer;transition:transform .15s ease,background-color .2s ease}
.apply-btn:hover{border-color:var(--overlay0)}
.apply-btn.applied{background:var(--mauve);color:var(--base);border-color:var(--mauve)}
.controls{display:flex;align-items:center;gap:1rem}
.nav-btn{width:36px;height:36px;border-radius:50%;border:1px solid var(--surface1);background:var(--base);color:var(--title-text-color);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:border-color .2s ease,color .2s ease,transform .15s ease}
.nav-btn:hover{border-color:var(--overlay0);color:var(--mauve)}
.nav-btn:active{transform:scale(.95)}
.dots{display:flex;gap:8px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--surface0);border:none;cursor:pointer;transition:width .2s ease,background-color .2s ease;padding:0;margin:0;display:inline-block}
.dot.active{background:var(--mauve);width:24px;border-radius:4px}
.dot:hover{background:var(--overlay0)}
.stacked-container[data-navigation-input="keyboard"] .theme-card,.stacked-container[data-navigation-input="keyboard"] .dot{transition:none}
.stacked-container[data-navigation-input="drag"] .theme-card{transition:transform 420ms var(--ease-out),opacity 240ms var(--ease-out)}
.card-stack[data-dragging] .theme-card,.card-stack[data-dragging] .theme-card *{cursor:grabbing}
@media (prefers-reduced-motion:reduce){.stacked-container[data-navigation-input="drag"] .theme-card{transition:opacity 160ms ease}}
`;

function getThemeOptions() {
  const cfg = window.__GNIX_THEME_CONFIG__;
  return Array.isArray(cfg?.themes) ? cfg.themes.filter((t) => t.value !== cfg.defaultTheme).map((t) => ({ id: t.value, name: t.name })) : [];
}

class ThemeStackedElement extends HTMLElement {
  constructor() {
    super();
    this._currentIndex = 0;
    this._cards = [];
    this._isVisible = false;
    this._themeData = {};
    this._themes = [];
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this._themes = getThemeOptions();
    if (!this._themes.length) return;
    this._observer = new IntersectionObserver((e) => { this._isVisible = e[0].isIntersecting; });
    this._observer.observe(this);
    this.loadThemeData();
    this.shadowRoot.innerHTML = `<style>${STYLES}</style>
      <div class="stacked-container">
        <div class="card-stack" id="card-stack" tabindex="0" role="group" aria-label="Theme previews"></div>
        <div class="controls">
          <button class="nav-btn" id="prev-btn" aria-label="Previous theme"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></button>
          <div class="dots" id="dots"></div>
          <button class="nav-btn" id="next-btn" aria-label="Next theme"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg></button>
        </div>
      </div>`;
    this._stackedContainer = this.shadowRoot.querySelector(".stacked-container");
    this._cardStack = this.shadowRoot.querySelector("#card-stack");
    this._dotsContainer = this.shadowRoot.querySelector("#dots");
    this.renderCards();
    this.renderDots();
    this.attachEvents();
    const idx = this._themes.findIndex((t) => t.id === this.getCurrentTheme());
    this.goTo(idx !== -1 ? idx : 0, false);
  }

  disconnectedCallback() {
    this._observer?.disconnect();
    this._cardStack?.removeEventListener("keydown", this._keyHandler);
    this._dragEvents?.abort();
    this._finishDrag(false);
  }

  loadThemeData() {
    if (window.__cachedThemeData && this._themes.every((t) => window.__cachedThemeData[t.id])) {
      this._themeData = window.__cachedThemeData;
      return;
    }
    const container = document.createElement("div");
    container.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;overflow:hidden;";
    const samples = this._themes.map((theme) => {
      const sample = document.createElement("div");
      sample.setAttribute("data-theme", theme.id);
      container.appendChild(sample);
      return { theme, sample };
    });
    document.body.appendChild(container);
    try {
      for (const { theme, sample } of samples) {
        const cs = getComputedStyle(sample);
        this._themeData[theme.id] = Object.fromEntries(PREVIEW_COLORS.map((c) => [c, cs.getPropertyValue(`--${c}`).trim()]).filter(([, v]) => v));
      }
    } finally {
      container.remove();
    }
    window.__cachedThemeData = this._themeData;
  }

  renderCards() {
    const current = this.getCurrentTheme();
    this._cardStack.innerHTML = this._themes
      .map((theme, i) => {
        const colors = this._themeData[theme.id] || {};
        const vars = Object.entries(colors).map(([k, v]) => `--${k}:${v}`).join(";");
        const swatches = PREVIEW_COLORS.map((c) => `<div class="color-swatch" data-color="${c}" data-value="${colors[c] || "transparent"}" style="--color:${colors[c] || "transparent"}"></div>`).join("");
        const active = current === theme.id;
        return `<div class="theme-card" data-index="${i}" data-theme="${theme.id}" style="${vars}"><h4 class="card-title">${theme.name}</h4><div class="color-grid">${swatches}</div><div class="card-footer"><button class="apply-btn${active ? " applied" : ""}" data-theme="${theme.id}">${active ? "Applied ✓" : "Apply"}</button></div></div>`;
      })
      .join("");
    this._cards = [...this._cardStack.querySelectorAll(".theme-card")];
  }

  renderDots() {
    this._dotsContainer.innerHTML = this._themes.map((_, i) => `<button class="dot" data-index="${i}" aria-label="Go to theme ${i + 1}"></button>`).join("");
    this._dotsContainer.querySelectorAll(".dot").forEach((dot, i) => dot.addEventListener("click", (e) => this.goTo(i, true, e.detail === 0 ? "keyboard" : "pointer")));
  }

  goTo(index, animate = true, input = "pointer") {
    if (!this._themes.length) return;
    this._stackedContainer.dataset.navigationInput = input;
    this._finishDrag(false);
    const total = this._themes.length;
    this._currentIndex = ((index % total) + total) % total;
    const distClass = { 0: "active", "-1": "prev", 1: "next" };
    this._cards.forEach((card, i) => {
      const d = (i - this._currentIndex + total) % total;
      card.className = `theme-card ${distClass[d === 0 ? 0 : d === 1 ? 1 : d === total - 1 ? -1 : 2] ?? "hidden"}`;
    });
    this._dotsContainer.querySelectorAll(".dot").forEach((dot, i) => dot.classList.toggle("active", i === this._currentIndex));
    if (animate) this.dispatchEvent(new CustomEvent("themeChange", { detail: { index: this._currentIndex, theme: this._themes[this._currentIndex] } }));
  }

  attachEvents() {
    this.shadowRoot.querySelector("#prev-btn").addEventListener("click", (e) => this.goTo(this._currentIndex - 1, true, e.detail === 0 ? "keyboard" : "pointer"));
    this.shadowRoot.querySelector("#next-btn").addEventListener("click", (e) => this.goTo(this._currentIndex + 1, true, e.detail === 0 ? "keyboard" : "pointer"));
    this._cardStack.addEventListener("click", (e) => {
      const swatch = e.target.closest(".color-swatch");
      if (swatch) {
        e.stopPropagation();
        const hex = (swatch.dataset.value || "").replace("#", "");
        if (hex && hex !== "transparent") window.open(`https://www.colorhexa.com/${hex}`, "_blank");
        return;
      }
      const btn = e.target.closest(".apply-btn");
      if (btn) { e.stopPropagation(); this.applyTheme(btn.dataset.theme, e.detail === 0 ? "keyboard" : "pointer"); return; }
      const card = e.target.closest(".theme-card");
      if (card && !card.classList.contains("active")) this.goTo(Number(card.dataset.index), true, e.detail === 0 ? "keyboard" : "pointer");
    });

    this._keyHandler = (e) => {
      if (e.target !== this._cardStack || !this._isVisible || !this._themes.length || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); this.goTo(this._currentIndex - 1, true, "keyboard"); }
      else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); this.goTo(this._currentIndex + 1, true, "keyboard"); }
      else if (e.key === "Enter") { e.preventDefault(); this.applyTheme(this._themes[this._currentIndex].id, "keyboard"); }
    };
    this._cardStack.addEventListener("keydown", this._keyHandler);

    this._dragEvents = new AbortController();
    const { signal } = this._dragEvents;
    this._cardStack.addEventListener("pointerdown", (e) => {
      if (this._drag || !e.isPrimary || e.button !== 0 || !this._isVisible || this._themes.length < 2) return;
      this._suppressDragClick = false;
      const card = e.target.closest(".theme-card.active");
      if (card) this._drag = { pointerId: e.pointerId, card, startX: e.clientX, startY: e.clientY, offset: 0, locked: false, samples: [{ x: e.clientX, time: e.timeStamp }] };
    }, { signal });
    window.addEventListener("pointermove", (e) => this._moveDrag(e), { signal, passive: false });
    window.addEventListener("pointerup", (e) => { if (e.pointerId === this._drag?.pointerId) { if (this._drag.locked) this._moveDrag(e); this._finishDrag(true); } }, { signal });
    window.addEventListener("pointercancel", (e) => { if (e.pointerId === this._drag?.pointerId) this._finishDrag(false); }, { signal });
    this._cardStack.addEventListener("lostpointercapture", (e) => { if (e.target === this._cardStack && e.pointerId === this._drag?.pointerId) this._finishDrag(false); }, { signal });
    window.addEventListener("blur", () => this._finishDrag(false), { signal });
    this._cardStack.addEventListener("click", (e) => {
      if (!this._suppressDragClick || e.detail === 0) return;
      this._suppressDragClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, { signal, capture: true });
  }

  _moveDrag(e) {
    const drag = this._drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
    if (!drag.locked) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) { this._finishDrag(false); return; }
      const t = getComputedStyle(drag.card).transform;
      drag.transform = t === "none" ? "" : t;
      drag.card.style.transition = "none";
      drag.locked = true;
      this._stackedContainer.dataset.navigationInput = "drag";
      this._cardStack.dataset.dragging = "";
      this._cardStack.setPointerCapture(e.pointerId);
      this._cardStack.focus({ preventScroll: true });
    }
    if (e.cancelable) e.preventDefault();
    drag.offset = dx;
    drag.card.style.transform = `translateX(${dx}px) ${drag.transform}`;
    drag.samples.push({ x: e.clientX, time: e.timeStamp });
    while (drag.samples.length > 2 && drag.samples[0].time < e.timeStamp - 100) drag.samples.shift();
  }

  _finishDrag(commit) {
    const drag = this._drag;
    if (!drag) return;
    this._drag = null;
    delete this._cardStack.dataset.dragging;
    if (this._cardStack.hasPointerCapture(drag.pointerId)) this._cardStack.releasePointerCapture(drag.pointerId);
    if (!drag.locked) return;
    this._suppressDragClick = true;
    void getComputedStyle(drag.card).transform;
    drag.card.style.removeProperty("transition");
    drag.card.style.removeProperty("transform");
    const first = drag.samples[0], last = drag.samples.at(-1);
    const v = (last.x - first.x) / Math.max(1, last.time - first.time);
    const dir = Math.abs(v) > 0.5 ? Math.sign(v) : Math.abs(drag.offset) > 50 ? Math.sign(drag.offset) : 0;
    if (commit && dir) this.goTo(this._currentIndex - dir, true, "drag");
  }

  getCurrentTheme() {
    if (typeof window.getResolvedTheme === "function") return window.getResolvedTheme();
    return document.documentElement.getAttribute("data-theme") || window.__GNIX_THEME_CONFIG__?.systemTheme?.dark || this._themes[0]?.id;
  }

  applyTheme(themeId, input = "pointer") {
    if (!window.applyTheme) return;
    window.applyTheme(themeId, true);
    this._cards.forEach((card, i) => {
      const btn = card.querySelector(".apply-btn");
      const match = this._themes[i].id === themeId;
      btn.classList.toggle("applied", match);
      btn.textContent = match ? "Applied ✓" : "Apply Theme";
    });
    const btn = this._cards[this._currentIndex].querySelector(".apply-btn");
    if (input !== "keyboard") {
      btn.style.transform = "scale(0.95)";
      setTimeout(() => { btn.style.transform = ""; }, 150);
    }
  }
}

if (!customElements.get("theme-stacked")) customElements.define("theme-stacked", ThemeStackedElement);
