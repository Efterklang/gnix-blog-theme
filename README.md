## Installation

```shell
bun add hexo-theme-gnix
hexo config theme gnix
```

## Features

### Multiple-Theme Support

Support multiple light and dark themes:

- **System Theme**: Follow system theme automatically, use `Mono Light` for light mode and `Mono Dark` for dark mode by default
- **Light Themes**: `Nord Light`, `Catppuccin Latte`, `Song Porcelain`, `Mono Light`
- **Dark Themes**: `Catppuccin Mocha`, `Nord Night`, `Rosé Pine`, `Tokyo Night`, `Mono Dark`

`Mono Dark` uses a pure black background with white text; `Mono Light` uses a pure white background with black text. Each has a matching Shiki palette. Shiki's built-in `nord` theme is dark-only, so `Nord Night` uses `nord` and `Nord Light` uses `github-light` for code highlighting.

<table border="1">
  <tr>
    <td><img width="3074" height="2060" alt="image" src="https://github.com/user-attachments/assets/80f772e7-2d91-4bd2-bfbe-bf73753721dc" /></td>
    <td><img width="3074" height="2060" alt="image" src="https://github.com/user-attachments/assets/0ae6a569-5e88-41a2-92f3-e08b9d3e5531" /></td>
    <td><img width="1758" height="2060" alt="image" src="https://github.com/user-attachments/assets/673a89fa-0ab0-43bb-a9e8-8dfd8eebaa90" /></td>
  </tr>
</table>

## Components

### Annotation popovers

Revisits, footnotes and wiki-link previews share the paper-card UI in
`source/js/components/annotation-popover.js` and `source/css/annotation-popover.css`.
The shared component owns card structure, anchored positioning, card decks,
sheet headers and scroll locking; each feature keeps its own triggers and content.

```js
import { createAnnotationPopover, positionAnnotationPopover } from "./components/annotation-popover.js";

const preview = createAnnotationPopover({ variant: "preview", onClose: closePreview });
preview.title.textContent = title;
preview.title.hidden = false;
preview.body.textContent = excerpt;
document.body.append(preview.element);
preview.element.showPopover();
positionAnnotationPopover(preview.element, link, { preferredPlacement: "top" });
```

`prepareAnnotationPopover(element, { sheetTitle, closeLabel, onClose })` reuses
server-rendered cards or wraps a footnote's existing nodes without cloning its
links. The `note` variant retains the full, scrollable body; `preview` limits the
title to two lines and the body to three. Set `data-sheet="true"` for the shared
bottom sheet and pair `setAnnotationSheetLock(element, true)` on open with
`setAnnotationSheetLock(element, false)` on every close path. Article assets load
and preload the component automatically.

### Image groups

Use an `image-group` fence for a horizontal photo sheet. `rows` fixes the
number of rows, while each row packs photographs by their natural widths.
Rows scroll together horizontally without aligning columns or adding gaps
to compensate for narrower images.
Images and captions render at build time, including responsive sources and
placeholders, so the sheet also works without JavaScript.

````markdown
```image-group rows=2 mobile-rows=1 gap=0.75rem label="旅行照片"
![山间步道](https://example.com/trail.jpg)
![湖边](https://example.com/lake.jpg)
![远山](https://example.com/mountains.jpg)
![树林](https://example.com/forest.jpg)
![日落](https://example.com/sunset.jpg)
![夜色](https://example.com/night.jpg)
```
````

| Option | Behavior |
| --- | --- |
| `rows` | Visible rows; defaults to 1. Each row packs images left to right; rows follow source order and share one scroller. Rows take precedence over columns. |
| `mobile-rows` | Rows when the group is 480px wide or narrower; defaults to 1. |
| `columns` (or `cols`) | Opt into a fixed-column grid when `rows` is omitted. |
| `mobile-columns` | Narrow-screen columns for an explicit grid; defaults to 1. |
| `height` | Image height on wide screens, e.g. `240px`; otherwise it adapts to the row count. Narrow screens use a bounded height. |
| `gap` | Space between images, e.g. `12px` or `0.75rem`. |
| `label` | Accessible name; quote labels containing spaces. |

Only Markdown images, blank lines, and image reference definitions are accepted
inside the fence. Counts must be integers from 1 to 100; fewer images use fewer
rows to avoid empty space. Invalid content or options produce a build error
with the source path. Images retain their full composition and transparent
empty space. No custom HTML or explicit script tag is needed in articles.

Captions appear inside the photograph near its bottom on hover or keyboard
focus, over a gradient, matching the original Image Group treatment. Escape
dismisses a caption. Touch readers can tap an image and read its caption in
the fullscreen preview. Left/Right and Home/End scroll a focused sheet; arrow
keys and touch swipes navigate the preview. Escape closes the preview and
restores focus. Image groups have no footer, navigation controls or autoplay.

