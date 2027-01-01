<script type="module" src="/js/components/tab.js"></script>

## Image Group

Use an `image-group` fence; no module is needed. `rows=2` sets two rows, and `mobile-rows` defaults to 1.

Focus the rail to scroll with Left/Right or Home/End. Click an image or press Enter to open it; in fullscreen, Left/Right switches images and Escape closes.

<x-tabs>

<x-tab title="Preview" active>

```image-group rows=1 label="Maple, egret and iris"
![Maple](https://memories.vluv.space/photos/青西郊野公园/maple.jpg?fmt=webp)
![Egret](https://memories.vluv.space/photos/青西郊野公园/egret.jpg?fmt=webp)
![Iris](https://memories.vluv.space/photos/成都植物园/鸢尾花.heic?fmt=webp)
```

</x-tab>

<x-tab title="Markdown">

````md
```image-group rows=1 label="Maple, egret and iris"
![Maple](https://memories.vluv.space/photos/青西郊野公园/maple.jpg?fmt=webp)
![Egret](https://memories.vluv.space/photos/青西郊野公园/egret.jpg?fmt=webp)
![Iris](https://memories.vluv.space/photos/成都植物园/鸢尾花.heic?fmt=webp)
```
````

</x-tab>

</x-tabs>

## Text Image Section

Load `/js/components/text-image-section.js`. Set `image`, `alt`, and `width` on `<text-image-section>`; add `left` to place the image on the left.

<script type="module" src="/js/components/text-image-section.js"></script>
<text-image-section image="https://memories.vluv.space/photos/成都植物园/鸢尾花.heic?fmt=webp" alt="Iris" width="200px">

An iris at Chengdu Botanical Garden.

</text-image-section>

## Accordion

Load `/css/optional/accordion.css`. Put `<details class="accordion-item" name="group">` inside `<div class="accordion">`; matching names keep one item open.

<link rel="stylesheet" href="/css/optional/accordion.css">

<div class="accordion">
<details class="accordion-item" name="accordion-labs-components">
  <summary>Headings</summary>

Use `##` for a section heading.

</details>
<details class="accordion-item" name="accordion-labs-components">
  <summary>Inline Code</summary>

Wrap inline code in backticks: `console.log("Hello")`.

</details>
</div>

## File Tree

Load `/js/components/tree.js`. Inside `<x-tree root="gnix">`, use a Markdown list with two spaces per level; end empty folder names with `/`.

<script type="module" src="/js/components/tree.js"></script>
<x-tree root="gnix">

- source/
  - js/
    - components/
      - tree.js
  - css/
    - optional/
      - accordion.css
  - images/

</x-tree>

## Side Note

Load `/js/components/sidenote.js` and place `<side-note>` after the paragraph it annotates.

<script type="module" src="/js/components/sidenote.js"></script>

The iris was photographed at Chengdu Botanical Garden.

<side-note>The gallery also includes maple and egret photos from Qingxi Country Park.</side-note>

## Chat

Load `/js/components/chat.js`. Put `<chat-message name="…">` inside `<x-chat>`; add `is-me` for your own messages. `avatar` and `timestamp` are optional.

<script type="module" src="/js/components/chat.js"></script>
<x-chat>
  <chat-message name="Reader" timestamp="10:30">
    Is the draft ready?
  </chat-message>
  <chat-message name="Author" timestamp="10:32" is-me>
    Yes, the images are in place.
  </chat-message>
</x-chat>
