// Home 与栏目批注共用手绘图形，避免相同图标在不同入口长得不一样。
const ICON_PATHS = {
  house: [
    "M3.4 10.3C6.2 8.1 9 5.6 12.1 3.5c3 2.4 5.9 4.7 8.5 7",
    "M5.2 9.2l.1 10.3c3.9.2 8.2-.1 13.5.1l-.1-10.2M9.4 19.5l.1-6.6 5.2.1-.1 6.6",
  ],
  coffee: [
    "M4.1 9.1l.2 6.9c.1 3 2.1 4.1 5.6 4.1s5.7-1.3 5.8-4.3l-.1-6.6c-4-.2-7.6-.1-11.5-.1Z",
    "M15.7 9.7c6.3-.9 6.1 6.4.1 5.8M6.9 3.3c-1.8 2.2 1.4 2.4.1 4M11.9 3.2c-1.7 2.1 1.3 2.6.1 4",
  ],
  "link-2": [
    "M9.4 8.2H6.6c-5.6-.1-5.8 7.7-.2 7.8l3-.1M14.6 8.1l2.9.1c5.7.2 5.5 7.9-.1 7.8h-2.8",
    "M8.1 12.2c2.7-.3 5.1.1 7.8-.2",
  ],
  compass: [
    "M12.2 3.5c5.4.1 8.5 3.6 8.3 8.7-.2 5.1-3.5 8.5-8.7 8.3-5.3-.2-8.5-3.5-8.3-8.7.1-5.2 3.6-8.5 8.7-8.3Z",
    "M15.8 8.1l-2.1 5.6-5.5 2.1 2-5.6 5.6-2.1Z",
  ],
  archive: [
    "M3.5 4.8l17 .1-.1 4.2-17-.1.1-4.2ZM5.2 9.1l.1 10.2 13.4.1.1-10.3M9.3 12.5l5.3.1",
  ],
  tags: [
    "M3.5 4.2l7.8.1 9.1 9.2-6.8 6.4-9.8-9.1-.3-6.6ZM7.2 7.4h.1",
  ],
  folder: [
    "M3.5 6.3l6.2.1 2 2 8.8.1-.2 10.5-16.7-.1-.1-12.6Z",
  ],
  "user-round": [
    "M12.1 3.7c2.8.1 4.2 1.9 4 4.4-.1 2.6-1.7 4.1-4.3 3.9-2.7-.1-4.2-1.7-4.1-4.3.1-2.7 1.8-4.1 4.4-4Z",
    "M4.7 20.2c.1-4.6 2.6-6.4 7.4-6.3 4.9.1 7.1 2.1 7.2 6.4",
  ],
  rss: [
    "M4.7 4.4c8.4.3 14.6 6.6 14.8 15M4.6 10.6c5.1.2 8.2 3.4 8.5 8.9M4.8 18.8h.1",
  ],
  activity: [
    "M2.7 12.4l4.1-.2 3-8.1 4.3 15.6 3.1-7.7 4.2.1",
  ],
  "arrow-right": ["M3.7 12.1c5.8-.3 10.6.2 16.4-.1M14.4 6.5l5.8 5.4-5.5 5.8"],
  "arrow-up-right": ["M6.3 17.8c4.1-3.9 7.5-7.8 11.4-11.5M7.8 6.1l10.1.2-.2 10.1"],
  camera: [
    "M3.6 9.3C3.5 7.9 4.5 7.2 6.1 7.2l1.8-.1c.7-1.6 1.4-2.2 2.8-2.2h2.8c1.3 0 2 .7 2.5 2.2l2 .1c1.6.1 2.4.9 2.3 2.4l-.1 7.4c0 1.5-.9 2.2-2.4 2.2l-11.8-.1c-1.6 0-2.4-.8-2.4-2.3Z",
    "M12.1 10.1c2-.1 3.2 1.3 3.1 3.2-.1 1.9-1.4 3-3.3 2.9-1.8-.1-3-1.4-2.9-3.3.1-1.7 1.4-2.7 3.1-2.8Z",
    "M17.4 10.1h.1",
  ],
  "book-open": [
    "M12 6.8C9.8 5.3 6.5 5.1 3.6 6.1l.1 11.6c2.9-1 6.1-.7 8.3.7 2.2-1.4 5.4-1.7 8.3-.7l.1-11.6c-2.8-1-6.2-.8-8.4.7Z",
    "M12 6.8v11.6",
    "M14.6 9.9c1.2-.2 2.3-.1 3.3.1M14.6 12.9c1.1-.1 2.2 0 3.1.2",
  ],
  "flask-conical": [
    "M9 3.6h6.1M10 3.7l.1 5.4-5.3 8.1c-.8 1.3-.2 2.3 1.3 2.3l11.8-.1c1.5 0 2-1.1 1.2-2.4l-5.2-7.8V3.7",
    "M7.3 13.5c1.8-.6 3.2.6 4.9.4 1.4-.1 2.4-.7 4.4-.2M10.2 16.8h.1M14.3 16.3h.1",
  ],
  mail: [
    "M3.5 6.7c0-.9.8-1.4 2-1.4l13.2.1c1.2 0 1.9.6 1.8 1.7l-.1 10.1c0 1-.8 1.6-2 1.6l-13-.1c-1.2 0-1.9-.7-1.9-1.8Z",
    "M4.2 6.5c3.2 2.7 5.9 5 7.9 6.2 2.1-1.4 4.8-3.7 7.8-6.3",
  ],
};

const ARROWS = {
  gallery: { viewBox: "0 0 42 36", shaft: "M26 33C17 28 11 20 13 6", tip: "M8.5 11.5L13 5.5L18 11" },
  wiki: { viewBox: "0 0 46 36", shaft: "M6 33C14 22 23 13 37 8", tip: "M30.5 6L37.5 7.8L33.5 13.8" },
  labs: { viewBox: "0 0 90 36", shaft: "M3 33C20 23 40 13 78 7", tip: "M71.5 4.5L78.5 7L74 13" },
  email: { viewBox: "0 0 54 24", shaft: "M3 14C16 7 32 19 47 11", tip: "M41.5 7.5L48 10.8L43.5 16.5" },
};

function SketchIcon({ name, class: className }) {
  const paths = ICON_PATHS[name] || ICON_PATHS["arrow-right"];
  return (
    <svg class={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      {paths.map((d) => <path d={d} />)}
    </svg>
  );
}

function SketchArrow({ variant = "email", class: className, shaftClass, tipClass }) {
  const { viewBox, shaft, tip } = ARROWS[variant] || ARROWS.email;
  return (
    <svg class={className} viewBox={viewBox} fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path class={shaftClass} pathLength="1" d={shaft} />
      <path class={tipClass} pathLength="1" d={tip} />
    </svg>
  );
}

module.exports = { SketchIcon, SketchArrow };
