# Fullscreen previews

Home Qingdao, article Gallery references and Home Archives share one native `#fullscreen-preview` popover. Its lifecycle and focus handling live in `source/js/components/fullscreen-preview.js`; `source/css/fullscreen-preview.css` owns the fullscreen backdrop, centered deck, mobile snap scrolling and plain destination link.

Consumers call `getFullscreenPreview().open({ trigger, label, keyboard, kind, content, itemCount })`. `content` contains the consumer-owned deck and destination link; the component adds no panel or heading wrapper. Use `.fullscreen-preview__deck`, `.fullscreen-preview__item` and `.fullscreen-preview__more` for the shared layout. Set `itemCount` to the actual number of items so desktop sizing can fit the whole deck.

- `gallery-preview.js` renders up to three photographs from `data-gallery-preview`. Width and height metadata determine orientation; decoded image dimensions confirm it. Landscape frames use the classic 3:2 camera format, portrait frames use 2:3, and images are center-cropped with `object-fit: cover`. Tall frames shrink to fit the available height. Only the media frame has a light paper border, with a wider bottom margin; titles and dates remain on the overlay backdrop.
- `home.js` clones the server-rendered `home-archives-preview` template, retaining actual year/place counts and native destinations. Its two index groups have no additional background panel. Unsupported Popover API browsers follow the original trigger links.
- Both consumers keep modified clicks native. Blank overlay space or Escape closes the preview; Tab stays inside, focus returns to the trigger, and background inertness/scroll locking are released on close or navigation.

All text uses the existing type-scale classes and theme colors. Reduced motion disables transitions; reduced transparency, increased contrast and forced colors use a solid backdrop.
