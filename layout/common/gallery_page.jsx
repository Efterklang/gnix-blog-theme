const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");
const { displayUrl, placeId } = require("../../include/util/gallery");

const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
function placeholderStyle(photo) {
  return photo.placeholder ? `background-image:url('${photo.placeholder}');background-size:cover;background-position:center;background-repeat:no-repeat` : undefined;
}
function GalleryImage({ src, width, height, alt, first }) {
  return <>
    <img class="gallery-lazy" src={EMPTY_IMAGE} data-gallery-src={src} width={width} height={height} alt={alt} loading="lazy" decoding="async" fetchpriority={first ? "high" : "auto"} style={`aspect-ratio:${width}/${height}`} />
    <noscript><img src={src} width={width} height={height} alt={alt} loading={first ? "eager" : "lazy"} decoding="async" style={`aspect-ratio:${width}/${height}`} /></noscript>
  </>;
}

module.exports = class extends Component {
  render() {
    const { page, helper } = this.props;
    const photos = page.photos || [];
    const topic = page.topic || page.location;
    const locations = page.galleryMode === "locations";
    const overview = page.galleryMode === "topics" || locations;
    const cards = locations ? page.locations : page.topics;
    const chinese = String(helper.language_locale(page)).startsWith("zh");
    const labels = chinese
      ? { all: "全部", filter: "拍摄年份", photos: "照片数量", topics: "主题数量", view: "查看照片", previous: "上一张", next: "下一张", close: "关闭", original: "原图 ↗", map: "地图 ↗", story: "阅读博文 ↗", allPhotos: "全部照片 ↗", empty: "没有符合条件的照片" }
      : { all: "All", filter: "Year taken", photos: "Photograph count", topics: "Topic count", view: "View photograph", previous: "Previous photograph", next: "Next photograph", close: "Close", original: "Original ↗", map: "Map ↗", story: "Read story ↗", allPhotos: "All photographs ↗", empty: "No matching photographs" };
    const title = topic ? (chinese ? topic.title : topic.titleEn) : "Gallery";
    const photoMap = new Map(photos.map((photo) => [photo.id, photo]));

    return (
      <main class={`gallery-page${topic ? " gallery-page--topic" : ""}`} data-gallery data-gallery-mode={overview ? page.galleryMode : "photos"} data-gallery-topic={page.topic?.id} data-gallery-place={page.location?.id}>
        <noscript><style>{".gallery-page img.gallery-lazy{display:none}"}</style></noscript>
        <header class="gallery-header">
          <h1 class="gallery-title">{title}</h1>
          {page.relatedPost ? <a class="gallery-story-link" href={helper.url_for(page.relatedPost.path)} title={page.relatedPost.title}>{labels.story}</a> : null}
        </header>

        {overview ? (
          <div class="gallery-topics" data-gallery-topics>
            {cards.map((item, index) => {
              const cover = photoMap.get(item.coverIds[0]);
              const groupPhotos = photos.filter((photo) => locations ? placeId(photo) === item.id : photo.topic.id === item.id);
              const filterGroups = [...new Map(groupPhotos.map((photo) => {
                const group = [photo.date.slice(0, 4), photo.topic.id, placeId(photo)];
                return [JSON.stringify(group), group];
              })).values()];
              return (
                <a key={item.id} class="gallery-topic" data-gallery-topic={item.id} data-filter-groups={JSON.stringify(filterGroups)} data-years={item.years.join(",")} data-ratio={cover.width / cover.height} href={helper.localized_url_for(`/gallery/${locations ? "locations/" : ""}${item.id}/`)} aria-label={chinese ? item.title : item.titleEn}>
                  <div class="gallery-topic-image" style={placeholderStyle(cover)}><GalleryImage src={displayUrl(cover)} width={cover.width} height={cover.height} alt={chinese ? item.title : item.titleEn} first={index === 0} /></div>
                  <div class="gallery-caption"><span class="gallery-caption-title">{chinese ? item.title : item.titleEn}</span></div>
                </a>
              );
            })}
          </div>
        ) : (
          <div class="gallery-grid" data-gallery-grid>
            {photos.map((photo, index) => (
              <figure key={photo.id} class="gallery-photo" data-gallery-photo data-year={photo.date.slice(0, 4)} data-topic={photo.topic.id} data-place={placeId(photo)} data-ratio={photo.width / photo.height} data-title={photo.title} data-location={photo.gps?.city ? `${chinese ? photo.gps.city : photo.gps.cityEn} · ${chinese ? photo.topic.title : photo.topic.titleEn}` : photo.location} data-date={photo.date} data-dimensions={`${photo.width} × ${photo.height}`} data-latitude={photo.gps?.latitude} data-longitude={photo.gps?.longitude}>
                <a class="gallery-image-link" href={displayUrl(photo)} aria-label={`${labels.view} · ${photo.title}`} aria-haspopup="dialog" data-original={displayUrl(photo)} style={placeholderStyle(photo)}>
                  <GalleryImage src={displayUrl(photo)} width={photo.width} height={photo.height} alt={photo.title} first={index === 0} />
                </a>
                <figcaption class="gallery-caption"><span class="gallery-caption-title">{photo.title}</span></figcaption>
              </figure>
            ))}
          </div>
        )}
        <p class="gallery-empty" data-gallery-empty hidden>{labels.empty}</p>
        {!overview ? (
          <dialog class="gallery-viewer" data-gallery-viewer aria-labelledby="gallery-viewer-title">
            <div class="gallery-viewer-toolbar">
              <span class="gallery-viewer-counter" data-viewer-counter aria-live="polite"></span>
              <div class="gallery-viewer-controls">
                <button type="button" data-viewer-previous aria-label={labels.previous}><Icon name="arrow-left" /></button>
                <button type="button" data-viewer-next aria-label={labels.next}><Icon name="arrow-right" /></button>
                <button type="button" data-viewer-close aria-label={labels.close} autofocus><Icon name="x" /></button>
              </div>
            </div>
            <div class="gallery-viewer-stage" data-viewer-stage>
              <figure class="gallery-viewer-photo" data-viewer-photo>
                <figcaption class="gallery-caption gallery-viewer-caption">
                  <div class="gallery-viewer-identity"><h2 id="gallery-viewer-title" data-viewer-title></h2></div>
                  <div class="gallery-viewer-facts"><a data-viewer-map target="_blank" rel="noopener noreferrer" hidden>{labels.map}</a><a data-viewer-original target="_blank" rel="noopener noreferrer">{labels.original}</a></div>
                </figcaption>
              </figure>
            </div>
          </dialog>
        ) : null}
      </main>
    );
  }
};
