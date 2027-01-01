# Typography

Typography uses a single 7-step utility scale modeled after Tailwind CSS. Set font sizes in markup by adding one of the `.text-*` classes defined in `source/css/default.css` rather than writing one-off `font-size` declarations in component stylesheets.

| Class | Token | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- | --- |
| `.text-xs` | `--text-xs` | `0.75rem` (12 px) | `1.4` | — | Captions, dates, counts, mono metadata, tags, section labels, footer, inline prose code |
| `.text-sm` | `--text-sm` | `0.8125rem` (13 px) | `1.45` | — | Compact UI controls, buttons, selects, segmented controls, breadcrumbs, TOC, command palette |
| `.text-base` | `--text-base` | `0.875rem` (14 px) | `1.6` | — | Article prose and lead, Home biography, post lists, settings row labels, comments, annotation text, code blocks, prose `h4`–`h6` |
| `.text-lg` | `--text-lg` | `1rem` (16 px) | `1.4` | `-0.01em` | Dialog/popover/inspector titles, handwritten annotation quote, status values, preview headings, prose `h3` |
| `.text-xl` | `--text-xl` | `1.25rem` (20 px) | `1.3` | `-0.02em` | Overlay/card titles, archive preview title, changelog date groups, prose `h2` |
| `.text-2xl` | `--text-2xl` | `1.5rem` (24 px) | `1.2` | `-0.025em` | Major section/overlay headings (topic picker), long article titles, prose `h1` |
| `.text-3xl` | `--text-3xl` | `clamp(1.75rem, 1.5rem + 0.8vw, 2rem)` (28–32 px) | `1.1` | `-0.03em` | Unified page titles (`<h1>`) across Home, Archive, Gallery, Changelog, Preferences, Graph, and Article |

## Rules

- **Classes first:** Apply `.text-xs` through `.text-3xl` directly on JSX/HTML elements. Component CSS controls family, weight, color, and layout, not `font-size`.
- **Tokens for non-classable markup:** Markdown prose (`.content h1..h6`), Shadow DOM web components, SVG labels, and third-party widgets (Twikoo) consume the same `--text-*` CSS custom properties so every surface stays on the same scale.
- **No off-scale sizes:** Emphasis changes `font-weight` (`--font-weight-medium` or `--font-weight-semibold`), not size.
- **Mobile inputs:** Form inputs bump to `1rem` on coarse pointers / narrow viewports to prevent iOS Safari auto-zoom.
- **Numbers:** Changing or aligned figures use `font-variant-numeric: tabular-nums`.

## Reading rhythm

- **Preserve the site's density:** Article prose, the author's lead and Home biography use the existing 14 px step. Reading text gets its own leading and spacing rather than a blanket size increase. Quotes inherit the surrounding size; table headers and citations use 12 px / 13 px tokens.
- **One width preference system:** The reading column uses `--article-max-width` and the existing five `data-article-width` choices: `42em`, `46em`, `50em`, `56em`, `64em`. No language-specific `ic` / `ch` cap or additional prose measure overrides the chosen container.
- **Spacing establishes hierarchy:** Chinese prose uses `1.75` leading (24.5 px), English `1.65` (23.1 px), with `1em` paragraph gaps (14 px). Major headings use 40 px above / 12 px below (32 px above on phones); `h3` uses 24 px / 8 px, and `h4`–`h6` use 18 px / 6 px. An immediately following child heading uses only a 6 px gap, so `h2` + `h3` reads as one heading group instead of two section openings.
- **Keep the outline intact:** `h1` / `h2` use weight 600; lower levels use weight 500. Consecutive parent/child headings are valid and stay in the author's source and TOC. Do not merge them automatically or replace them with decorative labels.
- **Reading ink is not metadata ink:** `--prose-text-color` blends the theme's existing primary and secondary text colors. Prose, quotes, leads and annotation text use it; dates and captions retain the secondary color. No theme hues change.
- **Mixed-script spacing is progressive:** `text-autospace: normal` adds Chinese/Latin and Chinese/number spacing without rewriting the author's text. Code, keyboard shortcuts and sample output opt out. Chinese headings use normal tracking and prose uses strict punctuation breaking.
- **Wrap for the role:** Headings balance; paragraphs, list items, leads and annotation paragraphs use `pretty` to reduce lonely endings. Prose remains start-aligned, never forced to justify. Inline prose code uses the 12 px step; code blocks preserve whitespace at 14 px, and code in headings inherits the heading size. Code-path captions shorten the directory first and keep the filename visible; the full path remains in the text and native tooltip.
- **Default family roles:** The sans stack names local CJK fallbacks explicitly; the serif stack uses Gentium with local CJK fallbacks. Handwritten text uses Caveat WOFF2 subsets and LXGW WenKai's unicode-range subsets before local cursive fallbacks. Language controls use `system-ui` independently of custom reading fonts. Custom font imports and presets continue to work unchanged; emphasis may synthesize italic when the chosen family has no italic face.

## Changelog stream

- **One reading edge:** The 64 rem listing is independent of the article-width preference. Title/count form the first header row, search/filter the second. Complete date headings and their update lists follow one continuous vertical flow on every screen size.
- **Dates are the record unit:** Each date heading includes month, day and year. Ranges keep a separate valid `<time>` for each endpoint. Months remain grouping and fragment targets for search/navigation, but do not add another visible heading or sidebar. Classification stays in Filter, not in an extra column or trailing label.
- **Roles:** Page title 28–32 px / 600; date headings 20 px / 500; copy 14 px / 400; result count 13 px / 400. Real entries use native list markers. Numeric dates use tabular figures; Chinese/English reading leading stays 1.75/1.65.
- **Group rhythm:** Entry gaps are 8 px; date groups are separated by 32 px and a quiet rule, with 20 px inset after the rule. The first visible group has no extra rule or inset below the search row. Paragraphs inside an entry remain 6 px apart. No panels, decorative numbering or invented release headings are added.
- **Keep navigation functional:** Existing month/day/update fragments survive. Month navigation focuses its first visible date heading, including when filtering hides the month's original first day. The filter menu adapts from three to two to one column relative to available width and text size.

Reference: [Typography — cuvii.dev](https://cuvii.dev/skills/typography/). Apply its hierarchy and spacing principles within the site's existing density and reading preferences, not as fixed dimensions to copy.
