const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { displayUrl, thumbUrl, placeId } = require("../../include/util/gallery");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const SSR_PHOTO_LIMIT = 18;

const LABELS = {
  viewTime: "Photos",
  viewAlbums: "Albums",
  viewMap: "Map",
  filter: "Filter",
  reset: "Reset",
  year: "Year",
  location: "Location",
  album: "Album",
  searchAlbums: "Search albums",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  resetZoom: "Reset zoom",
  view: "View photograph",
  previous: "Previous photograph",
  next: "Next photograph",
  close: "Close",
  original: "Original ↗",
  map: "Map ↗",
  story: "Read story ↗",
  empty: "No matching photographs",
  mapFit: "Fit all locations",
  mapSelection: "Map selection",
  mapLoading: "Loading map…",
  mapEmpty: "No geotagged photographs match",
  mapError: "Map unavailable",
  photosUnit: "photos",
  removeFilter: "Remove filter",
  noAlbums: "No matching albums",
};

function placeholderStyle(photo) {
  return photo.placeholder ? `background-image:url('${photo.placeholder}');background-size:cover;background-position:center;background-repeat:no-repeat` : undefined;
}

function GalleryImage({ src, width, height, alt, first, cover = false }) {
  const aspectStyle = cover ? undefined : `aspect-ratio:${width}/${height}`;
  return (
    <>
      <img class="gallery-lazy" src={EMPTY_IMAGE} data-gallery-src={src} width={width} height={height} alt={alt} loading="lazy" decoding="async" fetchpriority={first ? "high" : "auto"} style={aspectStyle} />
      <noscript>
        <img src={src} width={width} height={height} alt={alt} loading={first ? "eager" : "lazy"} decoding="async" style={aspectStyle} />
      </noscript>
    </>
  );
}

function PhotoFigure({ photo, index }) {
  const topicTitle = photo.topic.titleEn || photo.topic.title;
  const locationText = photo.gps?.cityEn ? `${photo.gps.cityEn} · ${topicTitle}` : topicTitle || photo.location;
  return (
    <figure
      key={photo.id}
      class="gallery-photo"
      data-gallery-photo
      data-year={photo.date.slice(0, 4)}
      data-topic={photo.topic.id}
      data-place={placeId(photo)}
      data-ratio={photo.width / photo.height}
      data-title={photo.title}
      data-location={locationText}
      data-date={photo.date}
      data-dimensions={`${photo.width} × ${photo.height}`}
      data-latitude={photo.gps?.latitude}
      data-longitude={photo.gps?.longitude}
    >
      <a class="gallery-image-link" href={displayUrl(photo)} aria-label={`${LABELS.view} · ${photo.title}`} aria-haspopup="dialog" data-original={displayUrl(photo)} style={placeholderStyle(photo)}>
        <GalleryImage src={thumbUrl(photo)} width={photo.width} height={photo.height} alt={photo.title} first={index === 0} />
      </a>
      <figcaption class="gallery-caption">
        <span class="gallery-caption-title">{photo.title}</span>
      </figcaption>
    </figure>
  );
}

