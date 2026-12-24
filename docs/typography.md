# Typography

Typography uses a single 7-step utility scale modeled after Tailwind CSS. Set font sizes in markup by adding one of the `.text-*` classes defined in `source/css/default.css` rather than writing one-off `font-size` declarations in component stylesheets.

| Class | Token | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- | --- |
| `.text-xs` | `--text-xs` | `0.75rem` (12 px) | `1.4` | — | Captions, dates, counts, mono metadata, tags, section labels, footer |
| `.text-sm` | `--text-sm` | `0.8125rem` (13 px) | `1.45` | — | Compact UI controls, buttons, selects, segmented controls, breadcrumbs, TOC, command palette |
| `.text-base` | `--text-base` | `0.875rem` (14 px) | `1.6` | — | Body copy, article prose (`--article-font-size`), post lists, settings row labels, comments |
| `.text-lg` | `--text-lg` | `1rem` (16 px) | `1.4` | `-0.01em` | Dialog/popover/inspector titles, status values, preview headings, prose `h3` |
| `.text-xl` | `--text-xl` | `1.25rem` (20 px) | `1.3` | `-0.02em` | Overlay/card titles, archive preview title, prose `h2` |
| `.text-2xl` | `--text-2xl` | `1.5rem` (24 px) | `1.2` | `-0.025em` | Major section/overlay headings (topic picker, changelog month), long article titles, prose `h1` |
| `.text-3xl` | `--text-3xl` | `clamp(1.75rem, 1.45rem + 1.4vw, 2.5rem)` (28–40 px) | `1.1` | `-0.03em` | Unified page titles (`<h1>`) across Home, Archive, Gallery, Changelog, Preferences, Graph, and Article |

## Rules

- **Classes first:** Apply `.text-xs` through `.text-3xl` directly on JSX/HTML elements. Component CSS controls family, weight, color, and layout, not `font-size`.
- **Tokens for non-classable markup:** Markdown prose (`.content h1..h6`), Shadow DOM web components, SVG labels, and third-party widgets (Twikoo) consume the same `--text-*` CSS custom properties so every surface stays on the same scale.
- **No off-scale sizes:** Emphasis changes `font-weight` (`--font-weight-medium` or `--font-weight-semibold`), not size.
- **Mobile inputs:** Form inputs bump to `1rem` on coarse pointers / narrow viewports to prevent iOS Safari auto-zoom.
- **Numbers:** Changing or aligned figures use `font-variant-numeric: tabular-nums`.
