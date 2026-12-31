((window, document) => {
  const runWhenActivated = (cb) => (window.__gnixPrerender?.runWhenActivated || ((fn) => fn()))(cb);
  const whenReady = (cb) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", cb, { once: true }) : cb());

  const themeConfig = window.__GNIX_THEME_CONFIG__ || {};
  const THEME_DEFAULTS = themeConfig.defaultPreferences || { mode: "system", light: "mono_light", dark: "mono_dark" };
  const getTheme = () => (typeof window.getThemePreferences === "function" ? window.getThemePreferences() : { ...THEME_DEFAULTS });
  const setTheme = (prefs) => typeof window.applyThemePreferences === "function" && window.applyThemePreferences(prefs, true);

  const fontCfg = window.__GNIX_ARTICLE_FONT_CONFIG__ || {};
  const STORAGE_KEY = fontCfg.storageKey || "gnix-article-font";
  const DEFAULTS = fontCfg.defaultSettings || { type: "sans-serif", weight: "regular", width: "narrow" };
  const FONT_OPTS = new Set(fontCfg.fontOptions || ["sans-serif", "serif", "mono", "handwriting"]);
  const WEIGHT_OPTS = new Set(fontCfg.weightOptions || ["light", "regular", "medium"]);
  const WIDTH_OPTS = new Set(fontCfg.widthOptions || ["narrow", "medium-narrow", "medium", "medium-wide", "wide"]);
  const FAMILY_OPTS = fontCfg.customFonts?.familyOptions || { serif: "--font-serif", "sans-serif": "--font-sans-serif", mono: "--font-mono", handwriting: "--font-handwritten" };
  const IMPORT_LIMIT = fontCfg.customFonts?.importLimit ?? 6;
  const CUSTOM_LINK_SEL = 'link[data-gnix-custom-font="true"]';
  const fontUtils = () => window.__GNIX_ARTICLE_FONT_UTILS__ || {};

  let defaultFamiliesCache = null;
  function getDefaultFamilies() {
    if (defaultFamiliesCache) return defaultFamiliesCache;
    const html = document.documentElement;
    const saved = {};
    for (const cssVar of Object.values(FAMILY_OPTS)) {
      const inline = html.style.getPropertyValue(cssVar);
      if (inline) {
        saved[cssVar] = inline;
        html.style.removeProperty(cssVar);
      }
    }
    const cs = getComputedStyle(html);
    defaultFamiliesCache = Object.fromEntries(Object.keys(FAMILY_OPTS).map((k) => [k, cs.getPropertyValue(FAMILY_OPTS[k]).trim()]));
    for (const [k, v] of Object.entries(saved)) html.style.setProperty(k, v);
    return defaultFamiliesCache;
  }

  function normalizeCustomFonts(value = {}) {
    const u = fontUtils();
    return u.normalizeCustomFonts ? u.normalizeCustomFonts(value, FAMILY_OPTS, IMPORT_LIMIT, fontCfg.customFonts?.presets) : { imports: [], families: {}, presets: [] };
  }

  function applyCustomFonts(customFonts) {
    const u = fontUtils();
    u.applyFontPresets?.(customFonts.presets, fontCfg.customFonts?.presets);
    u.applyCustomFontImports?.(customFonts.imports, CUSTOM_LINK_SEL);
    if (u.applyCustomFontFamilies) {
      u.applyCustomFontFamilies(document.documentElement, u.resolveCustomFontFamilies(customFonts, fontCfg.customFonts?.presets), FAMILY_OPTS);
    }
  }

  function normalizeSettings(v = {}) {
    const c = v || {};
    return {
      type: FONT_OPTS.has(c.type) ? c.type : DEFAULTS.type,
      weight: WEIGHT_OPTS.has(c.weight) ? c.weight : DEFAULTS.weight,
      width: WIDTH_OPTS.has(c.width) ? c.width : DEFAULTS.width,
      customFonts: normalizeCustomFonts(c.customFonts),
    };
  }

  function getArticleFontSettings() {
    try { return normalizeSettings(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch { return normalizeSettings(); }
  }

  function saveSettings(settings) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
  }

  function applySettings(settings) {
    const html = document.documentElement;
    applyCustomFonts(settings.customFonts);
    delete html.dataset.articleFontSize;
    delete html.dataset.articleSpacing;
    html.dataset.articleFontFamily = settings.type;
    html.dataset.articleFontWeight = settings.weight;
    html.dataset.articleWidth = settings.width;
    window.dispatchEvent(new CustomEvent("gnix:article-font-settings-change", { detail: settings }));
  }

  function syncSegmentedGroup(group, { animate = false } = {}) {
    const thumb = group.querySelector(":scope > .segmented__thumb");
    const active = group.querySelector(':scope > .segmented__cell[aria-pressed="true"], :scope > .segmented__cell.is-active');
    if (!thumb) return;
    if (!active || !active.offsetWidth || !active.offsetHeight) {
      thumb.classList.remove("is-visible");
      return;
    }
    const alreadyVisible = thumb.classList.contains("is-visible");
    thumb.classList.toggle("is-animated", animate && alreadyVisible);
    thumb.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
    thumb.style.width = `${active.offsetWidth}px`;
    thumb.style.height = `${active.offsetHeight}px`;
    thumb.classList.add("is-visible");
  }

  function syncSegmented(root, { animate = false } = {}) {
    root.querySelectorAll("[data-segmented]").forEach((group) => syncSegmentedGroup(group, { animate }));
  }

  function initSegmentedIndicators(root) {
    const groups = [...root.querySelectorAll("[data-segmented]")];
    if (!groups.length) return;
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) syncSegmentedGroup(entry.target, { animate: false });
      });
      groups.forEach((group) => ro.observe(group));
    }
    const popover = root.closest("[popover]");
    popover?.addEventListener("toggle", (e) => {
      if (e.newState === "open") requestAnimationFrame(() => syncSegmented(root, { animate: false }));
    });
    document.fonts?.ready.then(() => syncSegmented(root, { animate: false })).catch(() => {});
  }

  function initThemePreferences(root) {
    const modeButtons = root.querySelectorAll("[data-theme-mode]");
    const schemeSelects = root.querySelectorAll(".theme-scheme-select[data-theme-scheme-kind]");
    const sync = (prefs = getTheme(), { animate = false } = {}) => {
      modeButtons.forEach((btn) => {
        const active = btn.dataset.themeMode === prefs.mode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      schemeSelects.forEach((sel) => {
        const val = prefs[sel.dataset.themeSchemeKind];
        if (val) sel.value = val;
      });
      syncSegmented(root, { animate });
    };
    modeButtons.forEach((btn) => btn.addEventListener("click", () => setTheme({ ...getTheme(), mode: btn.dataset.themeMode })));
    schemeSelects.forEach((sel) => sel.addEventListener("change", () => setTheme({ ...getTheme(), [sel.dataset.themeSchemeKind]: sel.value })));
    window.addEventListener("gnix:theme-change", (e) => sync(e.detail?.preferences || getTheme(), { animate: true }));
    sync(getTheme(), { animate: false });
  }

  function initArticleFontPreferences(root) {
    let settings = getArticleFontSettings();
    let suppressSync = false;
    const widthButtons = root.querySelectorAll(".font-width-btn");
    const typeButtons = root.querySelectorAll(".font-type-btn");
    const weightButtons = root.querySelectorAll(".font-weight-btn");
    const customForm = root.querySelector(".font-custom-form");
    const importInput = root.querySelector(".font-custom-imports");
    const familyInputs = root.querySelectorAll(".font-custom-family-input");
    const presetInputs = root.querySelectorAll("[data-font-preset]");
    const presetMsgs = root.querySelector("[data-font-preset-messages]");
    const presets = fontCfg.customFonts?.presets || [];
    const hasCustomUI = Boolean(importInput || familyInputs.length);
    const pendingCopy = new Set();

    const setBtns = (btns, pred) => btns.forEach((b) => { const a = pred(b); b.classList.toggle("is-active", a); b.setAttribute("aria-pressed", String(a)); });
    const syncApplyBtn = (id, state) => {
      const btn = root.querySelector(`[data-font-preset-apply="${id}"]`);
      const preset = presets.find((p) => p.id === id);
      if (!btn || !preset) return;
      const available = state === "ready" || state === "uncached";
      btn.hidden = !available;
      if (!available) return;
      const currentFamily = settings.customFonts.families?.[preset.type] || "";
      const applied = currentFamily === preset.family || currentFamily === preset.name;
      btn.dataset.applied = String(applied);
      btn.textContent = applied ? (presetMsgs?.dataset.applied || "Current") : (presetMsgs?.dataset.apply || "Apply");
    };
    const setPresetStatus = (id, state, { loaded, total } = {}) => {
      const el = root.querySelector(`[data-font-preset-state="${id}"]`);
      const row = root.querySelector(`[data-font-preset-row="${id}"]`);
      const nextState = state || "idle";
      if (row) {
        row.dataset.state = nextState;
        if (nextState === "loading" && Number.isFinite(total) && total > 0) {
          row.style.setProperty("--preset-progress", String(Math.max(0.08, Math.min(1, loaded / total))));
        } else {
          row.style.removeProperty("--preset-progress");
        }
      }
      if (el) {
        el.dataset.state = nextState;
        if (nextState === "loading" && Number.isFinite(total) && total > 0) {
          const base = (presetMsgs?.dataset.loading || "Downloading…").replace(/…$/, "");
          el.textContent = `${base} ${loaded}/${total}`;
        } else {
          el.textContent = presetMsgs?.dataset[nextState] || "";
        }
      }
      syncApplyBtn(id, nextState);
    };

    const syncUI = ({ animate = false } = {}) => {
      setBtns(typeButtons, (b) => b.dataset.font === settings.type);
      setBtns(weightButtons, (b) => b.dataset.weight === settings.weight);
      setBtns(widthButtons, (b) => b.dataset.width === settings.width);
      presetInputs.forEach((input) => {
        const id = input.dataset.fontPreset;
        input.checked = settings.customFonts.presets?.includes(id) || false;
        if (!input.checked) setPresetStatus(id, "");
        else {
          const state = root.querySelector(`[data-font-preset-state="${id}"]`)?.dataset.state || "idle";
          syncApplyBtn(id, state);
        }
      });
      syncSegmented(root, { animate });
    };

    const syncCustomUI = () => {
      if (!hasCustomUI) return;
      const cf = normalizeCustomFonts(settings.customFonts);
      const defs = getDefaultFamilies();
      if (importInput) importInput.value = cf.imports.join("\n");
      familyInputs.forEach((input) => {
        input.value = cf.families[input.dataset.fontFamily] || defs[input.dataset.fontFamily] || "";
      });
    };

    const commit = (next) => {
      settings = normalizeSettings(next);
      saveSettings(settings);
      suppressSync = true;
      applySettings(settings);
      suppressSync = false;
      syncUI({ animate: true });
    };

    const commitCustom = () => {
      const families = Object.fromEntries(Array.from(familyInputs, (i) => [i.dataset.fontFamily, i.value]));
      const checked = Array.from(presetInputs).filter((i) => i.checked).map((i) => i.dataset.fontPreset);
      commit({ ...settings, customFonts: normalizeCustomFonts({ imports: importInput?.value || "", families, presets: checked }) });
      syncCustomUI();
    };

    typeButtons.forEach((b) => b.addEventListener("click", () => FONT_OPTS.has(b.dataset.font) && commit({ ...settings, type: b.dataset.font })));
    weightButtons.forEach((b) => b.addEventListener("click", () => WEIGHT_OPTS.has(b.dataset.weight) && commit({ ...settings, weight: b.dataset.weight })));
    widthButtons.forEach((b) => b.addEventListener("click", () => WIDTH_OPTS.has(b.dataset.width) && commit({ ...settings, width: b.dataset.width })));

    window.addEventListener("gnix:font-preset-state", (e) => {
      const { id, state, loaded, total } = e.detail || {};
      if (!presets.some((p) => p.id === id)) return;
      setPresetStatus(id, settings.customFonts.presets?.includes(id) ? state : "", { loaded, total });
      if (!pendingCopy.has(id) || (state !== "ready" && state !== "uncached")) return;
      pendingCopy.delete(id);
      const preset = presets.find((p) => p.id === id);
      if (preset && navigator.clipboard) {
        navigator.clipboard.writeText(preset.name).catch(() => {});
      }
    });

    root.querySelectorAll("[data-font-preset-apply]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const preset = presets.find((p) => p.id === btn.dataset.fontPresetApply);
        if (!preset) return;
        const nextFamilies = { ...settings.customFonts.families, [preset.type]: preset.family };
        commit({ ...settings, customFonts: { ...settings.customFonts, families: nextFamilies } });
        syncCustomUI();
      }),
    );

    presetInputs.forEach((input) =>
      input.addEventListener("change", () => {
        setPresetStatus(input.dataset.fontPreset, input.checked ? "loading" : "");
        if (input.checked) pendingCopy.add(input.dataset.fontPreset);
        else pendingCopy.delete(input.dataset.fontPreset);
        commitCustom();
      }),
    );

    if (customForm) {
      customForm.addEventListener("submit", (e) => { e.preventDefault(); commitCustom(); });
      [importInput, ...familyInputs].forEach((i) => i?.addEventListener("change", commitCustom));
      familyInputs.forEach((i) => i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); commitCustom(); } }));
    }

    root.querySelector(".font-custom-reset")?.addEventListener("click", () => {
      commit({ ...settings, customFonts: { imports: [], families: {}, presets: [] } });
      syncCustomUI();
    });

    root.querySelectorAll("[data-preference-reset-all]").forEach((btn) =>
      btn.addEventListener("click", () => {
        setTheme({ ...THEME_DEFAULTS });
        commit({ ...DEFAULTS, customFonts: { imports: [], families: {}, presets: [] } });
        syncCustomUI();
      }),
    );

    window.addEventListener("gnix:article-font-settings-change", (e) => {
      if (suppressSync || !e.detail) return;
      settings = normalizeSettings(e.detail);
      syncUI({ animate: true });
      syncCustomUI();
    });

    suppressSync = true;
    applySettings(settings);
    suppressSync = false;
    syncUI({ animate: false });
    syncCustomUI();
  }

  function initNavigationControls(root) {
    const closePopup = () => root.closest("[popover]")?.hidePopover?.();
    root.addEventListener("click", (e) => e.target.closest("a[href]") && closePopup());
    root.querySelectorAll("[data-language-option]").forEach((btn) =>
      btn.addEventListener("click", () => { if (btn.dataset.languageOption) { closePopup(); window.location.assign(btn.dataset.languageOption); } }),
    );
    root.querySelectorAll("[data-preference-back]").forEach((btn) =>
      btn.addEventListener("click", () => (window.history.length > 1 ? window.history.back() : window.location.assign(btn.dataset.homeUrl || "/"))),
    );
  }

  function initRoot(root) {
    if (!root || root.dataset.bound === "true") return;
    root.dataset.bound = "true";
    initSegmentedIndicators(root);
    initThemePreferences(root);
    initArticleFontPreferences(root);
    initNavigationControls(root);
  }

  window.gnixPreferences = {
    getArticleFontSettings,
    setArticleFontSettings(patch) {
      const settings = normalizeSettings({ ...getArticleFontSettings(), ...patch });
      saveSettings(settings);
      applySettings(settings);
      return settings;
    },
  };

  whenReady(() => runWhenActivated(() => document.querySelectorAll("[data-preferences-page]").forEach(initRoot)));
})(window, document);
