const { createHash } = require("node:crypto");
const { escapeHTML, unescapeHTML } = require("./text");

function displayUrl(photo) {
  const url = new URL(photo.originalUrl);
  // fmt=auto can cache JPEG XL even for JPEG sources. Explicit WebP keeps
  // every gallery view and article preview decodable across browsers.
  url.searchParams.set("fmt", "webp");
  if (photo.storage?.etag) url.searchParams.set("v", photo.storage.etag);
  return url.href;
}

function thumbUrl(photo, width = 720) {
  const url = new URL(displayUrl(photo));
  url.searchParams.set("w", String(width));
  return url.href;
}

// Subjects come from directories. GPS independently supplies a nearby city, not a street address.
const TOPICS = {
  UESTC: ["uestc", "UESTC"],
  成都自然博物馆: ["chengdu-natural-museum", "Chengdu Natural History Museum"],
  大熊猫基地: ["panda-base", "Chengdu Panda Base"],
  MISC: ["misc", "Miscellany"],
  黄岛: ["huangdao", "Huangdao"],
  第二海水浴场: ["second-beach", "No. 2 Bathing Beach"],
  海底世界: ["underwater-world", "Qingdao Underwater World"],
  琅琊台: ["langya-terrace", "Langya Terrace"],
  乐山: ["leshan", "Leshan"],
  珠山秀谷: ["zhushan-xiugu", "Zhushan Xiugu"],
  宜宾: ["yibin", "Yibin"],
  故宫: ["forbidden-city", "The Forbidden City"],
  圆明园: ["old-summer-palace", "Old Summer Palace"],
  天坛: ["temple-of-heaven", "Temple of Heaven"],
  颐和园: ["summer-palace", "Summer Palace"],
  高铁新城: ["suzhou-north", "Suzhou North"],
  金鸡湖: ["jinji-lake", "Jinji Lake"],
  留园: ["lingering-garden", "The Lingering Garden"],
  沧浪亭: ["canglang-pavilion", "Canglang Pavilion"],
  网师园: ["master-of-nets", "Master of the Nets Garden"],
  狮子林: ["lion-grove", "Lion Grove Garden"],
  拙政园: ["humble-administrators-garden", "Humble Administrator’s Garden"],
  虎丘: ["tiger-hill", "Tiger Hill"],
  市南: ["shinan", "Shinan"],
  深蓝之光: ["deep-blue", "Deep Blue"],
  海军公园: ["navy-park", "Navy Park"],
  青西郊野公园: ["qingxi-country-park", "Qingxi Country Park"],
};
const CITIES = [
  ["成都", "Chengdu", 30.66, 104.06, 85],
  ["青岛", "Qingdao", 36.06, 120.38, 95],
  ["北京", "Beijing", 39.90, 116.40, 65],
  ["苏州", "Suzhou", 31.30, 120.60, 45],
  ["宜宾", "Yibin", 28.75, 104.64, 40],
  ["乐山", "Leshan", 29.55, 103.77, 40],
  ["上海", "Shanghai", 31.23, 121.47, 75],
  ["南京", "Nanjing", 32.06, 118.80, 65],
  ["安顺", "Anshun", 26.25, 105.95, 65],
  ["晋城", "Jincheng", 35.49, 112.85, 80],
];

function resolveNearbyCity(latitude, longitude) {
  return CITIES.map(([city, cityEn, lat, lon, radius]) => {
    const north = (latitude - lat) * 111.32;
    const east = (longitude - lon) * 111.32 * Math.cos((latitude * Math.PI) / 180);
    return { city, cityEn, radius, distance: Math.hypot(north, east) };
  })
    .filter((city) => city.distance <= city.radius)
    .sort((a, b) => a.distance - b.distance)[0];
}

function enrichGps(gps, topic) {
  if (!gps || !Number.isFinite(gps.latitude) || !Number.isFinite(gps.longitude)) return gps;
  // Qingxi is in Shanghai even when Suzhou's city center is nearer.
  if (topic?.id === "qingxi-country-park") return { ...gps, city: "上海", cityEn: "Shanghai" };
  if (gps.city) return gps;
  const nearby = resolveNearbyCity(gps.latitude, gps.longitude);
  if (!nearby) return gps;
  return { ...gps, city: nearby.city, cityEn: nearby.cityEn };
}

function topicFromPath(sourcePath) {
  const folder = String(sourcePath).split("/").slice(1, -1).join("/") || "MISC";
  const [id, titleEn] = TOPICS[folder] || [`topic-${createHash("sha256").update(folder).digest("hex").slice(0, 10)}`, folder];
  return { id, title: folder === "MISC" ? "随拍" : folder, titleEn, sourcePath: `photos/${folder}/` };
}

