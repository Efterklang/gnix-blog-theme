const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { displayUrl, placeId } = require("../../include/util/gallery");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
function placeholderStyle(photo) {
  return photo.placeholder ? `background-image:url('${photo.placeholder}');background-size:cover;background-position:center;background-repeat:no-repeat` : undefined;
}
function GalleryImage({ src, width, height, alt, first }) {
  return (
    <>
      <img class="gallery-lazy" src={EMPTY_IMAGE} data-gallery-src={src} width={width} height={height} alt={alt} loading="lazy" decoding="async" fetchpriority={first ? "high" : "auto"} style={`aspect-ratio:${width}/${height}`} />
      <noscript>
        <img src={src} width={width} height={height} alt={alt} loading={first ? "eager" : "lazy"} decoding="async" style={`aspect-ratio:${width}/${height}`} />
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
    const cards = isLocations ? locationsList : topics;
    const chinese = String(helper.language_locale(page)).startsWith("zh");
    const labels = chinese
      ? {
          all: "全部",
          viewLabel: "相册视图",
          viewTime: "时间",
          viewAlbums: "相册",
          viewMap: "地图",
          year: "时间",
          location: "地点",
          album: "相册",
          searchAlbums: "搜索相册",
          clear: "清除",
          backToAlbums: "相册",
          zoom: "缩放网格",
          zoomIn: "放大",
          zoomOut: "缩小",
          resetZoom: "重置缩放",
          view: "查看照片",
          previous: "上一张",
          next: "下一张",
          close: "关闭",
          original: "原图 ↗",
          map: "地图 ↗",
          story: "阅读博文 ↗",
          empty: "没有符合条件的照片",
          mapControls: "地图控制",
          mapFit: "适配全部位置",
          mapSelection: "地图照片",
          mapLoading: "正在加载地图…",
          mapEmpty: "没有带位置信息的匹配照片",
          mapError: "地图未能加载",
          photosUnit: "张照片",
          albumsUnit: "个相册",
        }
      : {
          all: "All",
          viewLabel: "Gallery view",
          viewTime: "Time",
          viewAlbums: "Albums",
          viewMap: "Map",
          year: "Year",
          location: "Location",
          album: "Album",
          searchAlbums: "Search albums",
          clear: "Clear",
          backToAlbums: "Albums",
          zoom: "Grid zoom",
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
          mapControls: "Map controls",
          mapFit: "Fit all locations",
          mapSelection: "Map selection",
          mapLoading: "Loading map…",
          mapEmpty: "No geotagged photographs match",
          mapError: "Map unavailable",
          photosUnit: "photos",
          albumsUnit: "albums",
        };
    const title = detail ? (chinese ? detail.title : detail.titleEn) : "Gallery";
    const photoMap = new Map(photos.map((photo) => [photo.id, photo]));
    const years = [...new Set([...topics.flatMap((item) => item.years || []), ...photos.map((photo) => photo.date.slice(0, 4))])].sort().reverse();
    const viewUrls = {
      time: helper.localized_url_for("/gallery/all/"),
      topics: helper.localized_url_for("/gallery/"),
      map: helper.localized_url_for("/gallery/map/"),
    };
    const activeView = isMap ? "map" : mode === "topics" ? "topics" : isTime ? "time" : "";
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
      >
        <noscript>
          <style>{".gallery-page img.gallery-lazy{display:none}"}</style>
        </noscript>

        <header class="gallery-header">
          <div class="gallery-header__lead">
            {detail ? (
              <a class="gallery-back" href={viewUrls.topics} data-gallery-back>
                <Icon name="arrow-left" size={14} />
                <span>{labels.backToAlbums}</span>
              </a>
            ) : null}
            <h1 class="gallery-title">{title}</h1>
          </div>
          <div class="gallery-header__actions">
            {page.relatedPost ? (
              <a class="gallery-story-link" href={helper.url_for(page.relatedPost.path)} title={page.relatedPost.title}>
                {labels.story}
              </a>
            ) : null}
            <nav class="gallery-views" aria-label={labels.viewLabel}>
              <a class="gallery-views__item" href={viewUrls.time} data-gallery-view-link="time" aria-current={activeView === "time" ? "page" : undefined}>
                <Icon name="clock" size={14} />
                <span>{labels.viewTime}</span>
              </a>
              <a class="gallery-views__item" href={viewUrls.topics} data-gallery-view-link="topics" aria-current={activeView === "topics" ? "page" : undefined}>
                <Icon name="layout-grid" size={14} />
                <span>{labels.viewAlbums}</span>
              </a>
              <a class="gallery-views__item" href={viewUrls.map} data-gallery-view-link="map" aria-current={activeView === "map" ? "page" : undefined}>
                <Icon name="map" size={14} />
                <span>{labels.viewMap}</span>
              </a>
            </nav>
          </div>
        </header>

        <div class="gallery-bar">
          <div class="gallery-bar__filters">
            {years.length ? (
              <>
                <button type="button" class="gallery-filter-btn" popovertarget="gallery-popover-year" data-filter-trigger="year" data-default-label={labels.year} aria-haspopup="dialog" aria-expanded="false">
                  <span class="gallery-filter-btn__label" data-filter-label="year">{labels.year}</span>
                </button>
                <div id="gallery-popover-year" class="gallery-filter-popover" popover="auto" role="dialog" aria-label={labels.year} data-filter-popover="year">
                  <div class="gallery-filter-popover__list">
                    {["all", ...years].map((year) => (
                      <button key={year} type="button" class="gallery-filter-option" data-gallery-year={year} aria-pressed={year === "all" ? "true" : "false"}>
                        <span>{year === "all" ? labels.all : year}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            {locationsList.length ? (
              <>
                <button type="button" class="gallery-filter-btn" popovertarget="gallery-popover-place" data-filter-trigger="places" data-default-label={labels.location} aria-haspopup="dialog" aria-expanded="false">
                  <span class="gallery-filter-btn__label" data-filter-label="places">{labels.location}</span>
                </button>
                <div id="gallery-popover-place" class="gallery-filter-popover" popover="auto" role="dialog" aria-label={labels.location} data-filter-popover="places">
                  <div class="gallery-filter-popover__list">
                    <button type="button" class="gallery-filter-option" data-gallery-place-filter="all" aria-pressed="true">
                      <span>{labels.all}</span>
                    </button>
                    {locationsList.map((place) => (
                      <button key={place.id} type="button" class="gallery-filter-option" data-gallery-place-filter={place.id} aria-pressed="false">
                        <span>{chinese ? place.title : place.titleEn}</span>
                        <span class="gallery-filter-option__count">{place.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            {topics.length ? (
              <>
                <button type="button" class="gallery-filter-btn" popovertarget="gallery-popover-topic" data-filter-trigger="topics" data-default-label={labels.album} aria-haspopup="dialog" aria-expanded="false">
                  <span class="gallery-filter-btn__label" data-filter-label="topics">{labels.album}</span>
                </button>
                <div id="gallery-popover-topic" class="gallery-filter-popover gallery-filter-popover--wide" popover="auto" role="dialog" aria-label={labels.album} data-filter-popover="topics">
                  <div class="gallery-filter-popover__search-wrap">
                    <input type="search" class="gallery-filter-popover__search" data-gallery-topic-search placeholder={labels.searchAlbums} aria-label={labels.searchAlbums} />
                  </div>
                  <div class="gallery-filter-popover__list">
                    <button type="button" class="gallery-filter-option" data-gallery-topic-filter="all" aria-pressed="true">
                      <span>{labels.all}</span>
                    </button>
                    {topics.map((item) => (
                      <button key={item.id} type="button" class="gallery-filter-option" data-gallery-topic-filter={item.id} aria-pressed="false">
                        <span>{chinese ? item.title : item.titleEn}</span>
                        <span class="gallery-filter-option__count">{item.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            <button type="button" class="gallery-filter-clear" data-gallery-clear hidden>
              {labels.clear}
            </button>
          </div>

          <div class="gallery-bar__meta">
            <span class="gallery-count" data-gallery-count data-total={totalCount} aria-live="polite">
              {totalCount}
            </span>
            {!isMap ? (
              <div class="gallery-density">
                <button type="button" class="gallery-density__btn" data-gallery-zoom-out aria-label={labels.zoomOut}>
                  <Icon name="minus" size={14} />
                </button>
                <button type="button" class="gallery-density__btn" data-gallery-zoom-in aria-label={labels.zoomIn}>
                  <Icon name="plus" size={14} />
                </button>
              </div>
            ) : null}
          </div>
        </div>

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
            <div class="gallery-topics" data-gallery-topics data-gallery-masonry>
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
                    class="gallery-topic"
                    data-gallery-topic={item.id}
                    data-filter-groups={JSON.stringify(filterGroups)}
                    data-years={item.years.join(",")}
                    data-ratio={cover.width / cover.height}
                    href={helper.localized_url_for(`/gallery/${isLocations ? "locations/" : ""}${item.id}/`)}
                    aria-label={chinese ? item.title : item.titleEn}
                  >
                    <div class="gallery-topic-image" style={placeholderStyle(cover)}>
                      <GalleryImage src={displayUrl(cover)} width={cover.width} height={cover.height} alt={chinese ? item.title : item.titleEn} first={index === 0} />
                    </div>
                    <div class="gallery-caption gallery-caption--album">
                      <span class="gallery-caption-title">{chinese ? item.title : item.titleEn}</span>
                      <span class="gallery-caption-count">{item.count}</span>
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
              <figure class="gallery-viewer-photo" data-viewer-photo>
                <figcaption class="gallery-caption gallery-viewer-caption">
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
                </figcaption>
              </figure>
            </div>
          </dialog>
        ) : null}
      </main>
    );
  }
};
