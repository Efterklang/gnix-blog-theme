const fs = require("node:fs");
const { getLanguage, getLanguageBasePath, getLanguageKeys, isI18nEnabled, filterByLanguage } = require("../../util/i18n");
const { displayUrl, placeId, enrichGps, buildLocations } = require("../../util/gallery");
const { isEncrypted } = require("../encrypt");

let maplibreAssets = null;
function loadMaplibreAssets() {
  if (maplibreAssets) return maplibreAssets;
  try {
    maplibreAssets = [
      { path: "js/vendor/maplibre-gl.min.js", data: () => fs.createReadStream(require.resolve("maplibre-gl/dist/maplibre-gl.js")) },
      { path: "css/vendor/maplibre-gl.min.css", data: () => fs.createReadStream(require.resolve("maplibre-gl/dist/maplibre-gl.css")) },
    ];
  } catch {
    maplibreAssets = [];
  }
  return maplibreAssets;
}

function buildMapData(photos) {
  return photos
    .filter((photo) => photo.gps && Number.isFinite(photo.gps.latitude) && Number.isFinite(photo.gps.longitude))
    .map((photo) => ({
      id: photo.id,
      title: photo.title,
      date: photo.date,
      year: photo.date.slice(0, 4),
      topic: photo.topic.id,
      topicTitle: photo.topic.title,
      topicTitleEn: photo.topic.titleEn,
      place: placeId(photo),
      city: photo.gps.city || "",
      cityEn: photo.gps.cityEn || "",
      width: photo.width,
      height: photo.height,
      ratio: Number((photo.width / photo.height).toFixed(4)),
      src: displayUrl(photo),
      placeholder: photo.placeholder || "",
      lat: Number(photo.gps.latitude.toFixed(6)),
      lng: Number(photo.gps.longitude.toFixed(6)),
    }));
}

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
    const allPhotos = gallery.photos.map((photo) => {
      const gps = enrichGps(photo.gps);
      return gps === photo.gps ? photo : { ...photo, gps };
    });
    const allLocations = buildLocations(allPhotos);
    const mapPhotos = buildMapData(allPhotos);
    const routes = [
      { suffix: "", mode: "time" },
      { suffix: "albums/", mode: "topics" },
      { suffix: "all/", mode: "time" },
      { suffix: "map/", mode: "map" },
      { suffix: "locations/", mode: "locations" },
      ...gallery.topics.map((topic) => ({ suffix: `${topic.id}/`, mode: "topic", topic })),
      ...allLocations.map((location) => ({ suffix: `locations/${location.id}/`, mode: "location", location })),
    ];
    const pages = languages.flatMap((key) => {
      const prefix = key ? getLanguageBasePath(fullConfig, key) : "";
      const collection = key && locals.posts ? filterByLanguage(locals.posts, key, fullConfig) : locals.posts;
      const posts = collection?.toArray ? collection.toArray() : Array.isArray(collection) ? collection : [];
      return routes.map(({ suffix, topic, location, mode }) => ({
        path: `${prefix}gallery/${suffix}index.html`,
        layout: ["gallery"],
        data: {
          gallery: true,
          galleryMode: mode,
          title:
            topic || location
              ? `${(topic || location).titleEn || (topic || location).title} · Gallery`
              : mode === "map"
                ? "Map · Gallery"
                : mode === "topics"
                  ? "Albums · Gallery"
                  : "Gallery",
          topic,
          location,
          relatedPost: topic ? relatedPost(topic, posts) : null,
          topics: gallery.topics,
          locations: allLocations,
          mappedCount: mapPhotos.length,
          photos:
            mode === "map"
              ? []
              : topic
                ? allPhotos.filter((photo) => photo.topic.id === topic.id)
                : location
                  ? allPhotos.filter((photo) => (photo.gps?.city || "未定位") === location.title)
                  : allPhotos,
          ...(key ? {
            i18n_lang: key,
            lang: getLanguage(fullConfig, key).locale,
            i18n: Object.fromEntries(languages.map((language) => [language, `/${getLanguageBasePath(fullConfig, language)}gallery/${suffix}`])),
          } : {}),
        },
      }));
    });
    return [
      ...pages,
      { path: "gallery/map-data.json", data: JSON.stringify(mapPhotos) },
      ...loadMaplibreAssets(),
    ];
  });
};
