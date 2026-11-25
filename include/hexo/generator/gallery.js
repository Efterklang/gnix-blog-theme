const { getLanguage, getLanguageBasePath, getLanguageKeys, isI18nEnabled, filterByLanguage } = require("../../util/i18n");
const { isEncrypted } = require("../encrypt");

function relatedPost(topic, posts) {
  let best = null;
  let score = 0;
  for (const post of posts) {
    if (isEncrypted(post) || post.published === false) continue;
    let content = String(post._content || post.content || "");
    try { content = decodeURIComponent(content); } catch { /* Keep unencoded Markdown. */ }
    const mentions = content.split(`/${topic.sourcePath}`).length - 1;
    if (mentions > score) {
      score = mentions;
      best = { title: post.title, path: post.path };
    }
  }
  return best;
}

module.exports = (hexo) => {
  hexo.extend.generator.register("gallery", function (locals) {
    const gallery = locals.data.gallery;
    if (!gallery?.photos?.length || !gallery.topics?.length) return [];
    const fullConfig = Object.assign({}, this.config, this.config.theme_config, hexo.theme.config);
    const languages = isI18nEnabled(fullConfig) ? getLanguageKeys(fullConfig) : [null];
    const routes = [
      { suffix: "", mode: "topics" }, { suffix: "all/", mode: "time" }, { suffix: "locations/", mode: "locations" },
      ...gallery.topics.map((topic) => ({ suffix: `${topic.id}/`, mode: "topic", topic })),
      ...(gallery.locations || []).map((location) => ({ suffix: `locations/${location.id}/`, mode: "location", location })),
    ];
    return languages.flatMap((key) => {
      const prefix = key ? getLanguageBasePath(fullConfig, key) : "";
      const collection = key && locals.posts ? filterByLanguage(locals.posts, key, fullConfig) : locals.posts;
      const posts = collection?.toArray ? collection.toArray() : Array.isArray(collection) ? collection : [];
      return routes.map(({ suffix, topic, location, mode }) => ({
        path: `${prefix}gallery/${suffix}index.html`,
        layout: ["gallery"],
        data: {
          gallery: true,
          galleryMode: mode,
          title: topic || location ? `${(topic || location).title} · Gallery` : "Gallery",
          topic,
          location,
          relatedPost: topic ? relatedPost(topic, posts) : null,
          topics: gallery.topics,
          locations: gallery.locations || [],
          photos: topic ? gallery.photos.filter((photo) => photo.topic.id === topic.id) : location ? gallery.photos.filter((photo) => (photo.gps?.city || "未定位") === location.title) : gallery.photos,
          ...(key ? {
            i18n_lang: key,
            lang: getLanguage(fullConfig, key).locale,
            i18n: Object.fromEntries(languages.map((language) => [language, `/${getLanguageBasePath(fullConfig, language)}gallery/${suffix}`])),
          } : {}),
        },
      }));
    });
  });
};
