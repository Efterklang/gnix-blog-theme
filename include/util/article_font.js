const STORAGE_KEY = "gnix-article-font";

const DEFAULT_SETTINGS = Object.freeze({
  type: "sans-serif",
  weight: "regular",
  width: "narrow",
});

const FONT_OPTIONS = Object.freeze(["sans-serif", "serif", "mono", "handwriting"]);
const WEIGHT_OPTIONS = Object.freeze(["light", "regular", "medium"]);
const WIDTH_OPTIONS = Object.freeze(["narrow", "medium-narrow", "medium", "medium-wide", "wide"]);

const CUSTOM_FONT_FAMILY_OPTIONS = Object.freeze({
  serif: "--font-serif",
  "sans-serif": "--font-sans-serif",
  mono: "--font-mono",
  handwriting: "--font-handwritten",
});

const CUSTOM_FONT_IMPORT_LIMIT = 6;
const CUSTOM_FONT_PRESETS = Object.freeze([
  {
    id: "elms-sans",
    type: "sans-serif",
    name: "Elms Sans",
    family: '"Elms Sans", system-ui, sans-serif',
    css: "https://fonts.googleapis.com/css2?family=Elms+Sans:ital,wght@0,100..900;1,100..900&display=swap",
  },
  { id: "geist", type: "sans-serif", name: "Geist", family: '"Geist", system-ui, sans-serif', css: "https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap" },
  {
    id: "geist-mono",
    type: "mono",
    name: "Geist Mono",
    family: '"Geist Mono", "SF Mono", Consolas, monospace',
    css: "https://fonts.googleapis.com/css2?family=Geist+Mono:ital,wght@0,100..900;1,100..900&display=swap",
  },
  { id: "lekton", type: "mono", name: "Lekton", family: '"Lekton", ui-monospace, monospace', css: "https://fonts.googleapis.com/css2?family=Lekton:ital,wght@0,400;0,700;1,400;1,700&display=swap" },
  { id: "maple-mono-nf-cn", type: "mono", name: "Maple Mono NF CN", family: '"Maple Mono NF CN", ui-monospace, monospace', css: "https://fontsapi.zeoseven.com/442/main/result.css" },
  { id: "chill-kai", type: "serif", name: "ChillKai", family: '"ChillKai", serif', css: "https://fontsapi.zeoseven.com/5/main/result.css" },
  { id: "noto-serif-sc", type: "serif", name: "Noto Serif SC", family: '"Noto Serif SC", serif', css: "https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@200..900&display=swap" },
  { id: "ping-fang-zhui-guang", type: "handwriting", name: "PING FANG ZHUI GUANG", family: '"PING FANG ZHUI GUANG", cursive', css: "https://fontsapi.zeoseven.com/505/main/result.css" },
]);

function getClientArticleFontConfig() {
  return {
    storageKey: STORAGE_KEY,
    defaultSettings: DEFAULT_SETTINGS,
    fontOptions: FONT_OPTIONS,
    weightOptions: WEIGHT_OPTIONS,
    widthOptions: WIDTH_OPTIONS,
    customFonts: {
      familyOptions: CUSTOM_FONT_FAMILY_OPTIONS,
      importLimit: CUSTOM_FONT_IMPORT_LIMIT,
      presets: CUSTOM_FONT_PRESETS,
    },
  };
}

function stringifyForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function getArticleFontInitScript() {
  const config = stringifyForScript(getClientArticleFontConfig());

  return `
(function() {
  var config = ${config};
  var defaults = config.defaultSettings || {};
  var utils = window.__GNIX_ARTICLE_FONT_UTILS__ || {};
  var html = document.documentElement;

  window.__GNIX_ARTICLE_FONT_CONFIG__ = config;

  function hasOption(options, value) {
    return Array.isArray(options) && options.indexOf(value) !== -1;
  }

  function readStoredSettings() {
    var stored = null;
    var parsed = {};

    try {
      stored = localStorage.getItem(config.storageKey);
    } catch (_) {}

    if (stored) {
      try {
        parsed = JSON.parse(stored) || {};
      } catch (_) {}
    }

    var candidate = Object.assign({}, defaults, parsed);
    var rawCustom = candidate.customFonts && typeof candidate.customFonts === "object" ? candidate.customFonts : {};

    return {
      type: hasOption(config.fontOptions, candidate.type) ? candidate.type : defaults.type,
      weight: hasOption(config.weightOptions, candidate.weight) ? candidate.weight : defaults.weight,
      width: hasOption(config.widthOptions, candidate.width) ? candidate.width : defaults.width,
      customFonts: utils.normalizeCustomFonts
        ? utils.normalizeCustomFonts(
            rawCustom,
            config.customFonts && config.customFonts.familyOptions,
            config.customFonts && config.customFonts.importLimit,
            config.customFonts && config.customFonts.presets
          )
        : {
            imports: Array.isArray(rawCustom.imports) ? rawCustom.imports : typeof rawCustom.imports === "string" && rawCustom.imports.trim() ? [rawCustom.imports] : [],
            presets: Array.isArray(rawCustom.presets) ? rawCustom.presets : [],
            families: rawCustom.families && typeof rawCustom.families === "object" ? rawCustom.families : {},
          }
    };
  }

  function applySettings(settings) {
    var cf = settings.customFonts || {};
    var familyOpts = (config.customFonts && config.customFonts.familyOptions) || {};
    var hasCustom = (cf.imports && cf.imports.length) || (cf.presets && cf.presets.length) || (cf.families && Object.keys(cf.families).length);
    if (hasCustom) {
      if (utils.applyCustomFontImports) {
        utils.applyCustomFontImports(cf.imports);
        utils.applyFontPresets(cf.presets, config.customFonts.presets);
        utils.applyCustomFontFamilies(html, utils.resolveCustomFontFamilies(cf, config.customFonts.presets), familyOpts);
      } else {
        if (cf.families) {
          Object.keys(familyOpts).forEach(function(key) {
            var val = typeof cf.families[key] === "string" ? cf.families[key].trim() : "";
            if (val && !/[{};<>]/.test(val)) {
              html.style.setProperty(familyOpts[key], val + ', var(--font-symbols, "Symbols Nerd Font Mono")');
            }
          });
        }
        if (!document.querySelector('script[data-gnix-font-utils]')) {
          var s = document.createElement("script");
          s.src = "/js/article-font-utils.js";
          s.async = true;
          s.dataset.gnixFontUtils = "1";
          s.onload = function() {
            utils = window.__GNIX_ARTICLE_FONT_UTILS__ || {};
            applySettings(readStoredSettings());
          };
          document.head.appendChild(s);
        }
      }
    }
    html.removeAttribute("data-article-font-size");
    html.setAttribute("data-article-font-family", settings.type);
    html.setAttribute("data-article-font-weight", settings.weight);
    html.setAttribute("data-article-width", settings.width);
    // Ignore spacing saved by older versions; prose now has one shared rhythm.
    html.removeAttribute("data-article-spacing");
  }

  applySettings(readStoredSettings());

  // bfcache 返回时本脚本不再执行，<html> 上仍是页面被缓存那一刻的字体设置。
  // 按 localStorage 重放一次，并广播给偏好面板等监听者同步 UI
  window.addEventListener("pageshow", function(event) {
    if (!event.persisted) return;

    var settings = readStoredSettings();
    applySettings(settings);
    try {
      window.dispatchEvent(new CustomEvent("gnix:article-font-settings-change", { detail: settings }));
    } catch (_) {}
  });
})();
`;
}

module.exports = {
  CUSTOM_FONT_FAMILY_OPTIONS,
  CUSTOM_FONT_IMPORT_LIMIT,
  CUSTOM_FONT_PRESETS,
  DEFAULT_SETTINGS,
  FONT_OPTIONS,
  STORAGE_KEY,
  WEIGHT_OPTIONS,
  WIDTH_OPTIONS,
  getArticleFontInitScript,
  getClientArticleFontConfig,
};
