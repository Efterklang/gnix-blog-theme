// 栏目菜单与命令面板共用图标映射，优先按栏目名，再用原始路径兜底。
// 新增图标时同步 source/js/command-palette.js 的 ICONS。
const LINK_ICONS = [
  [/home|首页/i, "house"],
  [/gallery|photo|图库|相册/i, "camera"],
  [/lives?|life|生活|动态|近况/i, "coffee"],
  [/labs?|实验/i, "flask-conical"],
  [/travellings|开往/i, "compass"],
  [/friend|link|友链/i, "link-2"],
  [/archive|归档/i, "archive"],
  [/tag|标签/i, "tags"],
  [/categor|分类/i, "folder"],
  [/about|关于/i, "user-round"],
  [/rss|atom|feed|订阅/i, "rss"],
  [/status|状态/i, "activity"],
  [/post|blog|article|文章|博客/i, "book-open"],
];

function getLinkIcon(name, target) {
  const match = LINK_ICONS.find(([pattern]) => pattern.test(name)) || LINK_ICONS.find(([pattern]) => pattern.test(target));
  if (match) return match[1];
  return /^\/?$/.test(target) ? "house" : "arrow-right";
}

module.exports = { getLinkIcon };
