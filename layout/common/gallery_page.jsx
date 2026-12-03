const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { displayUrl, placeId } = require("../../include/util/gallery");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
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

function PhotoFigure({ photo, index, chinese, labels }) {
  const topicTitle = chinese ? photo.topic.title : photo.topic.titleEn;
  const locationText = photo.gps?.city ? `${chinese ? photo.gps.city : photo.gps.cityEn} · ${topicTitle}` : topicTitle || photo.location;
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
      <a class="gallery-image-link" href={displayUrl(photo)} aria-label={`${labels.view} · ${photo.title}`} aria-haspopup="dialog" data-original={displayUrl(photo)} style={placeholderStyle(photo)}>
        <GalleryImage src={displayUrl(photo)} width={photo.width} height={photo.height} alt={photo.title} first={index === 0} />
      </a>
      <figcaption class="gallery-caption">
        <span class="gallery-caption-title">{photo.title}</span>
      </figcaption>
    </figure>
  );
}

function groupByYear(photos) {
  const groups = new Map();
  for (const photo of photos) {
    const year = photo.date.slice(0, 4);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(photo);
  }
  return [...groups.entries()];
}

module.exports = class extends Component {
  render() {
    const { page, helper } = this.props;
    const photos = page.photos || [];
    const topics = page.topics || [];
    const locationsList = page.locations || [];
    const detail = page.topic || page.location;
    const mode = page.galleryMode || "topics";
    const isMap = mode === "map";
    const isLocations = mode === "locations";
    const isTime = mode === "time";
    const overview = mode === "topics" || isLocations;
    const isPhotos = !isMap && !overview;
    const cards = isLocations ? locationsList : topics;
    const chinese = String(helper.language_locale(page)).startsWith("zh");
    const labels = chinese
      ? {
          all: "全部",
          viewTime: "照片",
          viewAlbums: "相册",
          viewMap: "地图",
          filter: "筛选",
          reset: "重置",
          year: "时间",
          location: "地点",
          album: "相册",
          searchAlbums: "搜索相册",
          backToAlbums: "返回相册",
          zoomIn: "放大网格",
          zoomOut: "缩小网格",
          resetZoom: "重置缩放",
          view: "查看照片",
          previous: "上一张",
          next: "下一张",
          close: "关闭",
          original: "原图 ↗",
          map: "地图 ↗",
          story: "阅读博文 ↗",
          empty: "没有符合条件的照片",
          mapFit: "适配全部位置",
          mapSelection: "地图照片",
          mapLoading: "正在加载地图…",
          mapEmpty: "没有带位置信息的匹配照片",
          mapError: "地图未能加载",
          photosUnit: "张照片",
          removeFilter: "移除筛选",
        }
      : {
          all: "All",
          viewTime: "Photos",
          viewAlbums: "Albums",
          viewMap: "Map",
          filter: "Filter",
          reset: "Reset",
          year: "Year",
          location: "Location",
          album: "Album",
          searchAlbums: "Search albums",
          backToAlbums: "Back to albums",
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
        };
    const title = detail
      ? chinese
        ? detail.title
        : detail.titleEn
      : isMap
        ? labels.viewMap
        : isTime
          ? labels.viewTime
          : labels.viewAlbums;
    const photoMap = new Map(photos.map((photo) => [photo.id, photo]));
    const years = [...new Set([...topics.flatMap((item) => item.years || []), ...photos.map((photo) => photo.date.slice(0, 4))])].sort().reverse();
    const viewUrls = {
      time: helper.localized_url_for("/gallery/all/"),
      topics: helper.localized_url_for("/gallery/"),
      map: helper.localized_url_for("/gallery/map/"),
    };
    const totalCount = isMap ? page.mappedCount || 0 : overview ? cards.length : photos.length;
    const yearGroups = isTime ? groupByYear(photos) : [];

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
        data-remove-filter-label={labels.removeFilter}
      >
        <noscript>
          <style>{".gallery-page img.gallery-lazy{display:none}"}</style>
        </noscript>

        <header class="gallery-header">
          <div class="gallery-header__lead">
            {detail ? (
              <a class="gallery-back" href={viewUrls.topics} data-gallery-back aria-label={labels.backToAlbums}>
                <Icon name="arrow-left" size={18} />
              </a>
            ) : null}
            <h1 class="gallery-title">{title}</h1>
            <span class="gallery-count" data-gallery-count data-total={totalCount} aria-live="polite">
              {totalCount}
            </span>
          </div>

          <div class="gallery-header__actions">
            {page.relatedPost ? (
              <a class="gallery-story-link" href={helper.url_for(page.relatedPost.path)} title={page.relatedPost.title}>
                {labels.story}
              </a>
            ) : null}
            {!isMap ? (
              <div class="gallery-zoom-controls">
                <button type="button" class="gallery-icon-btn" data-gallery-zoom-out aria-label={labels.zoomOut} title={labels.zoomOut}>
                  <Icon name="minus" size={16} />
                </button>
                <button type="button" class="gallery-icon-btn" data-gallery-zoom-in aria-label={labels.zoomIn} title={labels.zoomIn}>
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
                {labels.reset}
              </button>
            </div>

            <div id="gallery-filter-sheet" class="popup-card gallery-sheet" popover="auto" role="dialog" aria-label={labels.filter} data-filter-sheet>
              <header class="gallery-sheet__head">
                <h2 class="gallery-sheet__title">{labels.filter}</h2>
                <div class="gallery-sheet__head-actions">
                  <button type="button" class="gallery-sheet__reset" data-gallery-clear hidden>
                    {labels.reset}
                  </button>
                  <button type="button" class="gallery-sheet__close" popovertarget="gallery-filter-sheet" popovertargetaction="hide" aria-label={labels.close}>
                    <Icon name="x" size={16} />
                  </button>
                </div>
              </header>

              <div class="gallery-sheet__body">
                {years.length ? (
                  <section class="gallery-sheet__section">
                    <h3 class="gallery-sheet__label">{labels.year}</h3>
                    <div class="gallery-sheet__pills">
                      {["all", ...years].map((year) => (
                        <button key={year} type="button" class="gallery-pill" data-gallery-year={year} aria-pressed={year === "all" ? "true" : "false"}>
                          {year === "all" ? labels.all : year}
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}

                {locationsList.length ? (
                  <section class="gallery-sheet__section">
                    <h3 class="gallery-sheet__label">{labels.location}</h3>
                    <div class="gallery-sheet__pills">
                      <button type="button" class="gallery-pill" data-gallery-place-filter="all" aria-pressed="true">
                        {labels.all}
                      </button>
                      {locationsList.map((place) => (
                        <button key={place.id} type="button" class="gallery-pill" data-gallery-place-filter={place.id} aria-pressed="false">
                          {chinese ? place.title : place.titleEn}
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}

                {topics.length ? (
                  <section class="gallery-sheet__section gallery-sheet__section--albums">
                    <h3 class="gallery-sheet__label">{labels.album}</h3>
                    <input type="search" class="gallery-sheet__search" data-gallery-topic-search placeholder={labels.searchAlbums} aria-label={labels.searchAlbums} />
                    <div class="gallery-sheet__list">
                      <button type="button" class="gallery-sheet__option" data-gallery-topic-filter="all" aria-pressed="true">
                        <span>{labels.all}</span>
                      </button>
                      {topics.map((item) => (
                        <button key={item.id} type="button" class="gallery-sheet__option" data-gallery-topic-filter={item.id} aria-pressed="false">
                          <span class="gallery-sheet__option-name">{chinese ? item.title : item.titleEn}</span>
                          <span class="gallery-sheet__option-count">{item.count}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </div>
          </>
        ) : null}

        {isMap ? (
          <section
            class="gallery-map"
            data-gallery-map
            data-map-src={helper.url_for("/gallery/map-data.json")}
            data-maplibre-src={helper.url_for("/js/vendor/maplibre-gl.min.js")}
            data-locale={chinese ? "zh" : "en"}
            data-empty-label={labels.mapEmpty}
            data-error-label={labels.mapError}
            data-loading-label={labels.mapLoading}
            data-photos-unit={labels.photosUnit}
            data-view-label={labels.view}
            data-close-label={labels.close}
            data-album-base={viewUrls.topics}
          >
            <div class="gallery-map__canvas" data-gallery-map-canvas></div>
            <div class="gallery-map__controls">
              <button type="button" class="gallery-map__btn" data-map-zoom-in aria-label={labels.zoomIn}>
                <Icon name="plus" size={16} />
              </button>
              <button type="button" class="gallery-map__btn" data-map-zoom-out aria-label={labels.zoomOut}>
                <Icon name="minus" size={16} />
              </button>
              <button type="button" class="gallery-map__btn" data-map-fit aria-label={labels.mapFit}>
                <Icon name="maximize-2" size={15} />
              </button>
            </div>
            <aside class="gallery-map__panel" data-gallery-map-panel hidden aria-label={labels.mapSelection}>
              <header class="gallery-map__panel-head">
                <div class="gallery-map__panel-meta">
                  <h2 class="gallery-map__panel-title" data-map-panel-title>{labels.mapSelection}</h2>
                  <span class="gallery-map__panel-sub" data-map-panel-sub></span>
                </div>
                <button type="button" class="gallery-map__panel-close" data-map-panel-close aria-label={labels.close}>
                  <Icon name="x" size={16} />
                </button>
              </header>
              <div class="gallery-map__panel-body" data-map-panel-body></div>
            </aside>
            <p class="gallery-map__status" data-gallery-map-status>
              {labels.mapLoading}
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
                      <GalleryImage src={displayUrl(cover)} width={cover.width} height={cover.height} alt={chinese ? item.title : item.titleEn} first={index === 0} cover />
                    </div>
                    <div class="gallery-album__meta">
                      <span class="gallery-album__title">{chinese ? item.title : item.titleEn}</span>
                      <span class="gallery-album__count">{item.count}</span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        ) : isTime ? (
          <div class="gallery-surface" data-gallery-surface>
            {yearGroups.map(([year, groupPhotos], groupIndex) => (
              <section key={year} class="gallery-year-group" data-gallery-year-group={year}>
                <header class="gallery-year-head">
                  <h2 class="gallery-year-heading">{year}</h2>
                  <span class="gallery-year-count" data-year-count>{groupPhotos.length}</span>
                </header>
                <div class="gallery-grid" data-gallery-grid data-gallery-masonry>
                  {groupPhotos.map((photo, index) => (
                    <PhotoFigure photo={photo} index={groupIndex === 0 ? index : 1} chinese={chinese} labels={labels} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div class="gallery-surface" data-gallery-surface>
            <div class="gallery-grid" data-gallery-grid data-gallery-masonry>
              {photos.map((photo, index) => (
                <PhotoFigure photo={photo} index={index} chinese={chinese} labels={labels} />
              ))}
            </div>
          </div>
        )}

        {!isMap ? (
          <p class="gallery-empty" data-gallery-empty hidden>
            {labels.empty}
          </p>
        ) : null}

        {!overview ? (
          <dialog class="gallery-viewer" data-gallery-viewer aria-labelledby="gallery-viewer-title">
            <div class="gallery-viewer-toolbar">
              <span class="gallery-viewer-counter" data-viewer-counter aria-live="polite"></span>
              <div class="gallery-viewer-controls">
                <button type="button" data-viewer-zoom-out aria-label={labels.zoomOut}>
                  <Icon name="minus" size={18} />
                </button>
                <button type="button" class="gallery-viewer-zoom-reset" data-viewer-zoom-reset aria-label={labels.resetZoom} hidden>
                  100%
                </button>
                <button type="button" data-viewer-zoom-in aria-label={labels.zoomIn}>
                  <Icon name="plus" size={18} />
                </button>
                <button type="button" data-viewer-previous aria-label={labels.previous}>
                  <Icon name="arrow-left" size={20} />
                </button>
                <button type="button" data-viewer-next aria-label={labels.next}>
                  <Icon name="arrow-right" size={20} />
                </button>
                <button type="button" data-viewer-close aria-label={labels.close} autofocus>
                  <Icon name="x" size={20} />
                </button>
              </div>
            </div>
            <div class="gallery-viewer-stage" data-viewer-stage>
              <figure class="gallery-viewer-photo" data-viewer-photo></figure>
            </div>
            <footer class="gallery-viewer-footer">
              <div class="gallery-viewer-identity">
                <h2 id="gallery-viewer-title" data-viewer-title>{labels.view}</h2>
                <span class="gallery-viewer-meta" data-viewer-meta></span>
              </div>
              <div class="gallery-viewer-facts">
                <a data-viewer-map target="_blank" rel="noopener noreferrer" hidden>
                  {labels.map}
                </a>
                <a data-viewer-original target="_blank" rel="noopener noreferrer">
                  {labels.original}
                </a>
              </div>
            </footer>
          </dialog>
        ) : null}
      </main>
    );
  }
};
