const { filterByLanguage, getPageLanguageKey } = require("./i18n");
const { isEncrypted } = require("../hexo/encrypt");

const neighborIndexes = new WeakMap();
const coverIndexes = new WeakMap();
const normalizePath = (value) => String(value || "").replace(/index\.html$/, "").replace(/\/+$/, "");

function coverKey(value) {
  try { const url = new URL(value); return url.origin + decodeURIComponent(url.pathname); } catch (_) { return ""; }
}

function getGalleryCoverPhoto(cover, gallery) {
  if (!gallery || !Array.isArray(gallery.photos)) return null;
  if (!coverIndexes.has(gallery)) {
    const index = new Map();
    for (const photo of gallery.photos) { const key = coverKey(photo.originalUrl); if (key) index.set(key, photo); }
    coverIndexes.set(gallery, index);
  }
  return coverIndexes.get(gallery).get(coverKey(cover)) || null;
}

function getArticleNeighbors(page, posts, config, { allowUnpublished = false } = {}) {
  if (!posts || typeof posts !== "object") return { previous: null, next: null };
  const language = getPageLanguageKey(page, config);
  const key = language + (allowUnpublished ? ":drafts" : ":published");
  let languages = neighborIndexes.get(posts);
  if (!languages) { languages = new Map(); neighborIndexes.set(posts, languages); }
  if (!languages.has(key)) {
    const collection = Array.isArray(posts) ? posts : posts.toArray?.() || [];
    const visible = filterByLanguage(collection, language, config)
      .filter((post) => (allowUnpublished || post.published !== false) && !isEncrypted(post))
      .slice().sort((a, b) => (Number(b.date?.valueOf()) || Date.parse(b.date) || 0) - (Number(a.date?.valueOf()) || Date.parse(a.date) || 0));
    const index = new Map();
    visible.forEach((post, position) => index.set(normalizePath(post.path), { previous: visible[position - 1] || null, next: visible[position + 1] || null }));
    languages.set(key, index);
  }
  return languages.get(key).get(normalizePath(page.path)) || { previous: null, next: null };
}

function estimateReadMinutes(content) {
  const text = String(content || "").replace(/<\/?[a-z][^>]*>/gi, "").trim();
  const cjk = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/g;
  const characters = text.match(cjk)?.length || 0;
  const words = text.replace(cjk, " ").match(/[^\s]+/g)?.length || 0;
  return text ? Math.max(1, Math.ceil(characters / 350 + words / 200)) : 0;
}

function getOpeningExcerpt(content) {
  return String(content || "")
    .replace(/<(script|style|svg|figure|pre|iframe|video|audio)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<img\b[^>]*>/gi, "");
}

module.exports = { getArticleNeighbors, getGalleryCoverPhoto, estimateReadMinutes, getOpeningExcerpt };
