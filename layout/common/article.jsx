const { Component, Fragment, formatMonthDay, isValidDate } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const Comment = require("./comment");
const ArticleCover = require("./article_cover");
const Toc = require("./toc");
const ArticleNavigation = require("./article_navigation");
const { getArticleNeighbors, getGalleryCoverPhoto, estimateReadMinutes, getOpeningExcerpt } = require("../../include/util/article_opening");
const { withImageParams } = require("../../include/util/image");
const { enhanceGalleryLinks, getPostAlbums } = require("../../include/util/gallery");

// 文末「Send me an email」的收件人（主题只给一个人用，与首页 home.jsx 同一个地址）
const AUTHOR_EMAIL = "gjx@linux.do";

// 首屏日期：「缩写月 + 日, 年」，与归档、Info 同一个格式
function formatDate(value, helper) {
  const parsed = new Date(helper.date_xml(value));
  return isValidDate(parsed) ? `${formatMonthDay(parsed)}, ${parsed.getFullYear()}` : helper.date(value, "MMM DD, YYYY");
}

// 标题的「排版长度」：中日韩字按两个拉丁字母计。长标题在首屏降一档字号，免得大字排成四五行
function titleMeasure(title) {
  let width = 0;
  for (const char of String(title || "")) width += /[⺀-鿿가-힯豈-﫿＀-￯]/.test(char) ? 2 : 1;
  return width;
}

