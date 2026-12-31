const { Component } = require("../include/util/common");
const { Icon } = require("../include/util/lucide");

module.exports = class extends Component {
  render() {
    const { page, helper } = this.props;
    const { url_for } = helper;
    const demos = page.labsDemos || [];

    return (
      <main class="labs-page" lang="en" aria-labelledby="labs-title">
        {page.lab ? (
          <aside id="labs-panel" class="labs-rail popup-card" popover="auto" role="dialog" aria-label="Lab previews">
            <a class="labs-nav__home" href={url_for("/labs/")}>
              <Icon name="arrow-left" size={14} />
              <span>Labs</span>
            </a>
            <nav class="labs-nav" aria-label="Lab previews">
              <ul class="labs-nav__items">
                {demos.map((demo) => (
                  <li key={demo.slug}>
                    <a href={url_for(demo.url)} aria-current={page.lab === demo.slug ? "page" : null}>
                      {demo.navLabel || demo.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        ) : null}
        <div class="labs-main">
          <h1 class="labs-title text-2xl" id="labs-title">{page.title}</h1>
          {page.lab ? (
            <div class="labs-content content" id="labs-content" lang="en" dangerouslySetInnerHTML={{ __html: page.content || "" }}></div>
          ) : (
            <nav class="labs-index" aria-label="Lab previews">
              <ul>
                {demos.map((demo) => (
                  <li key={demo.slug}>
                    <a href={url_for(demo.url)}>
                      <span>{demo.title}</span>
                      <Icon name="arrow-right" size={16} />
                    </a>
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
