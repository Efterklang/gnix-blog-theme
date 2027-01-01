const { Component } = require("inferno");
const { generateSrcset, withImageParams } = require("../../include/util/image");
const { thumbUrl } = require("../../include/util/gallery");

module.exports = class extends Component {
  render() {
    const { page, cover, helper, photo } = this.props;

    const metadata = photo || helper.image_metadata(cover);
    const canResize = helper.image_resize_supported(cover);
    const widths = metadata ? [...new Set([400, 600, 800, 1200, 1600, 2000, 2400].filter((width) => width < metadata.width).concat(Math.min(metadata.width, 2400)))] : [];
    const imageSrcset = photo ? widths.map((width) => thumbUrl(photo, width) + " " + width + "w").join(", ") : metadata && canResize ? generateSrcset(cover, Math.min(metadata.width, 2400), widths) : undefined;
    const placeholder = photo?.placeholder || metadata?.dataURL || (canResize ? withImageParams(cover, { w: 32, q: 30 }) : null);
    const cropScale = metadata?.width && metadata?.height ? Math.max(1, (metadata.width / metadata.height) / (16 / 9.5)).toFixed(3) : "1";
    const sizes = "(min-width: 768px) calc(min(45rem, calc(46svh * 16 / 9.5)) * " + cropScale + "), calc((100vw - 2.5rem) * " + cropScale + ")";

    return (
      <div class="cover-image">
        {placeholder && <img class="cover-lqip" src={placeholder} alt="" aria-hidden="true" decoding="async" />}
        <img
          class="cover-origin"
          src={photo ? thumbUrl(photo, 1200) : canResize ? withImageParams(cover, { w: 1200 }) : cover}
          alt={page.title || cover}
          srcset={imageSrcset}
          sizes={imageSrcset ? sizes : undefined}
          width={metadata?.width}
          height={metadata?.height}
          referrerpolicy="no-referrer"
          decoding="async"
          loading="eager"
          fetchpriority="high"
        />
      </div>
    );
  }
};
