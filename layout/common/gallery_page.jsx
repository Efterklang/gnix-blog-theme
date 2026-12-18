const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { displayUrl, thumbUrl, placeId } = require("../../include/util/gallery");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
const SSR_PHOTO_LIMIT = 18;

const LABELS = {
  viewTime: "Photos",
  viewAlbums: "Albums",
  viewMap: "Map",
  switchView: "Switch view",
  filter: "Filter",
  reset: "Reset",
  done: "Done",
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
  story: "Read story",
  empty: "No matching photographs",
  mapFit: "Fit all locations",
  mapSelection: "Map selection",
  mapLoading: "Loading map…",
  mapEmpty: "No geotagged photographs match",
  mapError: "Map unavailable",
  photosUnit: "photos",
  albumsUnit: "albums",
  filmstrip: "Photographs",
  removeFilter: "Remove filter",
  noAlbums: "No matching albums",
  sortNewest: "Newest first",
  sortOldest: "Oldest first",
  details: "Photo Inspector",
  toggleDetails: "Photo Inspector (I)",
};

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDateSpan(start, end) {
  if (!start && !end) return "";
  const a = String(start || end);
  const b = String(end || start);
  const [sy, sm] = a.split("-");
  const [ey, em] = b.split("-");
  const smi = Number(sm) - 1;
  const emi = Number(em) - 1;
  if (!sy) return "";
  if (sy === ey) {
    if (sm === em && smi >= 0 && smi < 12) return `${SHORT_MONTHS[smi]} ${sy}`;
    if (smi >= 0 && emi >= 0 && smi < 12 && emi < 12) return `${SHORT_MONTHS[smi]}–${SHORT_MONTHS[emi]} ${sy}`;
    return sy;
  }
  return `${sy}–${ey}`;
}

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

function photoFormat(photo) {
  const ext = String(photo.originalUrl || "").split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1] || "";
  return ext ? ext.toUpperCase() : "";
}

function formatByteSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)}MB` : `${Math.round(n / 1024)}KB`;
}

const EXIF_SVG = {
  lens: '<svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="7" r="6.2"/><circle cx="7" cy="7" r="2.4"/><path d="M4.6 7V1M7 4.6h6M9.4 7v6M7 9.4H1"/></svg>',
  aperture: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0m.6 3h10.55M6.551 4.938l3.26 10.034m7.221-10.336l-8.535 6.201m12.062 3.673l-8.535-6.201m.233 12.607l3.261-10.034"/></svg>',
  shutter: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M9 3V1h6v2zm3 19q-1.875 0-3.512-.712T5.625 19.35T3.7 16.487T3 13t.713-3.488T5.65 6.65t2.863-1.937T12 4q1.575 0 3 .525T17.6 6l1.45-1.45l1.4 1.4l-1.4 1.45q.9 1.175 1.425 2.6T21 13q0 1.85-.7 3.488t-1.925 2.862t-2.863 1.938T12 22m0-2q2.925 0 4.963-2.037T19 13t-2.037-4.962T12 6T7.038 8.038T5 13t2.038 4.963T12 20m0-9h5.65q-.45-1.275-1.4-2.238T14.1 7.375zm-1.725 1L13.1 7.1q-1.275-.25-2.562.075t-2.363 1.2zM6.1 14h4.175L7.45 9.1q-.875.975-1.225 2.263T6.1 14m3.8 4.625L12 15H6.35q.425 1.25 1.388 2.225t2.162 1.4m1 .275q1.425.275 2.725-.112t2.2-1.163L13.725 14zm5.65-2q.9-1.025 1.238-2.287T17.9 12h-4.175z"/></svg>',
  iso: '<svg viewBox="0 0 32 32" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M24 21h-3a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2m-3-8v6h3v-6zm-6 8h-5v-2h5v-2h-3a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2h5v2h-5v2h3a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2M6 11h2v10H6z"/><path d="M28 6H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h24a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2M4 24V8h24v16Z"/></svg>',
};

function PhotoFigure({ photo, index }) {
  const topicTitle = photo.topic.titleEn || photo.topic.title;
  const cityLabel = photo.gps?.cityEn || "";
  const locationText = cityLabel ? `${cityLabel} · ${topicTitle}` : topicTitle || photo.location;
  const captionNote = cityLabel || photo.date;
  const fmt = photoFormat(photo);
  const sizeText = formatByteSize(photo.storage?.size);
  const specs = [fmt, `${photo.width} × ${photo.height}`, sizeText].filter(Boolean).join(" • ");
  const ex = photo.exif || {};
  const exifChips = [
    ["lens", ex.focalLength35 || ex.focalLength],
    ["aperture", ex.aperture],
    ["shutter", ex.shutter],
    ["iso", ex.iso != null ? `ISO ${ex.iso}` : ""],
  ].filter(([, v]) => Boolean(v));
  return (
    <figure
      key={photo.id}
      class="gallery-photo"
      data-gallery-photo
      data-id={photo.id}
      data-year={photo.date.slice(0, 4)}
      data-topic={photo.topic.id}
      data-topic-title={topicTitle}
      data-city={cityLabel}
      data-place={placeId(photo)}
      data-ratio={photo.width / photo.height}
      data-width={photo.width}
      data-height={photo.height}
      data-size={photo.storage?.size || ""}
      data-format={fmt}
      data-taken={photo.dateTaken || ""}
      data-title={photo.title}
      data-location={locationText}
      data-date={photo.date}
      data-dimensions={`${photo.width} × ${photo.height}`}
      data-latitude={photo.gps?.latitude}
      data-longitude={photo.gps?.longitude}
      data-exif={photo.exif ? JSON.stringify(photo.exif) : undefined}
      data-tone={photo.toneAnalysis ? JSON.stringify(photo.toneAnalysis) : undefined}
    >
      <a class="gallery-image-link" href={displayUrl(photo)} aria-label={`${LABELS.view} · ${photo.title}`} aria-haspopup="dialog" data-original={displayUrl(photo)} style={placeholderStyle(photo)}>
        <GalleryImage src={thumbUrl(photo)} width={photo.width} height={photo.height} alt={photo.title} first={index === 0} />
      </a>
      <figcaption class="gallery-caption">
        <div class="gallery-caption-head">
          <span class="gallery-caption-title">{photo.title}</span>
          {captionNote ? <span class="gallery-caption-date">{captionNote}</span> : null}
        </div>
        {specs ? <span class="gallery-caption-specs">{specs}</span> : null}
        {topicTitle ? <span class="gallery-caption-tag">{topicTitle}</span> : null}
        {exifChips.length ? (
          <div class="gallery-caption-exif">
            {exifChips.map(([kind, val]) => (
              <span key={kind} class="gallery-caption-chip">
                <span class="gallery-caption-chip__icon" dangerouslySetInnerHTML={{ __html: EXIF_SVG[kind] }}></span>
                <span>{val}</span>
              </span>
            ))}
          </div>
        ) : null}
      </figcaption>
    </figure>
  );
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
    const headerViews = [
      { key: "time", label: LABELS.viewTime, icon: "images", url: viewUrls.time, current: mode === "time" },
      { key: "topics", label: LABELS.viewAlbums, icon: "layout-grid", url: viewUrls.topics, current: mode === "topics" },
      { key: "map", label: LABELS.viewMap, icon: "map", url: viewUrls.map, current: mode === "map" },
    ];
    const showPlaceFilter = locationsList.length > 0 && !isLocations;
    const showTopicFilter = topics.length > 0 && mode !== "topics";
    const totalCount = isMap ? page.mappedCount || 0 : overview ? cards.length : photos.length;
    const ssrPhotos = isTime && photos.length > SSR_PHOTO_LIMIT ? photos.slice(0, SSR_PHOTO_LIMIT) : photos;

    return (
      <main
        class={`gallery-page${detail ? " gallery-page--topic" : ""}${isMap ? " gallery-page--map" : ""}`}
        data-gallery
        data-gallery-mode={mode}
        data-gallery-total={totalCount}
        data-gallery-unit={overview ? LABELS.albumsUnit : LABELS.photosUnit}
        data-gallery-topic={page.topic?.id}
        data-gallery-place={page.location?.id}
        data-gallery-url-time={viewUrls.time}
        data-gallery-url-topics={viewUrls.topics}
        data-gallery-url-map={viewUrls.map}
        data-gallery-album-base={viewUrls.albumBase}
        data-photos-src={isTime && photos.length > SSR_PHOTO_LIMIT ? helper.url_for("/gallery/photos.json") : undefined}
        data-remove-filter-label={LABELS.removeFilter}
      >
        <noscript>
          <style>{".gallery-page img.gallery-lazy{display:none}"}</style>
        </noscript>

        <header class="gallery-header">
          <div class="gallery-header__lead">
            <h1 class="gallery-title">{title}</h1>
          </div>

          <div class="gallery-header__actions">
            {page.relatedPost ? (
              <a class="gallery-story-link" href={helper.url_for(page.relatedPost.path)} title={page.relatedPost.title}>
                <span>{LABELS.story}</span>
                <Icon name="arrow-up-right" size={14} />
              </a>
            ) : null}
            <nav class="gallery-view-tabs" aria-label={LABELS.switchView}>
              {headerViews.map((view) => (
                <a
                  key={view.key}
                  class="gallery-view-tabs__item"
                  href={view.url}
                  data-gallery-view-link={view.key}
                  aria-label={view.label}
                  title={view.label}
                  aria-current={view.current ? "page" : undefined}
                >
                  <Icon name={view.icon} size={16} />
                </a>
              ))}
            </nav>
            {!isMap && !overview ? (
              <button
                type="button"
                class="gallery-sort-btn"
                data-gallery-sort
                data-order="desc"
                data-label-desc={LABELS.sortNewest}
                data-label-asc={LABELS.sortOldest}
                aria-label={LABELS.sortNewest}
                title={LABELS.sortNewest}
              >
                <Icon name="arrow-down-wide-narrow" size={16} class="gallery-sort-btn__icon gallery-sort-btn__icon--desc" />
                <Icon name="arrow-up-narrow-wide" size={16} class="gallery-sort-btn__icon gallery-sort-btn__icon--asc" />
              </button>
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

        <div class="gallery-chips" data-gallery-chips hidden>
          <div class="gallery-chips__list" data-gallery-chips-list></div>
          <button type="button" class="gallery-chips__reset" data-gallery-clear>
            {LABELS.reset}
          </button>
        </div>

        <div id="gallery-filter-sheet" class="popup-card gallery-sheet" popover="auto" role="dialog" aria-label={LABELS.filter} data-filter-sheet>
          <div class="gallery-sheet__handle" aria-hidden="true"></div>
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

          {showPlaceFilter ? (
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

          {showTopicFilter ? (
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

          <footer class="gallery-sheet__footer" data-sheet-footer>
            <span class="gallery-sheet__status" data-sheet-status></span>
            <div class="gallery-sheet__footer-actions">
              <button type="button" class="gallery-sheet__reset" data-gallery-clear hidden>
                {LABELS.reset}
              </button>
              <button type="button" class="gallery-sheet__done" popovertarget="gallery-filter-sheet" popovertargetaction="hide">
                {LABELS.done}
              </button>
            </div>
          </footer>
        </div>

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
            <div class="gallery-map__badge" data-map-badge hidden>
              <span class="gallery-map__badge-dot" aria-hidden="true"></span>
              <span data-map-badge-text></span>
            </div>
            <div class="gallery-map__controls">
              <button type="button" class="gallery-map__btn" data-map-zoom-in aria-label={LABELS.zoomIn} title={LABELS.zoomIn}>
                <Icon name="plus" size={16} />
              </button>
              <button type="button" class="gallery-map__btn" data-map-zoom-out aria-label={LABELS.zoomOut} title={LABELS.zoomOut}>
                <Icon name="minus" size={16} />
              </button>
              <button type="button" class="gallery-map__btn" data-map-fit aria-label={LABELS.mapFit} title={LABELS.mapFit}>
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
                if (!cover) return null;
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
                const cardSub = [isLocations ? "" : item.cityEn || item.city, formatDateSpan(item.startDate, item.endDate)].filter(Boolean).join(" · ");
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
                      <div class="gallery-album__head">
                        <span class="gallery-album__title">{cardTitle}</span>
                        <span class="gallery-album__count">{item.count}</span>
                      </div>
                      {cardSub ? <span class="gallery-album__sub">{cardSub}</span> : null}
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        ) : (
          <div class="gallery-surface" data-gallery-surface>
            <div class="gallery-grid" data-gallery-grid data-gallery-masonry>
              {ssrPhotos.map((photo, index) => (
                <PhotoFigure photo={photo} index={index} />
              ))}
            </div>
          </div>
        )}

        {!isMap ? (
          <div class="gallery-empty" data-gallery-empty hidden>
            <p class="gallery-empty__text">{overview ? LABELS.noAlbums : LABELS.empty}</p>
            <button type="button" class="gallery-empty__reset" data-gallery-clear hidden>
              {LABELS.reset}
            </button>
          </div>
        ) : null}

        {!overview ? (
          <dialog
            class="gallery-viewer"
            data-gallery-viewer
            data-maplibre-src={helper.url_for("/js/vendor/maplibre-gl.min.js")}
            data-maplibre-css={helper.url_for("/css/vendor/maplibre-gl.min.css")}
            aria-labelledby="gallery-viewer-title"
          >
            <div class="gallery-viewer-backdrop" data-viewer-backdrop aria-hidden="true"></div>
            <h2 id="gallery-viewer-title" class="gallery-viewer-sr-title" data-viewer-title>{LABELS.view}</h2>
            <div class="gallery-viewer-body">
              <div class="gallery-viewer-main">
                <div class="gallery-viewer-stage" data-viewer-stage>
                  <div class="gallery-viewer-toolbar">
                    <span class="gallery-viewer-counter" data-viewer-counter aria-live="polite"></span>
                    <div class="gallery-viewer-controls">
                      <button type="button" data-viewer-zoom-out aria-label={LABELS.zoomOut} title={LABELS.zoomOut}>
                        <Icon name="minus" size={16} />
                      </button>
                      <button type="button" class="gallery-viewer-zoom-reset" data-viewer-zoom-reset aria-label={LABELS.resetZoom} title={LABELS.resetZoom} hidden>
                        100%
                      </button>
                      <button type="button" data-viewer-zoom-in aria-label={LABELS.zoomIn} title={LABELS.zoomIn}>
                        <Icon name="plus" size={16} />
                      </button>
                      <a class="gallery-viewer-control-link" data-viewer-original target="_blank" rel="noopener noreferrer" aria-label={LABELS.original} title={LABELS.original}>
                        <Icon name="arrow-up-right" size={16} />
                      </a>
                      <button
                        type="button"
                        data-viewer-inspector-toggle
                        aria-label={LABELS.toggleDetails}
                        title={LABELS.toggleDetails}
                        aria-expanded="false"
                        aria-controls="gallery-viewer-inspector"
                      >
                        <Icon name="panel-right" size={16} />
                      </button>
                      <button type="button" data-viewer-close aria-label={LABELS.close} title={LABELS.close} autofocus>
                        <Icon name="x" size={17} />
                      </button>
                    </div>
                  </div>
                  <button type="button" class="gallery-viewer-edge gallery-viewer-edge--prev" data-viewer-previous-edge aria-label={LABELS.previous}>
                    <Icon name="chevron-left" size={20} />
                  </button>
                  <figure class="gallery-viewer-photo" data-viewer-photo></figure>
                  <div class="gallery-viewer-progress" data-viewer-loading hidden aria-hidden="true"></div>
                  <button type="button" class="gallery-viewer-edge gallery-viewer-edge--next" data-viewer-next-edge aria-label={LABELS.next}>
                    <Icon name="chevron-right" size={20} />
                  </button>
                </div>
                <div class="gallery-viewer-strip" data-viewer-strip role="listbox" aria-label={LABELS.filmstrip} hidden></div>
              </div>

              <aside id="gallery-viewer-inspector" class="gallery-viewer-inspector" data-viewer-inspector aria-label={LABELS.details} hidden>
                <header class="gallery-viewer-inspector__head">
                  <h3 class="gallery-viewer-inspector__title">{LABELS.details}</h3>
                  <button type="button" class="gallery-viewer-inspector__close" data-viewer-inspector-close aria-label={LABELS.close}>
                    <Icon name="x" size={16} />
                  </button>
                </header>
                <div class="gallery-viewer-inspector__body" data-viewer-inspector-body></div>
              </aside>
            </div>
          </dialog>
        ) : null}
      </main>
    );
  }
};