function locationFromExif(exif = {}, topic) {
  let latitude = Number(exif.GPSLatitude);
  let longitude = Number(exif.GPSLongitude);
  if (exif.GPSLatitude == null || exif.GPSLongitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (exif.GPSLatitudeRef === "S") latitude = -Math.abs(latitude);
  if (exif.GPSLongitudeRef === "W") longitude = -Math.abs(longitude);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return enrichGps({ latitude, longitude, city: "", cityEn: "" }, topic);
}

function placeId(photo) {
  return (photo.gps?.cityEn || "Unlocated").toLowerCase().replaceAll(" ", "-");
}

function buildTopics(photos) {
  const groups = new Map();
  for (const photo of photos) {
    if (!groups.has(photo.topic.id)) groups.set(photo.topic.id, { ...photo.topic, photos: [] });
    groups.get(photo.topic.id).photos.push(photo);
  }
  return [...groups.values()].map(({ photos: items, ...topic }) => {
    const cities = new Map();
    for (const photo of items) if (photo.gps?.city) cities.set(photo.gps.city, (cities.get(photo.gps.city) || 0) + 1);
    const city = [...cities].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
    const cover = topic.id === "chengdu-natural-museum" ? items.find((photo) => photo.title === "自然博物馆") || items[0] : items[0];
    const second = topic.id === "chengdu-natural-museum" ? items.find((photo) => photo.title.includes("雪豹")) : items[Math.floor(items.length / 2)];
    return {
      ...topic, count: items.length, city,
      cityEn: items.find((photo) => photo.gps?.city === city)?.gps?.cityEn || "",
      startDate: items.at(-1).date, endDate: items[0].date,
      years: [...new Set(items.map((photo) => photo.date.slice(0, 4)))],
      coverIds: [cover.id, second?.id || items.at(-1).id],
    };
  }).sort((a, b) => b.endDate.localeCompare(a.endDate));
}

function buildLocations(photos) {
  const groups = new Map();
  for (const photo of photos) {
    const city = photo.gps?.city || "未定位";
    if (!groups.has(city)) groups.set(city, []);
    groups.get(city).push(photo);
  }
  return [...groups].map(([title, items]) => {
    const titleEn = items[0].gps?.cityEn || "Unlocated";
    const cover = items.find((photo) => photo.width / photo.height > 1.2) || items[0];
    return {
      id: titleEn.toLowerCase().replaceAll(" ", "-"), title, titleEn,
      count: items.length, coverIds: [cover.id, items[Math.floor(items.length / 2)].id],
      startDate: items.at(-1).date, endDate: items[0].date,
      years: [...new Set(items.map((photo) => photo.date.slice(0, 4)))],
    };
  }).sort((a, b) => b.count - a.count);
}

const galleryIndexCache = new WeakMap();

function getGalleryIndex(gallery) {
  let index = galleryIndexCache.get(gallery);
  if (index) return index;
  const photos = new Map(gallery.photos.map((photo) => [photo.id, photo]));
  const groups = new Map();
  for (const photo of gallery.photos) {
    if (!groups.has(photo.topic.id)) groups.set(photo.topic.id, []);
    groups.get(photo.topic.id).push(photo);
  }
  const previews = new Map(gallery.topics.map((topic) => {
    const items = groups.get(topic.id) || [];
    const selected = [...new Set(topic.coverIds)].map((id) => photos.get(id)).filter(Boolean);
    const candidates = [items[Math.floor(items.length / 2)], ...items];
    for (const photo of candidates) {
      if (selected.length >= 3) break;
      if (photo && !selected.some((item) => item.id === photo.id)) selected.push(photo);
    }
    return [topic.id, selected.slice(0, 3).map((photo) => ({
      src: thumbUrl(photo, 480), placeholder: photo.placeholder || "", title: photo.title, date: photo.date,
    }))];
  }));
  index = {
    byId: new Map(gallery.topics.map((topic) => [topic.id, topic])),
    byName: new Map(gallery.topics.map((topic) => [topic.sourcePath.slice(7, -1), topic])),
    previews,
  };
  galleryIndexCache.set(gallery, index);
  return index;
}

// Existing Markdown gallery links become native internal links with on-demand previews.
function enhanceGalleryLinks(content, gallery, helper) {
  if (!gallery?.topics?.length || !content || (!content.includes("gallery.vluv.space") && !content.includes("/gallery/"))) return content;
  const { byId, byName, previews } = getGalleryIndex(gallery);
  return content.replace(/<a\b([^>]*?)href=("|')([^"']+)\2([^>]*)>([\s\S]*?)<\/a>/gi, (match, before, quote, rawHref, after, text) => {
    let url;
    try { url = new URL(unescapeHTML(rawHref), "https://vluv.space"); } catch { return match; }
    let topics;
    if (url.hostname === "gallery.vluv.space") {
      topics = (url.searchParams.get("tags") || "").split(",").map((name) => byName.get(name)).filter(Boolean);
    } else {
      const id = url.pathname.match(/\/gallery\/([^/]+)\/?$/)?.[1];
      topics = (url.hostname === "vluv.space" && byId.has(id)) ? [byId.get(id)] : [];
    }
    if (!topics.length) return match;
    const topic = topics[0];
    const target = topics.length === 1 ? `/gallery/${topic.id}/` : `/gallery/?topics=${topics.map((item) => item.id).join(",")}`;
    const preview = previews.get(topic.id) || [];
    const attributes = `${before} ${after}`.replace(/\s*(?:target|rel|class)=(?:"[^"]*"|'[^']*')/gi, "");
    const chinese = String(helper.language_locale()).startsWith("zh");
    const label = topics.map((item) => chinese ? item.title : item.titleEn).join(" · ");
    const labelHtml = url.hostname === "gallery.vluv.space" || !text.trim() ? escapeHTML(label) : text;
    return `<a ${attributes} class="gallery-topic-link" href="${escapeHTML(helper.localized_url_for(target))}" data-gallery-preview="${escapeHTML(JSON.stringify(preview))}"><span>${labelHtml}</span><span class="gallery-topic-link__arrow" aria-hidden="true">↗</span></a>`;
  });
}

const topicMatchersCache = new WeakMap();
const postAlbumsCache = new WeakMap();

function getTopicMatchers(gallery) {
  let matchers = topicMatchersCache.get(gallery);
  if (matchers) return matchers;
  matchers = gallery.topics
    .filter((topic) => topic?.id && topic.sourcePath)
    .map((topic) => {
      const folder = topic.sourcePath.slice(7, -1);
      const escapedId = topic.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return {
        topic,
        folder,
        sourceMarker: `/${topic.sourcePath}`,
        pathRe: new RegExp(`/gallery/${escapedId}(?:/|["')\\s?#]|$)`),
      };
    });
  topicMatchersCache.set(gallery, matchers);
  return matchers;
}

function getPostAlbums(post, gallery, helper, page = post) {
  if (!post || !gallery?.topics?.length) return [];
  const langKey = typeof helper?.language_key === "function" ? helper.language_key(page) : null;
  const locale = typeof helper?.language_locale === "function" ? helper.language_locale(page) : page?.lang || "";
  const chinese = String(locale).toLowerCase().startsWith("zh");
  const cacheKey = `${langKey || ""}:${chinese ? 1 : 0}`;

  let byPost = postAlbumsCache.get(post);
  if (byPost?.has(cacheKey)) return byPost.get(cacheKey);

  let content = String(post._content || post.content || "");
  if (post.cover) content += `\n${post.cover}`;
  let decoded = content;
  try {
    decoded = decodeURIComponent(content);
  } catch {
    /* Keep raw Markdown when malformed escapes appear. */
  }
  const tagLists = [...decoded.matchAll(/[?&]tags=([^&"'()\s<>]+)/gi)].map((m) => m[1].split(",").map((part) => part.trim()));

  const matched = [];
  for (const { topic, folder, sourceMarker, pathRe } of getTopicMatchers(gallery)) {
    const mentions = decoded.split(sourceMarker).length - 1;
    const pathMatch = pathRe.test(content);
    const tagMatch = tagLists.some((list) => list.includes(folder));
    const linked = pathMatch || tagMatch;
    if (!linked && (topic.id === "misc" || mentions === 0)) continue;
    const rawUrl = typeof helper?.localized_url_for === "function" ? helper.localized_url_for(`/gallery/${topic.id}/`, langKey) : `/gallery/${topic.id}/`;
    const url = String(rawUrl).endsWith("/") ? String(rawUrl) : `${rawUrl}/`;
    matched.push({
      id: topic.id,
      title: chinese ? topic.title : topic.titleEn || topic.title,
      url,
      count: topic.count || 0,
      linked,
      mentions,
    });
  }
  const result = matched
    .sort((a, b) => Number(b.linked) - Number(a.linked) || b.mentions - a.mentions)
    .map(({ id, title, url, count }) => ({ id, title, url, count }));

  if (!byPost) {
    byPost = new Map();
    postAlbumsCache.set(post, byPost);
  }
  byPost.set(cacheKey, result);
  return result;
}

module.exports = { topicFromPath, locationFromExif, enrichGps, buildTopics, buildLocations, enhanceGalleryLinks, getPostAlbums, displayUrl, thumbUrl, placeId };
