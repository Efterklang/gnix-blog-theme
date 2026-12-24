const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const SegmentedControl = require("./segmented_control");
const { CUSTOM_FONT_PRESETS } = require("../../include/util/article_font");
const { DEFAULT_PREFERENCES, THEME_OPTIONS } = require("../../include/util/theme");
const { THEME_MODE_OPTIONS, FONT_TYPE_OPTIONS, FONT_WEIGHT_OPTIONS, ARTICLE_WIDTH_OPTIONS } = require("../../include/util/preference_options");

const WIDTH_SHORT_LABELS = {
  narrow: "XS",
  "medium-narrow": "S",
  medium: "M",
  "medium-wide": "L",
  wide: "XL",
};

const LOREM_IPSUM =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.";

// 自定义字体族输入框的占位示例
const CUSTOM_FAMILY_PLACEHOLDERS = {
  "sans-serif": '"Inter", sans-serif',
  serif: '"Noto Serif SC", serif',
  mono: '"Fira Code", monospace',
  handwriting: '"LXGW WenKai", cursive',
};

function translate(helper, key, fallback) {
  const value = helper.__(key);
  return value === key ? fallback : value;
}

function renderPanelHeader(titleId, title) {
  return (
    <header class="preference-panel__header">
      <h2 id={titleId} class="text-xs">{title}</h2>
    </header>
  );
}

// 一行：左边标签（与可选的一句说明），右边控件
function renderRow(label, control, { note, labelFor, modifier } = {}) {
  return (
    <div class={`preference-row${modifier ? ` preference-row--${modifier}` : ""}`}>
      <div class="preference-row__label text-base">
        {labelFor ? <label for={labelFor}>{label}</label> : <span>{label}</span>}
        {note && <small class="text-xs">{note}</small>}
      </div>
      {control}
    </div>
  );
}

// 复用 SegmentedControl 渲染分段条；preferences.js 按 data-* 与类名钩子同步选中状态与滑动指示块
function renderSegmented(helper, legend, options, { hookClass, dataKey, renderCell }) {
  return (
    <SegmentedControl
      legend={legend}
      items={options.map((option) => {
        const label = translate(helper, option.key, option.fallback);
        return {
          key: option.value,
          label,
          content: renderCell ? renderCell(option, label) : label,
          className: hookClass,
          data: { [dataKey]: option.value },
        };
      })}
    />
  );
}

// 亮 / 暗两套配色各一行：一个下拉
function renderThemeSchemeRow(helper, kind, themes, idPrefix) {
  const isLight = kind === "light";
  const title = translate(helper, isLight ? "preferences.light_theme" : "preferences.dark_theme", isLight ? "Light Theme" : "Dark Theme");
  const selectLabel = translate(helper, isLight ? "preferences.light_scheme" : "preferences.dark_scheme", isLight ? "Light Scheme" : "Dark Scheme");
  const selectId = `${idPrefix}-${kind}-theme-select`;

  return renderRow(
    title,
    <span class="theme-scheme-select-shell">
      <select id={selectId} class="theme-scheme-select text-sm" data-theme-scheme-kind={kind} aria-label={selectLabel}>
        {themes.map((theme) => (
          <option value={theme.value} selected={theme.value === DEFAULT_PREFERENCES[kind]}>
            {theme.name}
          </option>
        ))}
      </select>
    </span>,
    { labelFor: selectId },
  );
}

