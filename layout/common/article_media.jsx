/**
 * Archive list row: title flush left, date flush right. The row also carries the data the
 * immersive preview overlay shows on click (cover URL, excerpt, tags, albums, read time) in a
 * hidden block — source/js/archive.js reads it into #archive-preview-popover. Rendered as an
 * <li> inside <ol class="archive-list">.
 */
const { Component, formatMonthDay, isValidDate, parseISO } = require("../../include/util/common");

function formatDate(date, dateXml) {
  if (date) return date;

  const parsedDate = parseISO(dateXml);
  return isValidDate(parsedDate) ? formatMonthDay(parsedDate) : "";
}

module.exports = class extends Component {
  render() {
    const { url, title, date, dateXml, year, excerpt, readTime, cover, coverBleed, coverBleedSoft = false, tags = [], albums = [] } = this.props;
    const formattedDate = formatDate(date, dateXml);
    const tagList = Array.isArray(tags) ? tags.filter(Boolean) : [];
    const albumList = Array.isArray(albums) ? albums.filter(Boolean) : [];

    return (
      <li
        class="archive-item"
        data-year={year ? String(year) : null}
        data-cover={cover || null}
        data-bleed={coverBleed || null}
        data-bleed-soft={coverBleedSoft ? "" : null}
      >
        <a class="archive-title text-base" href={url}>
          {/* 两列：标题贴左缘占前六栏，日期落在第七栏；话题与时长只在检视面板里 */}
          <span class="archive-title__text">{title}</span>
          <time class="archive-title__date text-xs" dateTime={dateXml || null}>
            {formattedDate}
          </time>
        </a>
        <div class="archive-item__data" hidden>
          {excerpt ? <div class="archive-item__excerpt" dangerouslySetInnerHTML={{ __html: excerpt }}></div> : null}
          {tagList.map((tag) => (
            <a key={tag.url} class="archive-item__tag" href={tag.url}>
              {tag.name}
            </a>
          ))}
          {albumList.map((album) => (
            <a key={album.url} class="archive-item__album" href={album.url}>
              {album.title}
            </a>
          ))}
          {readTime ? <span class="archive-item__read">{readTime}</span> : null}
        </div>
      </li>
    );
  }
};