### Mermaid diagrams

Mermaid fences render at build time as inline SVG with
[Pele](https://pele.run/), requiring Node.js 22 or later. Diagrams inherit the
site's colors and fonts. The browser only handles pan, zoom, source copying and
fullscreen previews; no diagram-rendering runtime is loaded.

The fullscreen button opens a native dialog with the same controls. Escape or
the close button returns to the page and restores its previous view. Inside the
preview, arrow keys pan, `+` / `-` zoom and `0` resets the view.

`markdown_exit.mermaid_options.render` passes options through to Pele. Defaults
use theme fonts and responsive SVGs. Rendering failures stop generation with
the diagram type and source path; there is no browser-side Mermaid fallback.

### Responsive images and metadata cache

Bitiful Markdown images and article covers share a metadata cache at
`thumbcache.json` in the Hexo project root. Caching is enabled by default and
reuses the existing file. Identical in-flight requests are combined, and at most
four images request metadata concurrently. The cache is saved after generation
and on Hexo exit.

Metadata failures only produce warnings and do not stop the build. If dimensions
are unavailable, the image uses standard markup and its original URL. If only
ThumbHash generation fails, responsive sizing remains available without a
placeholder.

Optional overrides belong in the site's `_config.yml`:

```yaml
markdown_exit:
  image_options:
    cache_path: thumbcache.json # Relative to the Hexo project root; false disables disk caching.
    concurrency: 4
    request_timeout: 10000 # Per metadata request, in milliseconds.
```

Lazy Markdown images use `sizes="auto, …"` with explicit dimensions and an
aspect-ratio wrapper. Supporting browsers select candidates from the actual
layout, including reading-width preferences; older browsers use a responsive
fallback based on the default article column. An explicit `progressive.sizes`
option still overrides this default. Covers use their real dimensions, a
layout-specific `sizes` value and a cached ThumbHash or 32px placeholder.
Other image hosts keep their original URLs without Bitiful resize parameters.

Existing rendered Markdown in Hexo's database must be regenerated for the new
image markup to appear; the metadata cache can be retained across that rebuild.

### Table, Math, Quote, Callout & Tabs, Highlight

<table>
  <tr>
    <td><img width="1806" height="378" alt="image" src="https://github.com/user-attachments/assets/63712c7c-4c4c-4a9e-89cb-1b558769e438" /></td>
    <td><img width="1754" height="394" alt="image" src="https://github.com/user-attachments/assets/4055601f-da4f-4643-8eaf-7965afe3836f" /></td>
  </tr>
  <tr>
    <td><img width="1314" height="508" alt="image" src="https://github.com/user-attachments/assets/26c31f7d-55dd-4e3f-994f-99492bb801f0" /></td>
    <td><img width="1798" height="372" alt="image" src="https://github.com/user-attachments/assets/13251a06-444b-4aaf-aed4-c9f436f10393" /></td>
  </tr>
</table>

---

<table>
  <tr>
    <td><img width="1750" height="330" alt="image" src="https://github.com/user-attachments/assets/976531e7-6988-476f-a24b-d3aa40b53cab" /></td>
    <td><img width="976" height="330" alt="image" src="https://github.com/user-attachments/assets/8ee76260-8054-41a2-8d89-2b982d4ef2bc" /></td>
  </tr>
</table>

## Links

- Change log: http://vluv.space/change
- Labs: https://vluv.space/labs/
- Markdown: https://vluv.space/labs/markdown/
- Shiki: https://vluv.space/labs/shiki/
- pele/mermaid: https://vluv.space/labs/mermaid/
- Components: https://vluv.space/labs/components/
- Flavoured Markdown & HTML Elements: https://vluv.space/labs/elements/
- RaTeX: https://vluv.space/labs/math/


## Credit

- [ppoffice/hexo-theme-icarus: A simple, delicate, and modern theme for the static site generator Hexo.](https://github.com/ppoffice/hexo-theme-icarus)
- [D0n9X1n/hexo-blog-encrypt: Yet, just another hexo plugin for security.](https://github.com/D0n9X1n/hexo-blog-encrypt)
- [hexojs/hexo-generator-feed: Feed generator for Hexo.](https://github.com/hexojs/hexo-generator-feed)
- [hexojs/hexo-generator-sitemap: Sitemap generator for Hexo.](https://github.com/hexojs/hexo-generator-sitemap)
- [hexojs/hexo-generator-tag: Tag generator for Hexo.](https://github.com/hexojs/hexo-generator-tag)
- [hexojs/hexo-generator-archive: Archive generator for Hexo.](https://github.com/hexojs/hexo-generator-archive)
- [ebullient/markdown-it-obsidian-callouts: markdown-it plugin for GitHub and Obsidian callouts.](https://github.com/ebullient/markdown-it-obsidian-callouts?tab=Apache-2.0-1-ov-file)
