function isChangelogPage(page) {
  if (page.changelog === true) return true;
  const path = (page.path || "").replace(/index\.html$/, "").replace(/\/$/, "");
  return /(?:^|\/)(?:change|changelog)$/.test(path) && (page.content || "").includes("<x-changelog");
}

module.exports = { isChangelogPage };
