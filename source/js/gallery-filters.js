export function parseGalleryFilters(search, defaults = {}, years = []) {
  const params = new URLSearchParams(search);
  const values = (key, fallback) => new Set((params.has(key) ? params.get(key) : fallback || "").split(",").filter(Boolean));
  const requested = params.get("year");
  const sort = params.get("sort") === "asc" ? "asc" : "desc";
  return {
    view: defaults.view || "topics",
    year: years.includes(requested) ? requested : "all",
    topics: values("topics", defaults.topic),
    places: values("places", defaults.place),
    sort,
  };
}

export function matchesGalleryFilters(groups, state) {
  return groups.some(([year, topic, place]) =>
    (state.year === "all" || year === state.year) &&
    (!state.topics.size || state.topics.has(topic)) &&
    (!state.places.size || state.places.has(place)));
}

export function galleryFilterUrl(base, state) {
  const url = new URL(base);
  // Gallery routes are directories. Hexo's slash redirect discards the query
  // string, so normalize before adding any filter parameters.
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  for (const key of ["year", "topics", "places", "sort"]) url.searchParams.delete(key);
  if (state.year !== "all") url.searchParams.set("year", state.year);
  if (state.topics.size) url.searchParams.set("topics", [...state.topics].sort().join(","));
  if (state.places.size) url.searchParams.set("places", [...state.places].sort().join(","));
  if (state.sort === "asc") url.searchParams.set("sort", "asc");
  return url.href;
}

export function sameGalleryFilters(a, b) {
  return a.view === b.view && a.year === b.year && (a.sort || "desc") === (b.sort || "desc") &&
    a.topics.size === b.topics.size && [...a.topics].every((id) => b.topics.has(id)) &&
    a.places.size === b.places.size && [...a.places].every((id) => b.places.has(id));
}
