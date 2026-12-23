const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");
const { getLanguage, getLanguageBasePath, getLanguageKeys, isI18nEnabled, filterByLanguage } = require("../../util/i18n");
const { displayUrl, thumbUrl, placeId, enrichGps, buildLocations } = require("../../util/gallery");
const { isEncrypted } = require("../encrypt");

const PH_CACHE_PATH = join(tmpdir(), "gnix-build-cache", "gallery-ph-cache.json");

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

// Re-encode 128px lossless (~6KB) gallery placeholders into tiny 16px WebP (~130B, ~42x smaller),
// cached on disk so rebuilds add <5ms while slashing gallery HTML & JSON by >20x.
async function compactPlaceholders(photos) {
  let cache = {};
  try {
    if (fs.existsSync(PH_CACHE_PATH)) cache = JSON.parse(fs.readFileSync(PH_CACHE_PATH, "utf8")) || {};
  } catch {
    cache = {};
  }
  let dirty = false;
  let sharp = null;
  const result = await Promise.all(
    photos.map(async (photo) => {
      const raw = photo.placeholder;
      if (!raw || raw.length <= 320) return photo;
      const hash = createHash("sha256").update(raw).digest("base64url").slice(0, 16);
      if (cache[hash]) return { ...photo, placeholder: cache[hash] };
      try {
        sharp ||= require("sharp");
        const buf = Buffer.from(raw.replace(/^data:image\/\w+;base64,/, ""), "base64");
        const out = await sharp(buf).resize({ width: 16, height: 16, fit: "inside" }).webp({ quality: 75, effort: 4 }).toBuffer();
        const compact = `data:image/webp;base64,${out.toString("base64")}`;
        cache[hash] = compact;
        dirty = true;
        return { ...photo, placeholder: compact };
      } catch {
        return photo;
      }
    }),
  );
  if (dirty) {
    try {
      fs.mkdirSync(dirname(PH_CACHE_PATH), { recursive: true });
      fs.writeFileSync(PH_CACHE_PATH, JSON.stringify(cache));
    } catch {
      // Best-effort cache write.
    }
  }
  return result;
}

function photoFormat(photo) {
  const ext = String(photo.originalUrl || "").split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1] || "";
  return ext ? ext.toUpperCase() : "";
}

function buildMapData(photos) {
  return photos
    .filter((photo) => photo.gps && Number.isFinite(photo.gps.latitude) && Number.isFinite(photo.gps.longitude))
    .map((photo) => ({
      id: photo.id,
      title: photo.title,
      date: photo.date,
      taken: photo.dateTaken || "",
      year: photo.date.slice(0, 4),
      topic: photo.topic.id,
      topicTitle: photo.topic.title,
      topicTitleEn: photo.topic.titleEn,
      place: placeId(photo),
      city: photo.gps.city || "",
      cityEn: photo.gps.cityEn || "",
      width: photo.width,
      height: photo.height,
      size: photo.storage?.size || 0,
      format: photoFormat(photo),
      ratio: Number((photo.width / photo.height).toFixed(4)),
      src: thumbUrl(photo),
      original: displayUrl(photo),
      placeholder: photo.placeholder || "",
      lat: Number(photo.gps.latitude.toFixed(6)),
      lng: Number(photo.gps.longitude.toFixed(6)),
      ...(photo.exif ? { exif: photo.exif } : {}),
      ...(photo.toneAnalysis ? { tone: photo.toneAnalysis } : {}),
    }));
}

function buildPhotosManifest(photos) {
  return photos.map((photo) => {
    const topicTitle = photo.topic.titleEn || photo.topic.title;
    const loc = photo.gps?.cityEn ? `${photo.gps.cityEn} · ${topicTitle}` : topicTitle || photo.location || "";
    return {
      id: photo.id,
      t: photo.title,
      d: photo.date,
      dt: photo.dateTaken || "",
      y: photo.date.slice(0, 4),
      tp: photo.topic.id,
      p: placeId(photo),
      pl: photo.gps?.cityEn || topicTitle || "",
      l: loc,
      w: photo.width,
      h: photo.height,
      sz: photo.storage?.size || 0,
      fmt: photoFormat(photo),
      r: Number((photo.width / photo.height).toFixed(4)),
      s: thumbUrl(photo),
      o: displayUrl(photo),
      ph: photo.placeholder || "",
      lat: photo.gps?.latitude,
      lng: photo.gps?.longitude,
      ...(photo.exif ? { ex: photo.exif } : {}),
      ...(photo.toneAnalysis ? { tn: photo.toneAnalysis } : {}),
    };
  });
}

function prepareDecodedPosts(posts) {
  const prepared = [];
  for (const post of posts) {
    if (isEncrypted(post) || post.published === false) continue;
    let content = String(post._content || post.content || "");
    if (!content.includes("photos/")) continue;
    try { content = decodeURIComponent(content); } catch { /* Keep unencoded Markdown. */ }
    prepared.push({ title: post.title, path: post.path, content });
  }
  return prepared;
}

function relatedPost(topic, decodedPosts) {
  let best = null;
  let score = 0;
  const marker = `/${topic.sourcePath}`;
  for (const post of decodedPosts) {
    if (!post.content.includes(marker)) continue;
    const mentions = post.content.split(marker).length - 1;
    if (mentions > score) {
      score = mentions;
      best = { title: post.title, path: post.path };
    }
  }
  return best;
}

module.exports = (hexo) => {
  hexo.extend.generator.register("gallery", async function (locals) {
    const gallery = locals.data.gallery;
    if (!gallery?.photos?.length || !gallery.topics?.length) return [];
    const fullConfig = Object.assign({}, this.config, this.config.theme_config, hexo.theme.config);
    const languages = isI18nEnabled(fullConfig) ? getLanguageKeys(fullConfig) : [null];
    const enriched = gallery.photos.map((photo) => {
      const gps = enrichGps(photo.gps);
      return gps === photo.gps ? photo : { ...photo, gps };
    });
    const allPhotos = await compactPlaceholders(enriched);
    const allLocations = buildLocations(allPhotos);
    const mapPhotos = buildMapData(allPhotos);
    const photosManifest = buildPhotosManifest(allPhotos);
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
      const decodedPosts = prepareDecodedPosts(posts);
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
          relatedPost: topic ? relatedPost(topic, decodedPosts) : null,
          topics: gallery.topics,
          locations: allLocations,
          mappedCount: mapPhotos.length,
          totalPhotoCount: allPhotos.length,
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
      { path: "gallery/photos.json", data: JSON.stringify(photosManifest) },
      { path: "gallery/map-data.json", data: JSON.stringify(mapPhotos) },
      ...loadMaplibreAssets(),
    ];
  });
};
