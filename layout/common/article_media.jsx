/**
 * Archive list row: a native article link with its publication date.
 */
const { Component, formatMonthDay, isValidDate, parseISO } = require("../../include/util/common");

function formatDate(date, dateXml) {
  if (date) return date;

  const parsedDate = parseISO(dateXml);
  return isValidDate(parsedDate) ? formatMonthDay(parsedDate) : "";
}

module.exports = class extends Component {
  render() {
    const { url, title, date, dateXml, year } = this.props;
    const formattedDate = formatDate(date, dateXml);

    return (
      <li class="archive-item" data-year={year ? String(year) : null}>
        <a class="archive-title text-base" href={url}>
          <span class="archive-title__text">{title}</span>
          <time class="archive-title__date text-xs" dateTime={dateXml || null}>
            {formattedDate}
          </time>
        </a>
      </li>
    );
  }
};