// 设置页：一张清单。刊头（标题、Reset / Back）之下是 Theme 和 Typography，每节若干行，
// 行左标签右控件；控件与顶栏的偏好弹窗同一款分段条（default.css）。preferences.js 按 data-* 与类名钩子找控件
module.exports = class extends Component {
  render() {
    const { helper } = this.props;
    const lightThemes = THEME_OPTIONS.filter((theme) => theme.colorScheme === "light");
    const darkThemes = THEME_OPTIONS.filter((theme) => theme.colorScheme === "night");
    const backLabel = translate(helper, "preferences.back_to_app", "Back");
    const resetLabel = translate(helper, "preferences.reset", "Reset");
    const homeUrl = helper.localized_url_for("/");
    const idPrefix = "preference-page";
    const themeTitleId = `${idPrefix}-theme-title`;
    const fontTitleId = `${idPrefix}-font-title`;
    const t = (key, fallback) => translate(helper, key, fallback);

    return (
      <div class="preference-page" data-preferences-page data-preference-surface="page">
        <div class="preference-shell">
          <header class="preference-page-header">
            <div class="preference-page-heading">
              <h1 id={`${idPrefix}-title`} class="text-3xl">{t("preferences.title", "Preferences")}</h1>
            </div>
            <div class="preference-header-actions">
              <button type="button" class="preference-reset-action text-sm" aria-label={resetLabel} title={resetLabel} data-preference-reset-all>
                <Icon name="rotate-ccw" size={14} />
                <span>{resetLabel}</span>
              </button>
              <button type="button" class="preference-back-link text-sm" aria-label={backLabel} title={backLabel} data-preference-back data-home-url={homeUrl}>
                <Icon name="arrow-left" size={14} />
                <span>{backLabel}</span>
              </button>
            </div>
          </header>

          <section id="preferences-appearance" class="preference-panel" aria-labelledby={themeTitleId}>
            {renderPanelHeader(themeTitleId, t("preferences.theme_eyebrow", "Theme"))}
            {renderRow(t("preferences.theme_mode", "Mode"), renderSegmented(helper, t("preferences.theme_mode", "Mode"), THEME_MODE_OPTIONS, { dataKey: "theme-mode" }))}
            {renderThemeSchemeRow(helper, "light", lightThemes, idPrefix)}
            {renderThemeSchemeRow(helper, "dark", darkThemes, idPrefix)}
          </section>

          <section id="preferences-typography" class="preference-panel" aria-labelledby={fontTitleId}>
            {renderPanelHeader(fontTitleId, t("preferences.font_title", "Typography"))}

            {/* 字体族：仅以真实字体的 Aa 标本展示，不再重复标注 Sans/Serif 等类别名 */}
            {renderRow(
              t("preferences.typeface", "Typeface"),
              renderSegmented(helper, t("preferences.typeface", "Typeface"), FONT_TYPE_OPTIONS, {
                hookClass: "font-type-btn",
                dataKey: "font",
                renderCell: () => <span class="font-type-preview text-base">Aa</span>,
              }),
            )}

            {renderRow(
              t("preferences.weight", "Weight"),
              renderSegmented(helper, t("preferences.weight", "Weight"), FONT_WEIGHT_OPTIONS, {
                hookClass: "font-weight-btn",
                dataKey: "weight",
              }),
            )}

            {renderRow(
              t("preferences.content_width", "Content Width"),
              renderSegmented(helper, t("preferences.content_width", "Content Width"), ARTICLE_WIDTH_OPTIONS, {
                hookClass: "font-width-btn preference-width-btn text-xs",
                dataKey: "width",
                renderCell: (option, label) => WIDTH_SHORT_LABELS[option.value] || label,
              }),
            )}

            <div class="preference-row preference-row--stacked">
              <form class="font-custom-form">
                <details class="font-custom-details font-preset-details">
                  <summary class="text-base">{t("preferences.font_presets", "Recommended Fonts")}</summary>
                  <div class="font-custom-details__body">
                    <fieldset class="font-preset-group">
                      <legend class="preference-sr-only">{t("preferences.font_presets", "Recommended Fonts")}</legend>
                      <div class="font-preset-list">
                        {CUSTOM_FONT_PRESETS.map((preset) => {
                          const { key, fallback } = FONT_TYPE_OPTIONS.find((option) => option.value === preset.type);
                          return (
                            <div key={preset.id} class="font-preset-row" data-font-preset-row={preset.id} data-state="idle">
                              <div class="font-preset-info">
                                <strong class="font-preset-name text-base" id={`font-preset-name-${preset.id}`}>{preset.name}</strong>
                                <span class="font-preset-type text-xs">{t(key, fallback)}</span>
                              </div>
                              <div class="font-preset-actions">
                                <button type="button" class="font-preset-apply text-xs" data-font-preset-apply={preset.id} hidden>
                                  {t("preferences.apply", "Apply")}
                                </button>
                                <label class="font-preset-toggle">
                                  <input
                                    type="checkbox"
                                    class="preference-sr-only"
                                    data-font-preset={preset.id}
                                    aria-labelledby={`font-preset-name-${preset.id}`}
                                    aria-describedby={`font-preset-status-${preset.id}`}
                                  />
                                  <span class="font-preset-status text-xs" id={`font-preset-status-${preset.id}`} data-font-preset-state={preset.id} data-state="idle" aria-live="polite">
                                    {t("preferences.font_preset_idle", "Check to download")}
                                  </span>
                                </label>
                              </div>
                              <span class="font-preset-progress" aria-hidden="true"></span>
                            </div>
                          );
                        })}
                      </div>
                      <span
                        hidden
                        data-font-preset-messages
                        data-idle={t("preferences.font_preset_idle", "Check to download")}
                        data-loading={t("preferences.font_preset_loading", "Downloading…")}
                        data-ready={t("preferences.font_preset_ready", "Downloaded")}
                        data-uncached={t("preferences.font_preset_uncached", "Loaded")}
                        data-copied={t("preferences.font_preset_copied", "Downloaded · copied “%s”")}
                        data-error={t("preferences.font_preset_error", "Download failed. Uncheck and try again.")}
                        data-apply={t("preferences.apply", "Apply")}
                        data-applied={t("palette.current", "Current")}
                      ></span>
                    </fieldset>
                  </div>
                </details>
                <details class="font-custom-details">
                  <summary class="text-base">{t("preferences.custom_fonts", "Custom Fonts")}</summary>
                  <div class="font-custom-details__body">
                    <label class="font-custom-field text-sm">
                      <span>{t("preferences.web_font_css", "Web Font CSS URL")}</span>
                      <small class="text-xs">{t("preferences.font_css_help", "Paste one web font CSS URL per line. Each URL can load one or more font families.")}</small>
                      <textarea
                        class="font-custom-imports text-sm"
                        name="font-custom-imports"
                        rows="3"
                        placeholder="https://fonts.googleapis.com/css2?family=..."
                        aria-label={t("preferences.web_font_css", "Web Font CSS URL")}
                      ></textarea>
                    </label>
                    <div class="font-custom-family-grid">
                      {FONT_TYPE_OPTIONS.map(({ value, key, fallback }) => (
                        <label class="font-custom-field text-sm">
                          <span>{t(key, fallback)}</span>
                          <input
                            class="font-custom-family-input text-sm"
                            name={`font-custom-family-${value}`}
                            type="text"
                            data-font-family={value}
                            placeholder={CUSTOM_FAMILY_PLACEHOLDERS[value]}
                            autocomplete="off"
                          />
                        </label>
                      ))}
                    </div>
                    <button type="button" class="font-custom-reset text-sm">
                      {t("preferences.reset_fonts", "Reset Fonts")}
                    </button>
                  </div>
                </details>
              </form>
            </div>

            <div class="preference-row preference-row--preview">
              <div class="font-preview">
                <span class="preference-preview-label text-xs">{t("preferences.live_preview", "Live Preview")}</span>
                <div class="font-preview-copy text-base">
                  <p class="font-preview-title text-lg">Lorem Ipsum</p>
                  <p class="font-preview-excerpt">{LOREM_IPSUM}</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }
};
