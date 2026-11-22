// Shared by Hexo and the browser so the feed has one source of markup.
const ChangelogTemplate = (() => {
  const categories = ["Feat", "uiux", "Perf", "fix", "refactor", "other"];
  const labels = {
    cn: { title: "Changelog", years: "浏览年份", allYears: "全部年份", categories: "筛选更新类型", months: "按月浏览", all: "全部", clear: "清除筛选", count: (n) => `${n} 条更新`, empty: "没有匹配的更新", types: ["新增", "体验", "性能", "修复", "重构", "其他"] },
    en: { title: "Changelog", years: "Browse by year", allYears: "All years", categories: "Filter updates by type", months: "Browse by month", all: "All", clear: "Clear filters", count: (n) => `${n} ${n === 1 ? "update" : "updates"}`, empty: "No matching updates", types: ["New", "Experience", "Performance", "Fixed", "Refactored", "Other"] },
  };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const plain = (value) => String(value || "").replace(/<[^>]*>/g, "");
  const chevron = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  function entries(data) {
    return data.flatMap((group) => group.items.map((item, index) => {
      const [month, day] = item.date.split(".").map((part) => part.padStart(2, "0"));
      return { ...item, year: String(group.year), month: `${group.year}-${month}`, iso: `${group.year}-${month}-${day}`, id: `update-${group.year}-${month}-${day}-${index}` };
    })).sort((a, b) => b.iso.localeCompare(a.iso));
  }

  function render(data, language = "cn") {
    const lang = language === "en" ? "en" : "cn";
    const text = labels[lang];
    const items = entries(data);
    const years = [...new Set(items.map((item) => item.year))];
    const months = [...new Set(items.map((item) => item.month))];
    const monthLabel = (month) => new Intl.DateTimeFormat(lang === "cn" ? "zh-CN" : "en", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
    const typeLabel = (category) => text.types[categories.indexOf(category)] || category;
    const nav = years.map((year, index) => `<details class="changelog-nav-year" data-nav-year="${year}" ${index === 0 ? "open" : ""}><summary>${year}${chevron}</summary><div>${months.filter((month) => month.startsWith(year)).map((month) => `<a href="#month-${month}" data-month-link="${month}"><span>${monthLabel(month).replace(year, "").replace("年", "").trim()}</span><span data-month-count="${month}">${items.filter((item) => item.month === month).length}</span></a>`).join("")}</div></details>`).join("");
    const feed = months.map((month) => {
      const group = items.filter((item) => item.month === month);
      return `<section class="changelog-month" id="month-${month}" data-month="${month}" data-year="${month.slice(0, 4)}" aria-labelledby="heading-${month}"><header class="changelog-month-heading"><h2 id="heading-${month}">${monthLabel(month)}</h2><span data-group-count>${text.count(group.length)}</span></header><div class="changelog-entries">${group.map((item) => {
        const content = item[lang] || item.cn || [];
        const first = plain(content[0]);
        const sentence = first.split(/。|；|; |\.\s/)[0];
        const title = item.title?.[lang] || (sentence.length > 82 ? `${sentence.slice(0, 82)}…` : sentence);
        return `<details class="changelog-entry" id="${item.id}" data-category="${escapeHtml(item.category)}" ${item === items[0] ? "open" : ""}><summary class="changelog-row"><time datetime="${item.iso}">${item.date}</time><span class="changelog-row-body"><span class="changelog-kind" data-kind="${escapeHtml(item.category)}"><i aria-hidden="true"></i>${escapeHtml(typeLabel(item.category))}</span><span class="changelog-entry-title">${escapeHtml(title)}</span><span class="changelog-preview">${escapeHtml(first)}</span></span><span class="changelog-chevron">${chevron}</span></summary><div class="changelog-detail">${content.map((paragraph) => `<p>${paragraph}</p>`).join("")}<a class="changelog-permalink" href="#${item.id}" aria-label="${lang === "cn" ? "这条更新的链接" : "Link to this update"}">${item.iso.replaceAll("-", ".")} ↗</a></div></details>`;
      }).join("")}</div></section>`;
    }).join("");

    return `
      <header class="changelog-header">
        <h1>${text.title}<output class="changelog-total" aria-label="${text.count(items.length)}" aria-live="polite" aria-atomic="true">[${String(items.length).padStart(2, "0")}]</output></h1>
      </header>
      <div class="changelog-toolbar">
        <div class="changelog-filters" role="group" aria-label="${text.categories}">
          <button type="button" class="changelog-filter" data-filter="all" aria-pressed="true" disabled>${text.all}</button>
          ${categories.map((category) => `<button type="button" class="changelog-filter" data-filter="${category}" aria-pressed="false" disabled><i data-kind="${category}" aria-hidden="true"></i>${typeLabel(category)}<span data-category-count="${category}">${items.filter((item) => item.category === category).length}</span></button>`).join("")}
        </div>
      </div>
      <div class="changelog-layout">
        <aside class="changelog-sidebar">
          <select class="changelog-year-select" data-year-filter aria-label="${text.years}" disabled>
            <option value="all">${text.allYears}</option>
            ${years.map((year) => `<option value="${year}">${year}</option>`).join("")}
          </select>
          <nav class="changelog-month-nav" aria-label="${text.months}">${nav}</nav>
        </aside>
        <div class="changelog-feed">
          ${feed}
          <div class="changelog-empty" hidden><p>${text.empty}</p><button type="button" data-clear>${text.clear}</button></div>
        </div>
      </div>`;
  }
  return { render, labels };
})();

if (typeof module !== "undefined") module.exports = ChangelogTemplate;
if (typeof window !== "undefined") window.__CHANGELOG_TEMPLATE__ = ChangelogTemplate;
