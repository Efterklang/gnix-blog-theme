const { Component } = require("../../include/util/common");

// 可复用的分段按钮组（.segmented）：偏好页与快捷设置弹窗共用；
// 内置滑动高亮指示块（.segmented__thumb），由 preferences.js 根据选中项位置驱动过渡动画。
module.exports = class SegmentedControl extends Component {
  render() {
    const { legend, className, items = [], children } = this.props;
    const classes = ["segmented", className].filter(Boolean).join(" ");

    return (
      <fieldset class={classes} data-segmented>
        {legend ? <legend class="segmented__legend">{legend}</legend> : null}
        <span class="segmented__thumb" aria-hidden="true"></span>
        {items.length
          ? items.map((item) => {
              const { key, label, content, className: cellClass, data = {}, active = false, disabled = false, title, lang } = item;
              const dataAttrs = Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]));
              const hasTextSize = /\btext-(?:xs|sm|base|lg|xl|2xl|3xl)\b/.test(cellClass || "");
              const cellClasses = ["segmented__cell", hasTextSize ? null : "text-sm", cellClass, active ? "is-active" : null].filter(Boolean).join(" ");
              return (
                <button
                  key={key || label}
                  type="button"
                  class={cellClasses}
                  aria-pressed={String(Boolean(active))}
                  aria-label={label}
                  title={title || label}
                  disabled={disabled || null}
                  lang={lang || null}
                  {...dataAttrs}
                >
                  {content ?? label}
                </button>
              );
            })
          : children}
      </fieldset>
    );
  }
};