function dominantPlace(photos) {
  const counts = new Map();
  for (const photo of photos) {
    const place = photo.gps?.cityEn || photo.topic?.titleEn || photo.topic?.title || "";
    if (place) counts.set(place, (counts.get(place) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function DateTile({ date, photos }) {
  const [year = "", monthStr = "", dayStr = ""] = String(date || "").split("-");
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(monthStr, 10) - 1));
  const monthLabel = Number.isNaN(monthIdx) ? monthStr : MONTHS[monthIdx];
  const dayNum = Number.parseInt(dayStr, 10);
  const dayLabel = Number.isNaN(dayNum) ? dayStr : String(dayNum).padStart(2, "0");
  const place = dominantPlace(photos);
  return (
    <div class="gallery-date-tile" data-gallery-date={date} data-year={year} data-place-label={place} aria-label={date}>
      <div class="gallery-date-tile__head">
        <span class="gallery-date-tile__month">{monthLabel}</span>
        <span class="gallery-date-tile__year">{year}</span>
      </div>
      <span class="gallery-date-tile__day">{dayLabel}</span>
      <div class="gallery-date-tile__foot">
        {place ? <span class="gallery-date-tile__place">{place}</span> : null}
        <span class="gallery-date-tile__count" data-date-count>
          {photos.length}
        </span>
      </div>
    </div>
  );
}

function groupByDate(photos) {
  const groups = [];
  for (const photo of photos) {
    const date = String(photo.date || "").slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.photos.push(photo);
    else groups.push({ date, photos: [photo] });
  }
  return groups;
}

module.exports = class extends Component {
  render() {
    const { page, helper } = this.props;
    const photos = page.photos || [];
    const topics = page.topics || [];
    const locationsList = page.locations || [];
    const detail = page.topic || page.location;
    const mode = page.galleryMode || "time";
    const isMap = mode === "map";
    const isLocations = mode === "locations";
    const isTime = mode === "time";
    const overview = mode === "topics" || isLocations;
    const isPhotos = !isMap && !overview;
    const cards = isLocations ? locationsList : topics;
    const title = detail
      ? detail.titleEn || detail.title
      : isMap
        ? LABELS.viewMap
        : isTime
          ? LABELS.viewTime
          : LABELS.viewAlbums;
    const photoMap = new Map(photos.map((photo) => [photo.id, photo]));
    const years = [...new Set([...topics.flatMap((item) => item.years || []), ...photos.map((photo) => photo.date.slice(0, 4))])].sort().reverse();
    const ensureSlash = (url) => (url.endsWith("/") ? url : `${url}/`);
    const viewUrls = {
      time: ensureSlash(helper.localized_url_for("/gallery/")),
      topics: ensureSlash(helper.localized_url_for("/gallery/albums/")),
      map: ensureSlash(helper.localized_url_for("/gallery/map/")),
      albumBase: ensureSlash(helper.localized_url_for("/gallery/")),
    };
    const totalCount = isMap ? page.mappedCount || 0 : overview ? cards.length : photos.length;
    const ssrPhotos = isTime && photos.length > SSR_PHOTO_LIMIT ? photos.slice(0, SSR_PHOTO_LIMIT) : photos;
    const dateGroups = isPhotos ? groupByDate(ssrPhotos) : [];

    return (
      <main
        class={`gallery-page${detail ? " gallery-page--topic" : ""}${isMap ? " gallery-page--map" : ""}`}
        data-gallery
        data-gallery-mode={mode}
        data-gallery-topic={page.topic?.id}
        data-gallery-place={page.location?.id}
        data-gallery-url-time={viewUrls.time}
        data-gallery-url-topics={viewUrls.topics}
        data-gallery-url-map={viewUrls.map}
        data-photos-src={isTime && photos.length > SSR_PHOTO_LIMIT ? helper.url_for("/gallery/photos.json") : undefined}
        data-remove-filter-label={LABELS.removeFilter}
      >
        <noscript>
          <style>{".gallery-page img.gallery-lazy{display:none}"}</style>
        </noscript>

        <header class="gallery-header">
          <div class="gallery-header__lead">
            <h1 class="gallery-title">{title}</h1>
            <span class="gallery-count" data-gallery-count data-total={totalCount} aria-live="polite">
              {totalCount}
            </span>
          </div>

          <div class="gallery-header__actions">
            {page.relatedPost ? (
              <a class="gallery-story-link" href={helper.url_for(page.relatedPost.path)} title={page.relatedPost.title}>
                {LABELS.story}
              </a>
            ) : null}
            {!isMap ? (
              <div class="gallery-zoom-controls">
                <button type="button" class="gallery-icon-btn" data-gallery-zoom-out aria-label={LABELS.zoomOut} title={LABELS.zoomOut}>
                  <Icon name="minus" size={16} />
                </button>
                <button type="button" class="gallery-icon-btn" data-gallery-zoom-in aria-label={LABELS.zoomIn} title={LABELS.zoomIn}>
                  <Icon name="plus" size={16} />
                </button>
              </div>
            ) : null}
          </div>
        </header>

        {isPhotos ? (
          <>
            <div class="gallery-chips" data-gallery-chips hidden>
              <div class="gallery-chips__list" data-gallery-chips-list></div>
              <button type="button" class="gallery-chips__reset" data-gallery-clear>
                {LABELS.reset}
              </button>
            </div>

            <div id="gallery-filter-sheet" class="popup-card gallery-sheet" popover="auto" role="dialog" aria-label={LABELS.filter} data-filter-sheet>
              {years.length ? (
                <section class="gallery-sheet__row">
                  <h3 class="gallery-sheet__label">{LABELS.year}</h3>
                  <div class="gallery-sheet__years">
                    {years.map((year) => (
                      <button key={year} type="button" class="gallery-sheet__year" data-gallery-year={year} aria-pressed="false">
                        {year}
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {locationsList.length ? (
                <section class="gallery-sheet__section">
                  <h3 class="gallery-sheet__label">{LABELS.location}</h3>
                  <div class="gallery-sheet__places">
                    {locationsList.map((place) => (
                      <button key={place.id} type="button" class="gallery-sheet__cell" data-gallery-place-filter={place.id} aria-pressed="false">
                        <span class="gallery-sheet__cell-name">{place.titleEn || place.title}</span>
                        <span class="gallery-sheet__cell-count">{place.count}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {topics.length ? (
                <section class="gallery-sheet__section gallery-sheet__section--albums">
                  <div class="gallery-sheet__section-head">
                    <h3 class="gallery-sheet__label">{LABELS.album}</h3>
                    <div class="gallery-sheet__search-box">
                      <Icon name="search" size={13} class="gallery-sheet__search-icon" />
                      <input type="search" class="gallery-sheet__search" data-gallery-topic-search placeholder={LABELS.searchAlbums} aria-label={LABELS.searchAlbums} />
                    </div>
                  </div>
                  <div class="gallery-sheet__albums" data-gallery-album-list>
                    {topics.map((item) => (
                      <button key={item.id} type="button" class="gallery-sheet__cell" data-gallery-topic-filter={item.id} aria-pressed="false">
                        <span class="gallery-sheet__cell-name">{item.titleEn || item.title}</span>
                        <span class="gallery-sheet__cell-count">{item.count}</span>
                      </button>
                    ))}
                  </div>
                  <p class="gallery-sheet__empty" data-gallery-album-empty hidden>
                    {LABELS.noAlbums}
                  </p>
                </section>
              ) : null}

              <footer class="gallery-sheet__footer" data-sheet-footer hidden>
                <span class="gallery-sheet__status" data-sheet-status></span>
                <button type="button" class="gallery-sheet__reset" data-gallery-clear>
                  {LABELS.reset}
                </button>
              </footer>
            </div>
          </>
        ) : null}

        {isMap ? (
          <section
            class="gallery-map"
            data-gallery-map
            data-map-src={helper.url_for("/gallery/map-data.json")}
            data-maplibre-src={helper.url_for("/js/vendor/maplibre-gl.min.js")}
            data-empty-label={LABELS.mapEmpty}
            data-error-label={LABELS.mapError}
            data-loading-label={LABELS.mapLoading}
            data-photos-unit={LABELS.photosUnit}
            data-view-label={LABELS.view}
            data-close-label={LABELS.close}
            data-album-base={viewUrls.albumBase}
          >
            <div class="gallery-map__canvas" data-gallery-map-canvas></div>
            <div class="gallery-map__controls">
              <button type="button" class="gallery-map__btn" data-map-zoom-in aria-label={LABELS.zoomIn}>
                <Icon name="plus" size={16} />
              </button>
              <button type="button" class="gallery-map__btn" data-map-zoom-out aria-label={LABELS.zoomOut}>
                <Icon name="minus" size={16} />
              </button>
              <button type="button" class="gallery-map__btn" data-map-fit aria-label={LABELS.mapFit}>
                <Icon name="maximize-2" size={15} />
              </button>
            </div>
            <aside class="gallery-map__panel" data-gallery-map-panel hidden aria-label={LABELS.mapSelection}>
              <header class="gallery-map__panel-head">
                <div class="gallery-map__panel-meta">
                  <h2 class="gallery-map__panel-title" data-map-panel-title>{LABELS.mapSelection}</h2>
                  <span class="gallery-map__panel-sub" data-map-panel-sub></span>
                </div>
                <button type="button" class="gallery-map__panel-close" data-map-panel-close aria-label={LABELS.close}>
                  <Icon name="x" size={16} />
                </button>
              </header>
              <div class="gallery-map__panel-body" data-map-panel-body></div>
            </aside>
            <p class="gallery-map__status" data-gallery-map-status>
              {LABELS.mapLoading}
            </p>
          </section>
        ) : overview ? (
          <div class="gallery-surface" data-gallery-surface>
            <div class="gallery-albums" data-gallery-albums>
              {cards.map((item, index) => {
                const cover = photoMap.get(item.coverIds[0]);
                const groupPhotos = photos.filter((photo) => (isLocations ? placeId(photo) === item.id : photo.topic.id === item.id));
                const filterGroups = [
                  ...new Map(
                    groupPhotos.map((photo) => {
                      const group = [photo.date.slice(0, 4), photo.topic.id, placeId(photo)];
                      return [JSON.stringify(group), group];
                    }),
                  ).values(),
                ];
                const cardTitle = item.titleEn || item.title;
                return (
                  <a
                    key={item.id}
                    class="gallery-album"
                    data-gallery-topic={item.id}
                    data-filter-groups={JSON.stringify(filterGroups)}
                    data-years={item.years.join(",")}
                    href={helper.localized_url_for(`/gallery/${isLocations ? "locations/" : ""}${item.id}/`)}
                  >
                    <div class="gallery-album__cover" style={placeholderStyle(cover)}>
                      <GalleryImage src={thumbUrl(cover)} width={cover.width} height={cover.height} alt={cardTitle} first={index === 0} cover />
                    </div>
                    <div class="gallery-album__meta">
                      <span class="gallery-album__title">{cardTitle}</span>
                      <span class="gallery-album__count">{item.count}</span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        ) : (
          <div class="gallery-surface" data-gallery-surface>
            <div class="gallery-grid" data-gallery-grid data-gallery-masonry>
              {dateGroups.flatMap((group, groupIndex) => [
                <DateTile key={`date-${group.date}`} date={group.date} photos={group.photos} />,
                ...group.photos.map((photo, index) => (
                  <PhotoFigure photo={photo} index={groupIndex === 0 ? index : 1} />
                )),
              ])}
            </div>
          </div>
        )}

        {!isMap ? (
          <p class="gallery-empty" data-gallery-empty hidden>
            {LABELS.empty}
          </p>
        ) : null}

        {!overview ? (
          <dialog class="gallery-viewer" data-gallery-viewer aria-labelledby="gallery-viewer-title">
            <div class="gallery-viewer-toolbar">
              <span class="gallery-viewer-counter" data-viewer-counter aria-live="polite"></span>
              <div class="gallery-viewer-controls">
                <button type="button" data-viewer-zoom-out aria-label={LABELS.zoomOut}>
                  <Icon name="minus" size={18} />
                </button>
                <button type="button" class="gallery-viewer-zoom-reset" data-viewer-zoom-reset aria-label={LABELS.resetZoom} hidden>
                  100%
                </button>
                <button type="button" data-viewer-zoom-in aria-label={LABELS.zoomIn}>
                  <Icon name="plus" size={18} />
                </button>
                <button type="button" data-viewer-previous aria-label={LABELS.previous}>
                  <Icon name="arrow-left" size={20} />
                </button>
                <button type="button" data-viewer-next aria-label={LABELS.next}>
                  <Icon name="arrow-right" size={20} />
                </button>
                <button type="button" data-viewer-close aria-label={LABELS.close} autofocus>
                  <Icon name="x" size={20} />
                </button>
              </div>
            </div>
            <div class="gallery-viewer-stage" data-viewer-stage>
              <figure class="gallery-viewer-photo" data-viewer-photo></figure>
            </div>
            <footer class="gallery-viewer-footer">
              <div class="gallery-viewer-identity">
                <h2 id="gallery-viewer-title" data-viewer-title>{LABELS.view}</h2>
                <span class="gallery-viewer-meta" data-viewer-meta></span>
              </div>
              <div class="gallery-viewer-facts">
                <a data-viewer-map target="_blank" rel="noopener noreferrer" hidden>
                  {LABELS.map}
                </a>
                <a data-viewer-original target="_blank" rel="noopener noreferrer">
                  {LABELS.original}
                </a>
              </div>
            </footer>
          </dialog>
        ) : null}
      </main>
    );
  }
};