// 文章页的网格（见 article.css 的 .article）：
//
//   余白 │ index 11rem │ gap │ text（阅读栏，居中）│ gap │ margin 11rem │ 余白
//
// - text：阅读栏，居中。封面、日期栏、标题、导语、正文与文末都落在它的左右两缘之内——整页只有这一条阅读轴；
// - index / margin：左右两条同宽的边栏，让阅读栏居中；宽表格与 side note 伸进右手的 margin。
// <1280 两条边栏收起，只剩 text 一栏。
// 首屏沿用归档预览的封面、摘要与元数据排版，文章之间使用原生链接切换。
// 正文继续保持居中的阅读栏，桌面目录吸顶在左侧。
module.exports = class extends Component {
  render() {
    const { config, helper, page, site, allowUnpublished = false } = this.props;
    const { url_for } = helper;

    const cover = page.cover ? url_for(page.cover) : null;
    const hasComment = config.comment && typeof config.comment.type === "string";
    const closeLabel = helper.__("article.close");
    const isPost = page.layout !== "page";

    const tocContent = isPost ? helper.toc(page.content, { class: "toc", list_number: false }) : "";
    const hasToc = !!tocContent || !!page.encrypt;

    const tags = typeof page.tags?.toArray === "function" ? page.tags.toArray().filter((tag) => tag?.name) : [];
    const readMinutes = estimateReadMinutes(page._content);
    const zh = String(helper.language_locale(page)).startsWith("zh");
    const readLabel = zh ? "阅读全文" : "Read article";
    const tagsLabel = helper.__("article.tags");
    const topLabel = zh ? "返回顶部" : "Back to top";
    const emailLabel = zh ? "发送邮件" : "Send me an email";
    const albums = isPost ? getPostAlbums(page, site?.data?.gallery, helper, page) : [];
    const neighbors = isPost ? getArticleNeighbors(page, site?.posts, config, { allowUnpublished }) : { previous: null, next: null };
    const excerpt = getOpeningExcerpt(page.excerpt);
    const coverMetadata = cover ? helper.image_metadata(cover) : null;
    const coverPhoto = cover ? getGalleryCoverPhoto(cover, site?.data?.gallery) : null;
    const wash = isPost && cover ? coverPhoto?.placeholder || coverMetadata?.dataURL || (helper.image_resize_supported(cover) ? withImageParams(cover, { w: 48, q: 35 }) : null) : null;
    const metadata = isPost && tags.length ? (
      <nav class="article-opening__tags" aria-label={tagsLabel}>
        {tags.map((tag) => <a class="article-opening__tag text-sm" key={tag.name} rel="tag" href={helper.localized_tag_url(tag, helper.language_key(page))}>{`#${tag.name}`}</a>)}
      </nav>
    ) : null;

    const isLongTitle = titleMeasure(page.title) > 44;
    const articleClass = [
      "article",
      isPost ? "article--post" : "article--page",
      cover ? "article--cover" : "article--plain",
      isLongTitle ? "article--long-title" : null,
      "direction" in page ? page.direction : null,
    ]
      .filter(Boolean)
      .join(" ");

    const mailto = `mailto:${AUTHOR_EMAIL}?subject=${encodeURIComponent(`Re: ${page.title || ""}`)}`;
    const archiveUrl = helper.localized_url_for(config.archive_generator?.path || "archives", helper.language_key(page));

    return (
      <Fragment>
        <article class={articleClass}>
          {isPost ? (
            <header class="article-opening">
              {wash ? <div class="article-opening__wash" aria-hidden="true" style={{ backgroundImage: "url(" + JSON.stringify(wash) + ")" }} /> : null}
              <div class="article-opening__stage">
                <div class="article-opening__content">
                  {cover ? (
                    <a class="article-opening__cover-link" href="#article-content" aria-label={readLabel + "：" + page.title}>
                      <ArticleCover page={page} cover={cover} helper={helper} photo={coverPhoto} />
                    </a>
                  ) : null}
                  <div class="article-opening__copy">
                    <div class="article-opening__main">
                      <div class="article-opening__dateline text-xs">
                        {page.date ? <time datetime={helper.date_xml(page.date)}>{formatDate(page.date, helper)}</time> : null}
                        {page.date && readMinutes ? <span aria-hidden="true">·</span> : null}
                        {readMinutes ? <span>{readMinutes} min</span> : null}
                      </div>
                      {page.title !== "" ? <h1 class="article-title text-xl">{page.title}</h1> : null}
                      {excerpt ? <div class="article-lead text-base" dangerouslySetInnerHTML={{ __html: excerpt }} /> : null}
                    </div>
                    {metadata}
                  </div>
                </div>
              </div>
              <ArticleNavigation neighbors={neighbors} helper={helper} page={page} archiveUrl={archiveUrl} album={albums[0]} opening />
            </header>
          ) : (
            <header class="article-opening">
              <div class="article-opening__main">
                {page.title !== "" ? <h1 class={"article-title " + (isLongTitle ? "text-2xl" : "text-3xl")}>{page.title}</h1> : null}
                {page.excerpt ? <div class="article-lead text-base" dangerouslySetInnerHTML={{ __html: page.excerpt }} /> : null}
              </div>
              {cover ? <div class="article-opening__side"><ArticleCover page={page} cover={cover} helper={helper} /></div> : null}
            </header>
          )}

          {/* 目录：<1280 是顶栏语境钮弹出的卡片；≥1280 常驻在左手 index 栏 */}
          {isPost && hasToc && (
            <aside id="article-panel" popover="auto" class="article-panel reading-panel" aria-label="Table of contents">
              <div class="reading-panel__bar">
                <button type="button" class="reading-panel__close" popovertarget="article-panel" popovertargetaction="hide">Close</button>
              </div>
              <div class="reading-panel__scroll">
                <Toc content={tocContent} encrypt={page.encrypt} />
              </div>
            </aside>
          )}

          <div id="article-content" class="content" dangerouslySetInnerHTML={{ __html: enhanceGalleryLinks(page.content, site?.data?.gallery, helper) }}></div>

          {isPost && (
            <footer class="article-end">
              <ArticleNavigation neighbors={neighbors} helper={helper} page={page} archiveUrl={archiveUrl} />
              <nav class="article-end__actions" aria-label={zh ? "阅读后的操作" : "After reading"}>
                {hasComment && (
                  <button type="button" class="article-end__action article-end__action--comments" popovertarget="article-comment-popover" aria-label={helper.__("article.comments")} title={helper.__("article.comments")}>
                    <Icon name="message-circle" size={18} />
                  </button>
                )}
                <a class="article-end__action article-end__action--email" href={mailto} aria-label={emailLabel} title={emailLabel}>
                  <Icon name="mail-plus" size={18} />
                </a>
                <button type="button" class="article-end__action article-end__action--top" data-action="scroll-top" aria-label={topLabel} title={topLabel}>
                  <Icon name="arrow-up" size={18} />
                </button>
              </nav>
            </footer>
          )}
        </article>

        {hasComment && (
          <div id="article-comment-popover" popover="auto" class="article-popover article-comment-popover" role="dialog" aria-modal="true" aria-labelledby="article-comments-title">
            <button class="article-popover-backdrop" type="button" popovertarget="article-comment-popover" popovertargetaction="hide" tabindex="-1" aria-label={closeLabel}></button>
            <div class="article-popover-body article-comment-popover-body surface">
              <header class="article-comment-header">
                <div>
                  <h2 id="article-comments-title" class="text-lg">{helper.__("article.comments")}</h2>
                </div>
                <button type="button" class="article-comment-close" data-comment-close popovertarget="article-comment-popover" popovertargetaction="hide" aria-label={closeLabel}>
                  <Icon name="x" size={20} />
                </button>
              </header>
              <Comment config={config} page={page} helper={helper} />
            </div>
          </div>
        )}
      </Fragment>
    );
  }
};
