const { Component, Fragment } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { getLanguageOptions } = require("../../include/util/i18n");
const { THEME_MODE_OPTIONS, FONT_TYPE_OPTIONS } = require("../../include/util/preference_options");

function translate(helper, key, fallback) {
  const value = helper.__(key);
  return value === key ? fallback : value;
}

// 快捷设置菜单（S2）：与 Gallery / Archive 弹窗同源的 4px 同心圆角菜单。
// 顶部主题图标 + 语言切换，中部字体竖排点选 + 4px 墨点指示，底部进入完整设置页。
module.exports = class extends Component {
  render() {
    const { config, helper, page } = this.props;
    const title = translate(helper, "preferences.title", "Preferences");
    const typefaceLabel = translate(helper, "preferences.typeface", "Typeface");
    const langKey = helper.language_key(page);
    const settingsUrl = helper.localized_url_for("/preferences/", langKey);
    const languageOptions = getLanguageOptions(page, config, helper);
    const unavailableLabel = translate(helper, "preferences.language_unavailable", "Not translated");

    return (
      <div id="preference-popup" class="preference-popup popup-card" popover="auto" role="dialog" aria-label={title}>
        <div class="preference-quick" data-preferences-page data-preference-surface="quick">
          <div class="preference-quick__top">
            <div class="preference-quick__themes" role="group" aria-label={translate(helper, "preferences.theme_eyebrow", "Theme")}>
              {THEME_MODE_OPTIONS.map(({ value, key, fallback, icon }) => {
                const label = translate(helper, key, fallback);
                return (
                  <button
                    key={value}
                    type="button"
                    class="preference-quick__icon-btn"
                    data-theme-mode={value}
                    aria-pressed="false"
                    aria-label={label}
                    title={label}
                  >
                    <Icon name={icon} size={14} />
                  </button>
                );
              })}
            </div>

            {languageOptions ? (
              <div class="preference-quick__lang text-xs" role="group" aria-label={translate(helper, "preferences.language", "Language")}>
                {languageOptions.map((item, index) => {
                  const code = String(item.key || item.locale || "")
                    .split("-")[0]
                    .toUpperCase();
                  return (
                    <Fragment key={item.key || item.locale}>
                      {index > 0 ? (
                        <span class="preference-quick__lang-sep" aria-hidden="true">
                          /
                        </span>
                      ) : null}
                      <button
                        type="button"
                        class={`preference-quick__lang-btn${item.current ? " is-active" : ""}`}
                        data-language-option={item.current || !item.url ? "" : item.url}
                        aria-pressed={String(Boolean(item.current))}
                        aria-label={item.label}
                        title={item.available ? item.label : `${item.label} · ${unavailableLabel}`}
                        disabled={!item.current && !item.available ? true : null}
                        lang={item.locale}
                      >
                        {code}
                      </button>
                    </Fragment>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div class="preference-quick__list" role="group" aria-label={typefaceLabel}>
            {FONT_TYPE_OPTIONS.map(({ value, key, fallback }) => {
              const label = translate(helper, key, fallback);
              return (
                <button
                  key={value}
                  type="button"
                  class="preference-quick__item font-type-btn text-sm"
                  data-font={value}
                  aria-pressed="false"
                >
                  <span class="preference-quick__item-left">
                    <span class="preference-quick__dot" aria-hidden="true"></span>
                    <span class="preference-quick__item-label">{label}</span>
                  </span>
                  <span class="font-type-preview preference-quick__sample text-base" aria-hidden="true">
                    Aa
                  </span>
                </button>
              );
            })}
          </div>

          <a class="preference-quick__link text-xs" href={settingsUrl}>
            <span>More settings</span>
            <Icon name="arrow-up-right" size={13} />
          </a>
        </div>
      </div>
    );
  }
};
