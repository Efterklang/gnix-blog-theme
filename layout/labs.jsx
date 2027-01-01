const { Component } = require("../include/util/common");

module.exports = class extends Component {
  render() {
    const { page, helper } = this.props;
    const { url_for } = helper;
    const demos = page.labsDemos || [];
    const labIndex = demos.findIndex((demo) => demo.slug === page.lab);
    const tocContent = page.lab ? helper.toc(page.content || "", { class: "toc", list_number: false, min_depth: 2, max_depth: 2 }) : "";

    return (
      <main class={`labs-page${page.lab ? "" : " labs-page--index"}`} lang="en" aria-labelledby="labs-title">
        {page.lab ? (
          <aside id="labs-panel" class="labs-rail reading-panel" popover="auto" role="dialog" aria-label="Lab previews">
            <div class="reading-panel__bar">
              <button type="button" class="reading-panel__close" popovertarget="labs-panel" popovertargetaction="hide">Close</button>
            </div>
            <div class="reading-panel__scroll">
            <nav class="reading-nav" aria-label="Lab previews">
              <a class="reading-nav__home reading-nav__link" href={url_for("/labs/")}>
                <span>Labs</span>
              </a>
              <ul class="reading-nav__list">
                {demos.map((demo) => (
                  <li key={demo.slug}>
                    <a class="reading-nav__link" href={url_for(demo.url)} aria-current={page.lab === demo.slug ? "page" : null}>
                      {demo.navLabel || demo.title}
                    </a>
                    {page.lab === demo.slug && tocContent ? <div class="reading-nav__sections" dangerouslySetInnerHTML={{ __html: tocContent }} /> : null}
                  </li>
                ))}
              </ul>
            </nav>
            </div>
          </aside>
        ) : null}
        <div class="labs-main">
          <h1 class="labs-title text-2xl" id="labs-title">{labIndex >= 0 ? `[${labIndex}] ${page.title}` : page.title}</h1>
          {page.lab ? (
            <div class="labs-content content" id="labs-content" lang="en" dangerouslySetInnerHTML={{ __html: page.content || "" }}></div>
          ) : (
            <nav class="labs-index" aria-label="Lab previews">
              <ul>
                {demos.map((demo, index) => (
                  <li key={demo.slug} class={`labs-index__item labs-index__item--${demo.slug}`}>
                    <div class="labs-index__preview content" aria-hidden="true" inert dangerouslySetInnerHTML={{ __html: demo.preview || "" }} />
                    <a class="labs-index__link" href={url_for(demo.url)}>{`[${index}] ${demo.title}`}</a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </main>
    );
  }
};
