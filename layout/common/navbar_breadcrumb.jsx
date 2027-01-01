const { Component, Fragment } = require("../../include/util/common");

// 顶栏统一面包屑组件：文章页、归档页与 Gallery 共用同一套结构与交互样式。
// 始终纯排印呈现（不含装饰图标），可选前置等宽指标（如阅读进度 42%、归档年份 ’26）
// 与可滚切的主标签（如 Contents / Topics / 图库）。
module.exports = class NavbarBreadcrumb extends Component {
  render() {
    const { kind, target, meta, metaModifier = "", label, title } = this.props;
    if (!target || (!meta && !label)) return null;

    return (
      <Fragment>
        <span
          class="navbar-lead__sep text-xs"
          aria-hidden="true"
          data-archive-topic-separator={kind === "archive" ? "" : undefined}
        >
          /
        </span>
        <button
          type="button"
          class="navbar-breadcrumb text-sm"
          popovertarget={target}
          aria-haspopup="dialog"
          aria-controls={target}
          aria-expanded="false"
          aria-label={kind === "article" || kind === "labs" ? title || label : undefined}
          title={title || label}
          data-navbar-breadcrumb={kind}
          data-filter-sheet-trigger={kind === "gallery" ? "" : undefined}
          data-archive-topic-trigger={kind === "archive" ? "" : undefined}
        >
          {meta ? (
            <span
              class={`navbar-breadcrumb__meta text-sm${metaModifier ? ` navbar-breadcrumb__meta--${metaModifier}` : ""}`}
              data-navbar-meta=""
              data-default={meta}
            >
              {meta}
            </span>
          ) : null}
          {label ? (
            <span class="navbar-breadcrumb__slot">
              <span class="navbar-breadcrumb__label" data-navbar-label="" data-default={label}>
                {label}
              </span>
            </span>
          ) : null}
        </button>
      </Fragment>
    );
  }
};
