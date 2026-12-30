const CHANGELOG_DATA = [
  {
    year: 2026,
    items: [
      {
        date: "12.31",
        cn: ["将预览迁入独立 Labs，补齐导航与首页入口"],
        en: ["Move previews into Labs and add navbar and Home links"],
        category: "feature",
      },
      {
        date: "12.31",
        cn: ["Labs 新增 Shiki 与 pele/mermaid 预览"],
        en: ["Add Shiki and pele/mermaid previews to Labs"],
        category: "feature",
      },
      {
        date: "12.31",
        cn: ["扩展 Shiki 高亮标记、行号与代码工具"],
        en: ["Extend Shiki annotations, line numbers and code tools"],
        category: "feature",
      },
      {
        date: "12.31",
        cn: ["修正任务列表复选框、对齐与嵌套缩进"],
        en: ["Fix task list checkbox sizing, alignment and indentation"],
        category: "fix",
      },
      {
        date: "12.31",
        cn: ["精简 Shiki 折叠区域，显示真实行数"],
        en: ["Simplify Shiki fold regions and show line counts"],
        category: "uiux",
      },
      {
        date: "12.31",
        cn: ["修正 RaTeX 行内与块级公式字号"],
        en: ["Fix inline and display RaTeX font sizing"],
        category: "fix",
      },
      {
        date: "12.31",
        cn: ["归档新增年份浮层与跟手切换预览"],
        en: ["Add archive year selection and gesture-driven previews"],
        category: "uiux",
      },
      {
        date: "12.31",
        cn: ["缩小桌面菜单字号"],
        en: ["Reduce desktop menu font size"],
        category: "uiux",
      },
      {
        date: "12.31",
        cn: ["更新主题与构建依赖，修复 Atom 文本输出"],
        en: ["Update dependencies and fix Atom text output"],
        category: "fix",
      },
      {
        date: "12.31",
        cn: ["修复构建过滤器的数据访问与加密文章相册预览"],
        en: ["Fix filter data access and album previews in encrypted posts"],
        category: "fix",
      },
      {
        date: "12.31",
        cn: ["统一脚注、重访批注与双链预览浮层"],
        en: ["Unify footnote, revisit and wiki-link popovers"],
        category: "refactor",
      },
      {
        date: "12.31",
        cn: ["更新青西郊野公园游记并补齐英文版"],
        en: ["Update the Qingxi Country Park post and add its English version"],
        category: "other",
      },
      {
        date: "12.31",
        cn: ["整理构建命令与相册维护文档"],
        en: ["Simplify build commands and gallery maintenance docs"],
        category: "other",
      },
      {
        date: "12.30",
        cn: ["优化 Gallery 动效与图片解码，补齐原图加载重试"],
        en: ["Streamline gallery motion and decoding; retry failed originals"],
        category: "Perf",
      },
      {
        date: "12.30",
        cn: ["修正图片组竖图圆角"],
        en: ["Fix rounded corners on portrait photos in image groups"],
        category: "fix",
      },
      {
        date: "12.29",
        cn: ["新增文章相册悬浮预览"],
        en: ["Add album hover previews to articles"],
        category: "feature",
      },
      {
        date: "12.29",
        cn: ["新增青西郊野公园游记"],
        en: ["Add the Qingxi Country Park photo walk"],
        category: "other",
      },
      {
        date: "12.29",
        cn: ["修正《从鱼到人》的发布日期"],
        en: ["Correct the publication date of From Fish to Human"],
        category: "fix",
      },
      {
        date: "12.27",
        cn: ["Gallery 新增青西郊野公园相册与城市映射"],
        en: ["Add the Qingxi Country Park album and city mapping"],
        category: "feature",
      },
      {
        date: "12.27",
        cn: ["优化重访批注与文章排版，搜索改用全文索引"],
        en: ["Refine revisit cards and article typography; index full post text"],
        category: "feature",
      },
      {
        date: "12.27",
        cn: ["修复开发服务的主题模块热更新"],
        en: ["Fix theme module hot reloads in the development server"],
        category: "fix",
      },
      {
        date: "12.25",
        cn: ["统一七级字号，优化归档、偏好设置与菜单"],
        en: ["Unify the type scale and refine archive, preferences and menus"],
        category: "uiux",
      },
      {
        date: "12.25",
        cn: ["补充重访批注与 CDN 刷新说明"],
        en: ["Add revisit notes and document CDN refreshes"],
        category: "other",
      },
      {
        date: "12.24",
        cn: ["缓存 Markdown、构建资源与静态组件，跳过未变化的文件复制"],
        en: ["Cache Markdown, build assets and static UI; skip unchanged copies"],
        category: "Perf",
      },
      {
        date: "12.24",
        cn: ["修复桌面页面标题区域宽度塌陷"],
        en: ["Fix collapsed desktop page headings"],
        category: "fix",
      },
      {
        date: "12.24",
        cn: ["精简 Gallery 查看器，消除首次展开卡顿"],
        en: ["Simplify the gallery viewer and remove first-open stutter"],
        category: "Perf",
      },
      {
        date: "12.23",
        cn: ["优化 Gallery 触屏手势、弹簧动效与渲染性能"],
        en: ["Refine gallery touch gestures, spring motion and rendering"],
        category: "Perf",
      },
      {
        date: "12.23",
        cn: ["修复开发服务的重复重建与请求处理"],
        en: ["Fix development rebuild loops and request handling"],
        category: "fix",
      },
      {
        date: "12.22",
        cn: ["以独立构建器替换 Hexo，移除主题 Hexo 依赖"],
        en: ["Replace Hexo with a standalone builder and remove Hexo dependencies"],
        category: "refactor",
      },
      {
        date: "12.22",
        cn: ["新增 Markdown 重访批注与点击浮层"],
        en: ["Add Markdown revisit notes with click popovers"],
        category: "feature",
      },
      {
        date: "12.22",
        cn: ["Gallery 新增南京与上海动物园照片及同步命令"],
        en: ["Add Nanjing and Shanghai Zoo photos and gallery sync commands"],
        category: "feature",
      },
      {
        date: "12.22",
        cn: ["Gallery 信息面板支持滑动开合与照片抬升"],
        en: ["Add swipe gestures and photo lift to gallery details"],
        category: "feature",
      },
      {
        date: "12.22",
        cn: ["统一 Gallery 悬浮说明、EXIF 排版与缩放提示"],
        en: ["Unify gallery captions, EXIF typography and zoom feedback"],
        category: "uiux",
      },
      {
        date: "12.22",
        cn: ["补充性能优化与相册同步文档"],
        en: ["Document performance optimization and gallery syncing"],
        category: "other",
      },
      {
        date: "12.20",
        cn: ["优化归档预览封面比例、背景延展与刊头"],
        en: ["Refine archive preview covers, ambient bleed and headers"],
        category: "uiux",
      },
      {
        date: "12.18",
        cn: ["Gallery 补齐 EXIF 与色调数据，新增地图聚合预览"],
        en: ["Backfill EXIF and tone data; add map cluster previews"],
        category: "feature",
      },
      {
        date: "12.18",
        cn: ["重做 Gallery 全屏查看器与相册封面"],
        en: ["Redesign the fullscreen gallery viewer and album covers"],
        category: "uiux",
      },
      {
        date: "12.18",
        cn: ["优化归档预览排版、悬停反馈与封面加载"],
        en: ["Refine archive preview typography, hover feedback and cover loading"],
        category: "uiux",
      },
      {
        date: "12.17",
        cn: ["Gallery 新增排序、日期提示、照片信息与直方图"],
        en: ["Add gallery sorting, date hints, photo details and histograms"],
        category: "feature",
      },
      {
        date: "12.16",
        cn: ["改进 Gallery 展开动效，精简 Cookie 与秘密归档入口"],
        en: ["Refine gallery transitions, cookie notices and secret archive access"],
        category: "uiux",
      },
      {
        date: "12.15",
        cn: ["优化 Gallery 筛选与视图切换，修复目录和浮层闪烁"],
        en: ["Refine gallery filters and views; fix TOC and popover flashes"],
        category: "uiux",
      },
      {
        date: "12.14",
        cn: ["优化 Gallery 相册、查看器与触屏操作"],
        en: ["Refine gallery albums, viewer and touch controls"],
        category: "uiux",
      },
      {
        date: "12.14",
        cn: ["优化归档主题筛选、文章预览与首屏排版"],
        en: ["Refine archive filters, previews and article opening layout"],
        category: "uiux",
      },
      {
        date: "11.19",
        title: { cn: "图片组按自然宽度排列", en: "Image groups follow each photograph’s proportions" },
        cn: ["图片组默认按 rows 固定行数，每行按图片自然宽度紧密排列并一起横向滚动，行之间不对齐列；手机端默认一行，显式 columns 可选固定列网格；文章配置改用行数。恢复图片内部底部的悬停说明与渐变遮罩，键盘聚焦也可显示，手机端在放大预览中阅读说明。"],
        en: ["Image groups use independent rows packed by natural image widths, scrolling together without aligned columns, with one row on narrow screens; explicit columns opts into a grid. Article options now use rows. Restore captions over a gradient inside the photograph's bottom on hover or keyboard focus, with captions available in the fullscreen preview on touch devices."],
        category: "uiux",
      },
      {
        date: "11.18",
        title: { cn: "从 Markdown 到全屏预览，统一的图片组", en: "One image group, from Markdown to fullscreen" },
        cn: [
          "新增 image-group Markdown 围栏，支持 columns、rows、mobile-columns、height、gap 和 label；网格按正文实际宽度调整，构建时输出图片与说明，关闭 JavaScript 仍可浏览。",
          "图片展示统一为 image-group，移除重复的 image-carousel 组件与图片组 footer；保留网格和原生横向滚动，复用原图的响应式来源与占位图。原生 dialog 放大预览支持触摸切图、键盘导航与焦点恢复，打开时锁定背景滚动，遵循减少动态效果的偏好。",
        ],
        en: [
          "Add image-group Markdown fences with columns, rows, mobile-columns, height, gap and label. The grid follows the article's actual width and renders images and captions at build time, including without JavaScript.",
          "Unify photo galleries under image-group, remove the duplicate image-carousel component and group footer, and retain grids and native horizontal scrolling with responsive image sources and placeholders. A native dialog preview supports touch swipes, keyboard navigation, focus restoration and reduced motion, with background scrolling locked.",
        ],
        category: "uiux",
      },
      {
        date: "11.14",
        title: { cn: "更清晰的排版，更完整的阅读体验", en: "Clearer typography and a calmer reading experience" },
        cn: [
          "参考 Palermo 定义完整的 Title、Body 与 Paragraph 文字角色，统一字号、行高和字重；长文保留独立的 16px 阅读字号和 1.7 行高。文章宽度改为五档点选，设置页随所选栏宽调整，移除间距偏好设置。",
          "归档检视面板的标签改为无下划线的链接，跳转到对应语言的标签页；顶栏使用 120px 的背景渐变遮罩。",
          "顶栏语境使用辅助文字色，以正文阅读进度百分比代替小节序号，保留当前小节名称与目录入口。",
          "文末重排为收尾文字、独立的 Back to archive 主入口与评论和邮件操作；偏好设置页随文章栏宽即时调整。首页站名可打开栏目菜单，归档大年份靠右显示，篇数移到刻度尺下方。",
          "评论区增加固定标题、关闭按钮和加载重试，重新排版表单与回复；首屏加载后的空闲时段提前初始化 Twikoo 并请求评论列表，打开弹层复用已加载内容。",
        ],
        en: [
          "Palermo-inspired Title, Body and Paragraph roles pair font size, line height and weight. Long-form reading keeps its own 16px default and 1.7 line height. Article width becomes five selectable options that also size the settings page; the spacing preference is removed.",
          "Tags in the archive inspector link to their localized tag pages without underlines, and the navbar uses a 120px background fade.",
          "The navbar context uses secondary text color and shows article reading progress as a percentage instead of a section count, while keeping the current section name and TOC access.",
          "The article ending separates its closing note, primary Back to archive link, and comment and email actions. The settings page follows the article width preference. The home page name opens the navigation menu, the large archive year aligns to the right, and the writing count moves below the year scale.",
          "The comment dialog gains a fixed header, close button and loading retry, with updated forms and replies. Twikoo initializes and requests the first comment page during idle time after initial page load, then reuses that content when the dialog opens.",
        ],
        category: "uiux",
      },
      {
        date: "11.08",
        title: { cn: "重新编排文章首屏", en: "A new opening for every article" },
        cn: ["文章首屏按有无封面分为 6:6 与 8:4 两种版式，桌面端目录常驻左侧。", "去掉菜单钮，点站名打开整屏的栏目页。"],
        en: [
          "The article opening now has 6:6 and 8:4 layouts for posts with and without a cover, and the desktop TOC stays docked on the left.",
          "The menu button is gone; clicking the site name opens a full-screen page of links.",
        ],
        category: "uiux",
      },
      {
        date: "11.02",
        title: { cn: "重新整理偏好设置", en: "Refining the preference controls" },
        cn: [
          "重做偏好相关的几张面：顶栏的菜单与偏好卡片放大留白，控件统一为 0.5px 描边的分段条，状态不再用底色区分（静息灰、悬停墨、选中墨字加短下划线）；设置页去掉主题示意图、章节加编号、栏宽滑块改圆头，手机上不再双层留白、也不显示栏宽一行；文章页载入时 INFO 面板不再先展开再折叠，脚注前的分隔线改浅；首页暂不链出双链图",
        ],
        en: [
          "Rework the preference surfaces: the menu and preferences cards gain breathing room and share one 0.5px-edged segmented control whose states are told apart by ink, not fills (grey at rest, ink on hover, ink plus a short underline when selected); the settings page drops the theme illustrations, numbers its sections and rounds the width slider, and on phones stops double-padding and hides the width row; the article INFO panel no longer expands and then collapses on load, the footnote rule is lightened, and the home page stops linking to the graph for now",
        ],
        category: "uiux",
      },
      {
        date: "11.01",
        cn: [
          "全站改为 Swiss 风格：移除液态玻璃与背景纹理，顶栏精简为站名 · 文章标题 · 一排图标（栏目收进菜单卡片，手机不再有底部工具条），弹层改为小圆角、0.5px 浅描边的卡片；文章页改为封面 → 居中粗体标题 → 左栏规格表（取代 info 弹层）+ 右栏导语与正文，Back 与「TOC」常驻左上角、点 TOC 展开目录；归档页左侧新增检视面板，悬停到哪一条就显示那一篇的封面、摘要与标签（单双栏切换随之取消）；偏好弹窗只留主题 / 字体 / 字号三行，文章首屏是封面（原比例）+ 标题 + 摘要、正文从下一屏起，左上角 Back · INFO · TOC 一列可展开面板（首屏 INFO 开、进入正文后换成 TOC 开，高度过渡），归档去掉像素字、清单在左面板在右按黄金分割、条目静息灰聚焦墨；全站一条版心边距对齐站名、Back 与归档大字，小标签统一为无衬线、等宽只留给数据；表格只留横线，代码块去掉行号与窗口圆点",
        ],
        en: [
          "Move the whole site to a Swiss style: liquid glass and page textures are gone, the top bar is reduced to site name · article title · a row of icons (sections live in a menu card, the phone bottom bar is gone), popovers become cards with small radii and a 0.5px light border; the article page runs cover → centred bold title → a spec-sheet column (replacing the info popover) beside the lead and body, with Back and a resident “TOC” toggle at the top left; the archive gains an inspector panel on the left that shows the hovered post's cover, excerpt and tags (the column toggle is dropped); the preferences popup is reduced to theme / type / size rows, the article opens with cover (natural ratio) + title + summary on one screen and the body on the next, the top-left rail stacks Back · INFO · TOC as animated collapsible panels (INFO open on the opening screen, TOC open once reading), the archive drops its pixel type, puts the list on the left and the inspector on the right at the golden ratio, and greys list titles until focused; one page margin aligns the site name, Back and the archive title, labels move to the grotesk with mono reserved for data; tables keep only horizontal rules and code blocks lose line numbers and window dots",
        ],
        category: "uiux",
      },
      {
        date: "10.18",
        cn: ["使用 pele 绘制图表"],
        en: ["Use pele for diagram"],
        category: "feature",
      },
      {
        date: "10.18",
        cn: [
          "归档页重排：页名缩到栏宽的三分之一（字号按实际字宽量出，换字体、换栏宽都对齐），下面一行 caption 报出篇数、话题数，并可就地切换单栏／双栏（窄屏选两栏只给一句提醒）与按话题筛选；条目两列（标题贴左缘、日期补零成 Oct 04 贴右缘），季节行右端一枚浅色像素字（半嵌进清单里），滚动到时浮现；加密文章从归档、首页、搜索索引、站点地图与 feed 中隐去",
          "秘密花园改为页面的第二种视图：在归档页或标签页连点页名三次（或敲 garden）后，公开清单整块换成加密清单，密码解锁后才渲染标题与链接",
          "文章页首屏改为左右对置：封面宽幅横裁在左、标题与摘要在右，标签移入 info 弹层；导航链接改为左上角竖排的编号列表",
          "推荐字体新增 Lekton，下载完成后自动把字体名复制到剪贴板",
          "归档改为年份切片：刊头右端一枚像素年份（只报两位），点一下数字像翻表一样滚到上一年、到头绕回最新的一年，默认当年、?year= 可分享，规模行移到 caption 左端",
          "话题幕帘改为全屏选择器：顶端一枚标签标题与关闭钮，清单按归档的栏宽铺开、留白更足，条目仍逐条上浮；caption 引线改虚线，季节像素字缩小一成，计数改用等宽字体",
        ],
        en: [
          "Rework the archive page: the page name shrinks to a third of the column (its size is measured from the text itself, so it holds up across typefaces and column widths), and the caption line beneath reports the post and topic counts while switching between one and two columns (a narrow screen only gets a warning) and filtering by topic; entries run in two columns with titles at the left edge and zero-padded dates such as Oct 04 at the right, and each season row carries a pale pixel word-mark at its right, half sunk into the list, that surfaces as you scroll to it; encrypted posts disappear from the archive, home, search index, sitemap and feed",
          "Turn the Secret Garden into a second view of the page: three clicks on the page name (on the archive or a tag page) or typing garden swap the public list for the encrypted one, whose titles and links only render once the password is entered",
          "Rebuild the article hero as a left–right pair — a wide-cropped cover beside the title and excerpt — with tags moved into the info popover; the nav links become a stacked numbered list at the top left",
          "Add Lekton to Recommended Fonts; the font name is copied to the clipboard once its download completes",
          "Slice the archive by year: the pixel year at the masthead's right (two digits) rolls to the previous year when clicked, wrapping at the oldest, defaults to this year and shares via ?year=, with the count moved to the caption's left",
          "Turn the topic curtain into a full-screen selector with a tags title and close button above a list laid out to the archive's column width, and give its rows more air; the caption leader becomes dashed, the season pixel marks shrink by a tenth and the counts use the mono font",
        ],
        category: "uiux",
      },
      {
        date: "10.17",
        cn: ["归档页季节标签改为构建期生成的手写笔画 SVG，悬浮或点按逐笔书写；标签置顶吸附、滑入内容渐进模糊，不再依赖访客本地字体"],
        en: [
          "Archive season labels become build-time handwritten stroke SVGs that draw themselves on hover or tap; the label sticks to the viewport top with a progressive blur for content sliding under, and no longer depends on visitors' local fonts",
        ],
        category: "uiux",
      },
      {
        date: "10.15",
        cn: [
          "首页改为整屏分页：首屏只留标题与简介，话题与近期写作同占其后一屏、页尾直接落在该屏底部并逐页吸附，链接行改单列排布；桌面端导航链接不再靠悬停浮现",
          "偏好设置里的「纸质纹理」开关改为六种背景材质：纸张、牛皮纸、亚麻布、棉纸、印刷网点与胶片颗粒，深浅主题下都可见",
          "导航栏的偏好快捷面板改为控制中心式排布：各项设置各自成一块液态玻璃，主题只留设备／太阳／月亮三个图标、字体只留四格「Aa」，选中是一块更实的浅色磁贴，语言改成中英两格一点即切，三个调节器统一用减号加号，手机端隐藏栏宽",
        ],
        en: [
          "Turn the home page into full-screen pages: the opening screen holds only the title and intro, topics and recent writings share the next screen with the footer at its bottom and page-by-page snapping, the link rows become single-column, and the desktop nav links are always visible",
          "Turn the Paper Texture switch in preferences into a choice of six background materials — paper, kraft, linen, cotton, halftone and film grain — all visible in both light and dark themes",
          "Lay the navbar preference popover out like a control center: every setting becomes its own liquid-glass tile, theme mode keeps only its device / sun / moon icons and typefaces only their four “Aa” previews, selection is a more solid pale tile, language becomes a one-tap Chinese/English switch, all three steppers share the same minus and plus pair, and article width is hidden on phones",
        ],
        category: "uiux",
      },
      {
        date: "10.11",
        cn: [
          "新增独立首页：姓名、简短自我介绍与常用链接；归档列表迁至 /archive/",
          "统计脚本、命令面板与偏好脚本改为页面空闲后加载；移除 homemade-apple 手写字体",
          "导航 logo 改为菜单里的 HOME 项；文章扉页左上角增加返回归档的图标；桌面端导航栏中部不再拦截点击",
          "文章扉页按极简风格重排",
          "首页新增「Recent」近期列表：最新 5 篇文章标题后跟日期，加密文章带锁，标签本身可跳转全部文章；简介改为两段直接写进主题，原 INDEX 链接行移除",
          "归档列表日期移到标题右侧并改为 Oct 1 格式，去掉页面入场动画；Mono Light 的次级文字色调浅",
        ],
        en: [
          "Add a dedicated home page with the name, a short introduction and key links; move the archive list to /archive/",
          "Load analytics, the command palette and the preferences script once the page is idle; remove the homemade-apple handwriting font",
          "Replace the navbar logo with a HOME menu item; add a back-to-archive icon at the top-left of the article title page; the middle of the desktop navbar no longer blocks clicks",
          "Restructure the article title page",
          "Add a Recent list to the home page: the five latest posts with dates after their titles, encrypted ones marked with a lock, and the label itself linking to all posts; the intro becomes two paragraphs written into the theme; remove the INDEX row",
          "Move archive dates to the right of titles in the Oct 1 format and drop the page entrance animation; lighten Mono Light's secondary text color",
        ],
        category: "feature",
      },
      {
        date: "10.8",
        cn: [
          "文章扉页与正文改用原生 CSS 滚动吸附：两个独立区域明确首屏与正文开头的落点，长正文保持连续滚动；同步调整桌面、平板与手机端首屏高度，短文章补足滚动空间，页尾保留可到达的落点。移除首屏空格键的 JavaScript 拦截，恢复浏览器原生翻页",
          "标题、目录与脚注锚点不再预留导航条高度，仅保留阅读间距与安全区；平滑滚动遵循系统减少动态效果偏好",
          "移除液态玻璃的「鲜艳度」设置，旧保存值不再生效；玻璃背景保持原始饱和度，仅将亮度降到 95%，前景文字与图标保持原色。图片轮播、视频控件与 WebGL 视频透镜同步采用这一默认效果",
        ],
        en: [
          "Use native CSS scroll snapping for article title pages and reading areas. Separate regions define the opening screen and body start while long articles retain continuous scrolling. Adjust title-page height across desktop, tablet and mobile, provide enough scroll space for short articles, and keep the footer reachable. Remove the opening-screen JavaScript Space-key override to restore native browser paging",
          "Remove the obsolete navbar-height offset from heading, table-of-contents and footnote anchors, retaining only reading space and safe-area insets. Smooth scrolling now respects the system reduced-motion preference",
          "Remove the Liquid Glass Vibrancy setting and ignore its saved values. Glass backdrops retain their original saturation with brightness reduced to 95%, while foreground text and icons retain their original colors. Image carousels, video controls and WebGL video lenses use the same default treatment",
        ],
        category: "uiux",
      },
      {
        date: "10.7",
        cn: [
          "Mermaid 构建期渲染器由 beautiful-mermaid 换为 agentic-mermaid，Gantt、饼图、思维导图和 Git 图也可直接生成内联 SVG。保留主题配色、字体与平移 / 缩放 / 复制操作，同步新库文字色阶并使用原生 ID 隔离；不支持的语法或渲染错误仍告警后回退，不中断构建。Node.js 最低版本更新为 22",
          "修正《图片加载》及英文版 Gantt 示例中的重复任务 ID，低分辨率占位图的请求与显示使用独立 ID，恢复构建期渲染",
          "Mermaid 工具栏新增全屏预览：原生弹窗铺满视口，复用原图与平移 / 缩放 / 复制操作；方向键平移、+ / - 缩放、0 重置，Esc 或关闭按钮返回文章并恢复原来的视图与焦点。入口兼容缓存图表，触屏按钮扩大到 44px，并尊重减少动态效果偏好",
        ],
        en: [
          "Replace beautiful-mermaid with agentic-mermaid for build-time Mermaid rendering, adding inline SVG output for Gantt, pie, mindmap and Git diagrams. Keep theme colors, fonts and pan / zoom / copy controls, adopt the new text contrast levels and native ID namespacing, and retain warning-based fallback for unsupported syntax or renderer errors without stopping the build. Require Node.js 22 or later",
          "Fix duplicate task IDs in the Chinese and English image-loading Gantt examples. Give placeholder fetching and display separate IDs so both diagrams render at build time",
          "Add fullscreen Mermaid previews in a viewport-sized native dialog, reusing the original diagram and pan / zoom / copy controls. Arrow keys pan, + / - zoom, 0 resets, and Escape or Close returns to the article with its previous view and focus restored. Cached diagrams also receive the preview button; touch controls use 44px targets and reduced-motion preferences are respected",
        ],
        category: "feature",
      },
      {
        date: "10.6",
        cn: [
          "图片元数据缓存默认启用并由正文、封面共用，复用项目根目录的 thumbcache.json，合并重复请求并限制并发；正文图片按实际显示宽度选择资源，封面使用真实尺寸与 ThumbHash / 32px 占位图。Nerd Font 细分为常用图标与 Unicode 分片，常用 48 个字符仅需约 9.4 KB，其余分片按字符加载，保留完整字形覆盖",
          "推荐字体新增 Noto Serif SC 与 Maple Mono NF CN；默认等宽字体改用系统字体，Maple 由读者自行选择下载。自托管 Symbols Nerd Font Mono 补齐图标，按 Unicode 范围拆分、遇到对应字符才加载，自定义字体同样保留图标回退",
          "精简九套主题的中性色，移除 overlay2、surface2 与 crust；同步调整组件、设置页与评论样式，并将存量文章迁移到保留的背景色与语义文字色变量",
          "修正脚注浮层定位：跟随脚注标记并在视口边缘避让，使用顶层 popover 避免遮挡，背景改为主题纯色",
        ],
        en: [
          "Enable a shared image metadata cache for Markdown and covers, reusing the project's thumbcache.json, deduplicating requests and limiting concurrency. Markdown images select resources from their rendered width; covers use real dimensions and ThumbHash / 32px placeholders. Split Nerd Font into a 9.4 KB subset of 48 common characters and character-loaded Unicode shards, retaining full glyph coverage",
          "Add Noto Serif SC and Maple Mono NF CN to Recommended Fonts. The default monospace stack now uses system fonts, with Maple available as an optional download. Self-hosted Symbols Nerd Font Mono supplies missing icons through Unicode subsets loaded when matching characters are needed; custom font stacks retain the same icon fallback",
          "Simplify neutral palettes across all nine themes by removing overlay2, surface2 and crust. Update components, preferences and comments, and migrate existing posts to the retained background tokens and semantic text colors",
          "Stabilize footnote popover positioning around its reference with viewport collision handling. Use the browser's top layer to avoid clipping and a solid theme background",
        ],
        category: "uiux",
      },
      {
        date: "10.1",
        cn: [
          "重调全部九套主题的文字与中性色阶：统一为 title-text-color / body-text-color / sub-text-color 三级，标题最醒目、正文适中、辅助信息更淡；各主题独立定义固定色值，不再用 color-mix 推导色板。surface / overlay 专用于底色、边框与装饰，文章、归档、设置页、评论和组件同步使用语义文字色，主题预览同步展示新色板",
        ],
        en: [
          "Retune text and neutral shades across all nine themes around three semantic tokens: title-text-color, body-text-color and sub-text-color. Titles carry the strongest contrast, body copy sits one level below, and supporting text recedes. Every theme defines fixed palette values instead of color-mix derivations; surface and overlay shades are reserved for backgrounds, borders and decoration. Articles, archives, preferences, comments and components adopt the text tokens, with theme previews updated to match",
        ],
        category: "uiux",
      },
      {
        date: "9.28",
        cn: [
          "设置页新增「液态玻璃」分区：可整体开关玻璃（关闭后按钮与弹层退回实色）、开关按压反馈，并调节模糊、鲜艳度、折射强度（默认拉满）与表面不透明度，附即时预览；设置存于 localStorage，由 head 内联脚本在首帧前应用。边缘折射不再限于桌面端，Android 上的 Chrome / Edge 等 Chromium 浏览器同样生效（局域网 http 调试时也能识别），命令面板加上折射并跟随设置页的模糊，字号改为 14px",
          "偏好弹窗与移动端菜单改为 macOS 26 控制中心式：弹窗本身透明，每组控件各是一块浮着的玻璃（步进器 2×2 胶囊、下拉胶囊、圆形图标），新增玻璃开关；移动端导航移到屏幕底部成为拇指工具条（菜单 · 偏好 · 搜索 · 目录，统一为独立玻璃圆），文章首屏期间收起、滚过首屏滑出；桌面导航去掉渐变与渐进模糊，菜单为纯文字。目录弹窗去掉卡片、文字直接浮在模糊幕布上；移动端文章扉页重排为竖幅海报（刊头细线、下半屏左对齐大标题、发布日描边巨字底纹），恰好一屏不露下文；触屏点按不再出现系统高亮底色",
        ],
        en: [
          "Preferences gain a Liquid Glass section: turn the glass off entirely (buttons and popups fall back to solid surfaces), toggle press feedback, and tune blur, vibrancy, refraction strength (maxed by default) and surface opacity with a live preview; settings live in localStorage and an inline head script applies them before first paint. Edge refraction is no longer desktop-only — Chromium browsers on Android (Chrome, Edge) get it too, including over plain-http LAN dev servers. The command palette now refracts, follows the blur setting, and uses a 14px font size",
          "The preferences popup and the mobile menu adopt the macOS 26 Control Center style: the popup itself is transparent and each control group is its own floating glass (a 2×2 grid of stepper capsules, dropdown pills, round icons), plus a new glass toggle. On mobile the navbar moves to a bottom thumb toolbar (menu · preferences · search · TOC as matching glass circles) that stays tucked away on an article's opening screen and slides up once you scroll past it; the desktop navbar drops its gradient and progressive blur, and the menu is plain text. The TOC popup loses its card so entries float on the blurred scrim; the mobile article title page becomes a vertical poster (masthead rule, large left-aligned title in the lower half, an outlined day numeral as backdrop) that fills exactly one screen; taps no longer flash the system highlight",
        ],
        category: "feature",
      },
      {
        date: "9.24",
        cn: [
          "新增 &lt;video-player&gt; 组件（仿 loomix）：自托管视频用全套自定义控件——中央「后退 10 秒 · 播放/暂停 · 前进 10 秒」玻璃按钮簇，底栏进度条（缓冲段、悬停时间预览、拖动）、播放、音量（悬停弹出竖向滑块，iOS 只做静音）、时间、字幕、倍速菜单、画中画与全屏，标题与「在 YouTube / 哔哩哔哩观看」胶囊在顶栏；播放中 2.2 秒无操作自动隐藏，键盘 Space/K、M、F、C、←/→、J/L、↑/↓、0–9 可控；中央按钮在视频允许 CORS 时升级为 WebGL2 折射玻璃（video-lens.js 按需加载：视频帧直传纹理、squircle 斜面 + 斯涅尔折射 + 色散、mipmap 磨砂、着色器内按画面亮度自适应压暗、只在新视频帧或按钮动画时重绘），否则保持 CSS 玻璃。YouTube / 哔哩哔哩走门面模式：激活前只有封面与玻璃播放钮（悬停预连接平台域名），点击后换上官方播放器并移除全部浮层。文章里的 YouTube / 哔哩哔哩 iframe 已替换为该组件。加密文章解密后，正文里的组件脚本现在会执行",
          "按钮与弹层换成 Apple Liquid Glass 设计语言：default.css 新增 .glass / .glass-button 与一套随主题明暗切换的 --glass-* token——主题 base 调出的半透明底色 + 模糊 / 提饱和 / 提亮、1px 渐变高光描边（左上迎光、右下回光）、按压提亮与弹簧回弹；导航栏动作区收进一枚玻璃胶囊、移动端 burger 与 TOC 浮钮成为玻璃圆，命令面板改为 Spotlight 式玻璃面板（身后只压淡暗色，不再全屏模糊），偏好弹窗本体成为玻璃面板（移动端为四周悬空的浮动 sheet），目录、文章信息、评论、脚注提示、Cookie 提示、Mermaid 工具按钮与图片轮播 / 群图的翻页按钮一并玻璃化；Chromium 桌面端由 glass-lens.js 空闲时按元素尺寸生成位移贴图，经 backdrop-filter: url() 补上边缘折射；玻璃材质直接挂在淡入淡出的元素自身，避开 Backdrop Root 导致的模糊延迟出现；减少透明度偏好或不支持 backdrop-filter 时在 token 层退回实色",
        ],
        en: [
          'Add the &lt;video-player&gt; component (after loomix): self-hosted videos get full custom controls — a centered glass cluster (back 10s · play/pause · forward 10s), a bottom bar with a seek bar (buffered range, hover time preview, scrubbing), play, volume (hover slider; mute-only on iOS), time, captions, a speed menu, picture-in-picture and fullscreen, plus the title and a "Watch on YouTube / Bilibili" pill up top; controls hide after 2.2s of inactivity while playing, and Space/K, M, F, C, ←/→, J/L, ↑/↓ and 0–9 work from the keyboard. When the video is CORS-enabled the center buttons upgrade to WebGL2 refracting glass (video-lens.js, loaded on demand: frames uploaded straight to a texture, a squircle bevel with Snell refraction and dispersion, mipmap frosting, luminance-adaptive dimming computed in the shader, redrawn only on new video frames or button animation); otherwise they keep the CSS glass. YouTube / Bilibili use a facade: only the poster and a glass play button until activation (platform origins are preconnected on hover), then the official player takes over and every overlay is removed. The YouTube / Bilibili iframes in posts now use the component, and component scripts inside encrypted posts now run after decryption',
          "Buttons and popups adopt Apple's Liquid Glass language: default.css gains .glass / .glass-button and a set of --glass-* tokens that follow each theme's light or dark scheme — a translucent fill mixed from the theme base with blur / saturation / brightness, a 1px gradient specular rim (lit top-left, reflected bottom-right), press illumination and a springy release. The navbar actions sit in a glass capsule, the mobile burger and TOC button become glass circles, the command palette becomes a Spotlight-style glass panel (only a faint dim behind it instead of a full-screen blur), the preferences popup itself is a glass panel (a floating inset sheet on mobile), and the TOC, article info, comments, footnote tooltips, cookie notice, Mermaid tool buttons and the image-carousel / image-group arrows follow suit. On desktop Chromium, glass-lens.js builds per-element displacement maps at idle time and adds edge refraction through backdrop-filter: url(). The glass material lives on the fading element itself to avoid the Backdrop Root delay, and reduced-transparency or no backdrop-filter support falls back to solid surfaces at the token level",
        ],
        category: "feature",
      },
      {
        date: "9.22",
        cn: [
          "搜索框升级为命令面板：同一输入框检索文章 / 页面 / 标签与内置命令，`>` 前缀只搜命令、`#` 只搜标签，空查询列出命令与最近文章；内置命令包括切换深色 / 浅色模式、跟随系统外观、切换主题（子列表按浅色 / 深色分组，每项带该主题的色板）、切换正文字体（无衬线 / 衬线 / 等宽 / 手写，Aa 以对应字体渲染）、切换语言（无译文的文章回退到目标语言首页并注明）、前往导航菜单与偏好设置；首项默认选中、回车即执行，子列表中 Backspace / Esc 或点击范围标签返回；预览片段改为围绕命中位置截取并补省略号；content.json 新增 pages 索引（search.index_pages: false 可关闭），文章按日期倒序。快捷键仍为 ⌘ / Ctrl + K",
        ],
        en: [
          "The search box becomes a command palette: one input searches posts / pages / tags and built-in commands, a `>` prefix limits results to commands and `#` to tags, and an empty query lists the commands plus recent posts. Built-in commands: switch to dark / light mode, follow the system appearance, switch theme (a sub-list grouped into light / dark with a swatch in each theme's own colors), switch the article typeface (sans / serif / mono / handwriting, each Aa rendered in its face), switch language (untranslated posts fall back to that language's home page and say so), and go to the navbar menu entries or Preferences. The first row is selected by default so Enter runs it; inside a sub-list Backspace / Esc or clicking the scope chip goes back; previews are now clipped around the first hit with ellipses; content.json gains a pages index (disable with search.index_pages: false) and posts are sorted newest first. The shortcut stays ⌘ / Ctrl + K",
        ],
        category: "feature",
      },
      {
        date: "9.19",
        cn: [
          "重调 Mono Dark / Mono Light 配色：底色仍是纯黑 / 纯白，十四个强调色改为在 OKLCH 中统一亮度与彩度的「墨洗」色（浅色 L≈0.48 C≈0.10，深色 L≈0.78 C≈0.08），只以色相区分，替换此前高饱和的霓虹色；浅色正文由 #666 提到 #3d3d3d 与近墨标题拉开一档，深色正文压为粉笔白 #ebebeb 减少黑底晕光。代码高亮与彩色括号同步取自同一色板，所有强调色对白底 ≥ 4.9:1、对黑底 ≥ 8.7:1",
        ],
        en: [
          "Retune Mono Dark / Mono Light: backgrounds stay pure black / white, while the fourteen accents become an ink-wash set with uniform OKLCH lightness and chroma (light L≈0.48 C≈0.10, dark L≈0.78 C≈0.08) that differ only by hue, replacing the earlier saturated neon. Light body text rises from #666 to #3d3d3d to sit one step below the near-black headings; dark body text settles to chalk white #ebebeb to reduce halation on black. Syntax highlighting and colorized brackets draw from the same palette; every accent reaches ≥ 4.9:1 on white and ≥ 8.7:1 on black",
        ],
        category: "uiux",
      },
      {
        date: "9.11",
        cn: [
          "优化移动端文章扉页：标题均衡折行，摘要略窄于标题并左对齐，日期紧接摘要且共用左边缘；圆形跳转箭头居中，comments · info 位于右下。沿用现有字体，留白随视口调整，长标题或字号放大时内容自然向下延伸",
          "文章日期统一为点分格式，同年合并为「2026.06.15 — 07.24」，跨年保留两个年份，同一天只显示一次；桌面端同步支持",
        ],
        en: [
          "Refine the mobile article title page with balanced title wrapping, a narrower excerpt aligned to the left and dates immediately below on the same left edge. Center the circular skip arrow and place comments · info at the lower right. Keep the existing typefaces, adapt the whitespace to the viewport and let long titles or enlarged text extend the page naturally",
          "Format article dates as 2026.06.15 — 07.24 when both dates share a year, retain both years across year boundaries and show the date only once when creation and update fall on the same day; the compact format also applies on desktop",
        ],
        category: "uiux",
      },
      {
        date: "9.11",
        cn: [
          "新增 Mono Dark / Mono Light 主题（原 OpenAI Dark 更名）：深色为 #000 背景、#fff 正文，浅色为 #fff 背景、#000 正文；代码块与行内代码分别适配深浅语法高亮，并提供对应的彩色括号。Shiki 内置 Nord 仅支持深色，Nord Night 保留 Nord 高亮，Nord Light 改用 GitHub Light",
        ],
        en: [
          "Add Mono Dark / Mono Light (renamed from OpenAI Dark): dark uses a #000 background with #fff body text, and light uses a #fff background with #000 body text. Code blocks and inline code receive separate light and dark syntax palettes, with matching colorized brackets. Shiki's bundled Nord is dark-only, so Nord Night keeps Nord highlighting while Nord Light uses GitHub Light",
        ],
        category: "feature",
      },
      {
        date: "9.10",
        cn: ["Mermaid 图改由 beautiful-mermaid 在构建期渲染为内联 SVG"],
        en: ["Mermaid diagrams are now rendered at build time into inline SVG by beautiful-mermaid"],
        category: "feature",
      },
      {
        date: "9.10",
        cn: [
          "修复搜索框、TOC 与文章信息 / 评论弹层的遮罩只是一块实色、不模糊页面：UA 样式给 [popover] 铺了不透明的 background-color: Canvas，而全局 :popover-open::before 遮罩层（z-index: -1）画在宿主自身背景之上，backdrop-filter 模糊到的只是这块实色——现宿主统一 background: transparent，页面得以透过遮罩被模糊；遮罩顺带补上 -webkit-backdrop-filter，并新增测试守住该约束",
        ],
        en: [
          "Fix the search box, TOC and article info / comment popovers covering the page with a flat fill instead of blurring it: the UA stylesheet paints [popover] with an opaque background-color: Canvas, and the global :popover-open::before overlay (z-index: -1) sits above the host's own background, so its backdrop-filter only ever blurred that solid fill — the host is now background: transparent so the page shows through blurred; the overlay also gains -webkit-backdrop-filter, and a new test guards the constraint",
        ],
        category: "fix",
      },
      {
        date: "9.10",
        cn: [
          "文章正文纵向节奏改为 4px 栅格：default.css 立 --spacing 基准（0.25rem），正文所有纵向留白取其整数倍——段落/列表等文字块 6 格、图片/代码块/表格/引用等媒体块 8 格，h2–h6 上方 16/10/8/6/6 格、下方 4/3/2/2/2 格，标题之后的首块清零上边距，正文首块与 hero 固定一档段距；间距全部改用 margin-block 并以 :where 压平特定性，shiki 代码块、callout、mermaid、accordion、side-note 与 x-tree / x-chat / x-info-card / image-group / image-carousel 组件一并纳入栅格，image.js 的图片 figure 不再内联 1em 外边距；h2 行高收至 1.3；偏好设置新增「间距」三档（紧凑 3px / 常规 4px / 舒缓 5px，写入 data-article-spacing）——设置页为分段按钮、快捷弹窗为第四组 stepper（移动端改 2×2 排布），随字体设置一起持久化、首帧由 head 内联脚本应用、bfcache 返回同步",
        ],
        en: [
          "The article body's vertical rhythm moves onto a 4px grid: default.css gains a --spacing base (0.25rem) and every vertical gap in the body is an integer multiple of it — 6 units for text blocks (paragraphs, lists), 8 for media blocks (images, code, tables, quotes), 16/10/8/6/6 above h2–h6 and 4/3/2/2/2 below, with the first block after a heading zeroing its top margin and the body's first block sitting one paragraph gap under the hero; all spacing switches to margin-block with :where-flattened specificity, and shiki code blocks, callouts, mermaid, accordion, side-note and the x-tree / x-chat / x-info-card / image-group / image-carousel components join the grid while image.js figures drop their inline 1em margin; h2 line-height tightens to 1.3; preferences gain a three-step Spacing control (compact 3px / normal 4px / relaxed 5px, written to data-article-spacing) — segmented buttons on the settings page, a fourth stepper in the quick popup (2×2 on mobile) — persisted with the font settings, applied on first paint by the head inline script and re-synced on bfcache restore",
        ],
        category: "uiux",
      },
      {
        date: "8.15",
        cn: [
          "全站动效整改：default.css 立共享缓动 token --ease-out（easeOutQuint，与归档页既有曲线一致），归档页六处字面量、脚注 tooltip、shiki 工具栏及本轮新代码统一引用，纯色彩 hover 仍用内置 ease；搜索框选中指示条改静态几何 + opacity 开关、条目底色过渡一并移除——方向键高频移动即时落位，不再动画 height/top 布局属性；移动端菜单入场 0.56s/80ms 步进压至 0.28s/40ms（末项可见 1.1s → 约 0.5s），填充按站内规矩改 backwards，删基态 opacity: 0 与冗余 to 帧；偏好弹窗桌面+移动两变体从入场 keyframes + 退场硬切迁移为主题幕帘同款 transition + @starting-style + display/overlay allow-discrete——布局样式移交 .preference-popup 基类、靠文件序压过全局 popover 样式，桌面进 180ms 自触发角落下/退 130ms 收回，移动抽屉进 220ms/退 170ms 沿进场路径退回，被浏览器强制关闭仍无残留；代码复制提示由只过渡 visibility 的硬弹改为自复制按钮侧 6px 滑出（160ms）+ 纯淡出（200ms）；键帽按压 top → translateY 不再牵动布局，按下 60ms 快于回弹 120ms，删除从未生效的 border-bottom-width 过渡；折叠代码展开提示的常驻无限脉冲降为 hover 才动（静息取脉冲基准透明度 0.6）；shiki 工具栏图标 hover 0.3s/scale(1.2) → 0.15s/scale(1.1)；清扫 transition: all 共 10 处（twikoo ×4、friends-list ×3、x-changelog ×2、mermaid ×1）逐处枚举真实变化的属性，x-changelog 时间轴圆点顺带 0.5s → 0.2s",
        ],
        en: [
          "A site-wide motion pass: default.css gains a shared easing token --ease-out (easeOutQuint, matching the archive page's existing curve), now referenced by the archive page's six literal curves, the footnote tooltip, the shiki toolbar, and all new code from this round, while pure color hovers keep the built-in ease; the searchbox selection indicator becomes static geometry toggled via opacity with the row background transition removed too — arrow-key navigation lands instantly and no longer animates the layout properties height/top; the mobile menu entrance drops from 0.56s/80ms stagger to 0.28s/40ms (last item visible at ~0.5s instead of 1.1s), switches to backwards fill per the house rule, and sheds the base opacity: 0 and the redundant to frame; both preference-popup variants (desktop and mobile) migrate from an enter-only keyframe with a hard-cut exit to the topic-curtain pattern — transition + @starting-style + display/overlay allow-discrete — with layout styles moved to the .preference-popup base class, winning over the global popover styles by file order: desktop enters in 180ms from the trigger corner and retracts in 130ms, the mobile drawer enters in 220ms and backs out in 170ms along its entry path, and browser-forced closes still leave no residue; the code-copy notice goes from a visibility-only hard pop to sliding 6px out from the copy button (160ms) and fading away (200ms); keycap presses swap top for translateY so layout is untouched, with a 60ms press faster than the 120ms rebound and the never-effective border-bottom-width transition removed; the collapsed-code expand hint's perpetual pulse now runs only on hover (resting at the pulse's base opacity 0.6); shiki toolbar icon hovers tighten from 0.3s/scale(1.2) to 0.15s/scale(1.1); and ten transition: all declarations (twikoo ×4, friends-list ×3, x-changelog ×2, mermaid ×1) are replaced with the properties that actually change, with the x-changelog timeline dot also cut from 0.5s to 0.2s",
        ],
        category: "uiux",
      },
      {
        date: "7.29",
        cn: [
          "归档页分组扁平化：撤去年份大标题一层（year → season → posts 收拢为 season+year → posts），分组标题直接写「季节缩写.两位年份」（spr.26 / aut.25）；冬季按气象季跨年归组，12 月与次年 1-2 月连成一段、标题记起讫年（win.25/26），此前同一自然年首尾各出现一段同名 Winter（section id 与 JSX key 还会重复）的问题随之消除；右侧年份轴保留自然年刻度，锚点改指向该年最新文章所在的分组，scroll-margin 移交分组承担；.archive-era 年份标记的样式与分组的相邻例外规则一并删除",
        ],
        en: [
          "Flatten the archive grouping: the year-heading tier is gone (year → season → posts collapses to season+year → posts) and each group is titled with a season abbreviation plus a two-digit year (spr.26 / aut.25); winter now spans the year boundary like a meteorological season — December and the following January-February form one run titled with its span (win.25/26) — eliminating the two same-titled Winter sections (with duplicated section ids and JSX keys) that used to bracket each calendar year; the right-hand year rail keeps calendar-year ticks but anchors each year to the group holding that year's newest post, with scroll-margin handed to the groups; the .archive-era marker styles and the group's adjacent-to-era exception rule are removed",
        ],
        category: "uiux",
      },
      {
        date: "7.24",
        cn: [
          "移除文章正文逐块上浮的级联进场动画（此前正文前 20 块以 600ms 时长、60ms 步长依次进场），slide-enter 改为只作用于满高首屏的摘要：标题、封面与正文全部直接呈现，摘要自下方 10px 上浮淡入一次；归档页的列表进场动画不受影响",
        ],
        en: [
          "Remove the article body's block-by-block cascade entry animation (previously the first 20 blocks entered over 600ms at a 60ms stagger); slide-enter now applies only to the hero excerpt — the title, cover, and body all render immediately while the excerpt rises once from 10px below; the archive list's entry animation is untouched",
        ],
        category: "uiux",
      },
      {
        date: "7.24",
        cn: [
          "从 main.js 拆分出 article.js：脚注 tooltip、图片缩放、代码块工具栏（复制/展开）、mermaid、TOC（弹层交互与满高首屏显隐）、评论弹层懒加载及文章页专属快捷键（Esc 关脚注/缩放、空格跳过首屏、Cmd/Ctrl+T 目录）整体迁出，由 scripts.jsx 仅在 post/page 布局注入；main.js 退为全站共享层——激活门控（runWhenActivated）、懒加载资源基础设施与全局快捷键（Cmd/Ctrl+, 设置、Cmd/Ctrl+K 搜索），并以 ES module 具名导出供 article.js 引入，非文章页从此不再解析执行这批用不到的交互代码",
        ],
        en: [
          "Split article.js out of main.js: footnote tooltips, image zoom, the code block toolbar (copy/expand), mermaid, TOC (popover interaction plus the full-hero reveal), lazy comment popover loading, and article-only shortcuts (Esc to close footnote/zoom, Space to skip the first screen, Cmd/Ctrl+T for the TOC) all move out, injected by scripts.jsx only on post/page layouts; main.js becomes the site-wide shared layer — activation gating (runWhenActivated), the lazy asset infrastructure, and global shortcuts (Cmd/Ctrl+, for settings, Cmd/Ctrl+K for search) — with named ES module exports that article.js imports, so non-article pages no longer parse and run interaction code they never use",
        ],
        category: "refactor",
      },
      {
        date: "7.24",
        cn: [
          "文章页新增满高首屏：标题、摘要与其下的 ↓ 箭头居中呈现——箭头为纯锚点（#article-content + 全局 scroll-behavior: smooth 与 scroll-margin-top）平滑跳至正文，首屏内按空格同效（正文开头进入视口上半部、焦点在控件上或有弹层打开时交还默认行为）；底部一行等宽小字分三段：左侧标签、中间版记（创建日期 · UPDATED 更新日期）、右侧小写的 comments / info 文字按钮（替换原图标按钮），整行统一 subtext0 着色；满高仅用于无封面文章，带封面文章与独立页面用同构的紧凑版头（无箭头，独立页面亦无版记）；TOC 按钮从左上挪到右下角（base 底色 + surface0 描边，右距 clamp 随视口贴边，移动端专属覆盖删除），满高首屏页内滚过首屏才淡入——初始隐藏由 :root.gnix-revealed:has(.article-hero-full) 承担、IntersectionObserver 点亮，无 JS 时常显；≤768px 首屏底栏纵向堆叠；原 meta bar 及其虚线分隔、article-action-btn 图标样式一并移除",
        ],
        en: [
          "Article pages gain a full-height opening screen: the title, excerpt, and a ↓ arrow beneath them are centered — the arrow is a pure anchor (#article-content plus the global scroll-behavior: smooth and scroll-margin-top) that glides to the body, and pressing Space on the first screen does the same (falling back to default behavior once the body top enters the upper half of the viewport, when a control has focus, or while a popover is open); the bottom holds one monospace small-print row split three ways: tags on the left, a colophon in the middle (created date · UPDATED date), and lowercase comments / info text buttons on the right (replacing the icon buttons), the whole row tinted subtext0; full height applies only to cover-less posts, while cover posts and standalone pages share the same markup as a compact header (no arrow, and pages also omit the colophon); the TOC button moves from the upper left to the bottom right corner (base fill + surface0 ring, right offset clamped toward the edge, mobile-only override removed) and on full-hero pages only fades in after scrolling past the first screen — initially hidden via :root.gnix-revealed:has(.article-hero-full), lit up by an IntersectionObserver, always visible without JS; at ≤768px the bottom row stacks vertically; the old meta bar with its dashed rule and the article-action-btn icon styles are deleted",
        ],
        category: "uiux",
      },
      {
        date: "7.24",
        cn: [
          "重做文章信息呈现：移除标题上方的 header meta 信息栏（日期 · 阅读时长 · PV），阅读时长与浏览量并入文章信息弹层；弹层重绘为印刷图录式两栏清单——右对齐大写标签接冒号、左栏值，等宽字体，文字直接渲染在模糊遮罩上（卡片背景/边框/阴影与逐项图标全部移除，卡片外观样式移交评论弹层专用类），DOM 由 item/icon/content 三层嵌套精简为单个 dl 元素；条目删去与地址栏重复的 URL（article.url 语言键一并移除），顺序调整为标题、作者、阅读时长、创建、更新、翻译、Markdown 源码、浏览量、许可证、位置；busuanzi 的 busuanzi_page_pv 按 id 填充不受迁移影响，独立页面（layout: page）仍不显示阅读时长与浏览量",
        ],
        en: [
          "Rework how article info is presented: the header meta bar (date · reading time · PV) above the title is removed, with reading time and page views folded into the article info popover; the popover is redrawn as a print-catalog style two-column list — right-aligned uppercase labels with colons, left-aligned values, monospace type, text rendered directly on the blurred overlay (card background/border/shadow and per-item icons are all gone, with the card chrome handed to the comment popover's own class) and the DOM collapsed from item/icon/content nesting into a single dl element; the URL entry duplicating the address bar is dropped (the article.url language key removed) and entries are reordered to title, author, reading time, created, updated, translation, markdown source, page views, license, location; busuanzi's busuanzi_page_pv is filled by id so the relocation is transparent, and standalone pages (layout: page) still hide reading time and page views",
        ],
        category: "uiux",
      },
      {
        date: "7.24",
        cn: [
          "移除 medium-zoom 依赖，main.js 自实现简易图片缩放：点击图片 FLIP 放大至视口中心（放大上限不超过原图尺寸），overlay 淡入、再点/Esc/滚动关闭；动画作用于 fixed 定位的克隆节点而非原图——.content 有 overflow:auto，直接 transform 原图会被裁剪，原样式中 position:fixed 的覆盖 hack 也一并淘汰；交互改为对 img[data-zoomable] 的事件委托，逐图绑定的时序问题与 Swup 导航下多 instance 打架的历史隐患随之消失，text-image-section 组件与延迟渲染内容只需打上 data-zoomable 标记；类名沿用 medium-zoom-overlay/-image--opened 以复用 article.css 中的 backdrop-filter 覆盖样式；顺带修正链接内图片的行为：不再触发缩放，避免与跳转冲突",
        ],
        en: [
          "Drop the medium-zoom dependency in favor of a minimal in-house image zoom in main.js: clicking an image FLIP-animates it to the viewport center (scaling capped at natural size) with a fading overlay, closed by another click, Escape, or scrolling; the animation runs on a fixed-position clone rather than the original — .content has overflow:auto so transforming the image in place gets clipped, which also retires the old position:fixed override hack; interaction is now event delegation on img[data-zoomable], eliminating per-image binding timing issues and the historical multi-instance fights under Swup navigation — the text-image-section component and lazily rendered content just set the data-zoomable marker; the medium-zoom-overlay/-image--opened class names are kept so the backdrop-filter overrides in article.css still apply; as a side fix, images inside links no longer trigger zoom, avoiding the conflict with navigation",
        ],
        category: "refactor",
      },
      {
        date: "7.19",
        cn: [
          "修复归档页季节分组整体错位一个月的问题：moment 的 month() 返回 0 基月份，直接喂给按 1-12 自然月编写的季节判定后所有月份前移一档——12 月被归进 autumn、3 月被归进 winter；现统一按自然月划分（3-5 月 spring、6-8 月 summer、9-11 月 autumn、12-次年 2 月 winter）。季节标题同时去本地化：不再经 i18n 渲染「春/夏/秋/冬」（删除 season_* 语言键），各语言统一显示 spring/summer/autumn/winter 英文单词",
        ],
        en: [
          "Fix the archive season grouping being shifted by one month: moment's month() is 0-based but the season rule was written for calendar months 1-12, so every month landed one slot early — December fell into autumn and March into winter; grouping now follows calendar months (March-May spring, June-August summer, September-November autumn, December-February winter). Season headers are also de-localized: they no longer render 春/夏/秋/冬 through i18n (the season_* language keys are removed) and every language shows the English words spring/summer/autumn/winter",
        ],
        category: "fix",
      },
      {
        date: "7.19",
        cn: [
          "归档页与文章页入场动画改仿 antfu.me 的 slide-enter：共享关键帧（default.css）令区块自下方 10px 上浮淡入；归档文章行以 1s 时长、60ms 步长逐条进场（替换原先自上方快速下落的 300ms 节奏），年份标记与季节标题仍直接呈现；文章页新增同源级联——仅正文块以 600ms 时长、60ms/块依次上浮且只错开前 20 块（其后的块以基础延迟进场），标题区与封面图不参与：标题、摘要即时可读，封面也不拖慢 LCP；入场动画以 backwards 而非 both 填充，动画结束后效果彻底移除——opacity/transform 动画处于 in effect 状态时元素会常驻 stacking context（transform 还会成为 fixed 后代的 containing block），both 填充曾让移动端脚注底部面板被钉进段落、又被后续段落绘制在上盖住而看似透明",
        ],
        en: [
          "Rework the archive and article entry animations after antfu.me's slide-enter: a shared keyframe (default.css) rises blocks from 10px below; archive post rows now cascade in over 1s at a 60ms step (replacing the previous quick 300ms drop from above) while year markers and season headers still render immediately; article pages gain the same cascade — only body blocks rise one by one over 600ms at 60ms per block, with just the first 20 staggered (later ones enter at the base delay), while the header area and cover image stay instant so the title and excerpt are immediately readable and LCP is untouched; entry animations fill backwards instead of both so their effect is fully removed once finished — while an opacity/transform animation is in effect the element keeps a stacking context (and a transform additionally acts as the containing block for fixed descendants), which under both-fill pinned the mobile footnote bottom sheet inside its paragraph and let later paragraphs paint over it, making it look transparent",
        ],
        category: "uiux",
      },
      {
        date: "7.18",
        cn: [
          "修复色板派生色阶（subtext/surface/overlay）跨主题作用域失真的问题：这些由 --text/--base 混合而来的变量原声明在 :root 上，var() 在声明处求值后全站继承的是按页面当前主题算好的结果，嵌套 data-theme 作用域（设置页主题模式预览的明暗面板、主题卡片组件的取色流程）拿不到自身色板的派生色；现改为声明在 :where([data-theme]) 上按作用域重算，主题卡片的取色缓存键同步升级以淘汰旧数据",
        ],
        en: [
          "Fix derived palette shades (subtext/surface/overlay) bleeding across theme scopes: these --text/--base color-mix variables were declared on :root, where var() resolves at the declaring element, so the site-wide inherited values were baked from the page's current theme and nested data-theme scopes (the light/dark panes of the settings page's theme-mode preview and the theme card component's color sampling) never saw their own palette's derived shades; they are now declared on :where([data-theme]) and recomputed per scope, with the theme card color cache key bumped to retire stale data",
        ],
        category: "fix",
      },
      {
        date: "7.17",
        cn: [
          "清理偏好设置脚本与样式：主题切换不再重复同步 UI（统一走 gnix:theme-change 事件）、调色板下拉仅在明暗方案切换时重建选项、自定义字体默认值缓存且快捷弹窗跳过相关计算（此前每次页面加载与每格行高拖动都会触发强制样式重算）；移除已无消费者的 data-article-line-height 属性及配套 legacy CSS，行高统一由 --article-line-height 变量驱动；设置页返回按钮补上手型光标",
        ],
        en: [
          "Clean up the preferences script and styles: theme switches no longer double-sync the UI (everything goes through the gnix:theme-change event), the palette select only rebuilds its options when the light/dark scheme flips, and default custom font families are cached with the quick popup skipping that work entirely (previously every page load and every line-height slider tick forced a style recalc); the consumer-less data-article-line-height attribute and its legacy CSS are removed in favor of the --article-line-height variable, and the settings page back button gains a pointer cursor",
        ],
        category: "refactor",
      },
      {
        date: "7.17",
        cn: [
          "偏好弹窗改用原生 Popover API 驱动：导航栏按钮通过 popovertarget 声明式开合，点击外部/Esc 关闭交由浏览器 light-dismiss 处理，进入全屏等浏览器强制关闭场景不再需要 hidden 兜底；删除自定义弹窗控制模块及其懒加载/空闲预热链路，preferences.js 改为全站 defer 常驻加载",
        ],
        en: [
          "Drive the preferences popup with the native Popover API: the navbar button toggles it declaratively via popovertarget, outside-click/Esc dismissal is handled by the browser's light-dismiss, and browser-forced closes such as entering fullscreen no longer need the hidden fallback; the custom popup controller module and its lazy-load/idle-prewarm chain are removed, with preferences.js now simply deferred on every page",
        ],
        category: "refactor",
      },
      {
        date: "7.17",
        cn: [
          "重做页面切换动画：移除原先几乎不可感知的 view-transition 整块交叉淡化（也不再采用正文整体上浮的粗颗粒方案），归档/标签页改为页面呈现时文章行自上而下逐条浮现，跨分组连续 stagger、节奏与标签幕帘一致，年份标记与季节标题直接呈现；动画由 pagereveal 事件触发，预渲染页激活时同样从首个可见帧开始，无 JS 时列表直接可见",
        ],
        en: [
          "Rework the page transition: drop the previous nearly imperceptible whole-block view-transition crossfade (and skip the coarse whole-content rise variant), archive/tag pages now reveal post rows one by one from the top with a continuous cross-group stagger matching the topic curtain's rhythm, while year markers and season headers render immediately; the animation is driven by the pagereveal event, so prerendered activations still animate from the first visible frame, and without JS the list simply renders visible",
        ],
        category: "uiux",
      },
      {
        date: "7.17",
        cn: ["移除全站 prefers-reduced-motion 降级分支：删除各页面 CSS、图片组/图片轮播/设备展示组件与 Sunny 主题视频中对「减弱动态效果」系统偏好的特判，动画与过渡行为对所有访客一致"],
        en: [
          'Remove the site-wide prefers-reduced-motion fallbacks: page CSS, the image-group / image-carousel / device-carousel components, and the Sunny theme video no longer special-case the system "reduce motion" preference, so animations and transitions behave the same for every visitor',
        ],
        category: "refactor",
      },
      {
        date: "7.16",
        cn: [
          "集成 S3/Bitiful 渐进式图片加载：Markdown 图片渲染支持 thumbhash 模糊占位图、自动 srcset 响应式尺寸、Obsidian 风格 `![alt|宽]` / `![alt|宽x高]` 尺寸语法，以及 JSON 元数据缓存（可通过 markdown_exit.image_options 配置）",
        ],
        en: [
          "Integrate S3/Bitiful progressive image loading: Markdown images now support thumbhash blur placeholders, automatic responsive srcset, Obsidian-style `![alt|width]` / `![alt|widthxheight]` sizing, and JSON metadata caching (configurable via markdown_exit.image_options)",
        ],
        category: "feature",
      },
      {
        date: "7.16",
        cn: [
          "修复偏好弹窗步进按钮的聚焦环以直角溢出容器圆角边框的问题：两端按钮补上与容器对齐的圆角，聚焦环与悬停背景现在沿圆角绘制",
          "偏好弹窗的四个下拉框补充 id 属性，消除浏览器「表单控件缺少 id/name」的提示",
        ],
        en: [
          "Fix the preferences popup stepper buttons' focus ring overflowing the container's rounded border with square corners: the outer buttons now carry matching corner radii, so the focus ring and hover background follow the curve",
          'Give the four selects in the preferences popup id attributes, silencing the browser\'s "form field should have an id or name" warning',
        ],
        category: "fix",
      },
      {
        date: "7.13",
        cn: ["导航栏偏好设置图标更换为 Type（文字排版）字形，更贴合弹窗内容"],
        en: ["Swap the navbar preferences icon for the Type glyph, better matching the popup's typography focus"],
        category: "uiux",
      },
      {
        date: "7.13",
        cn: [
          "文章宽度偏好现在同样作用于归档/标签页：列表列宽跟随收窄/加宽档位，左侧年份侧栏定位同步跟随（原先硬编码 50em）",
          "导航栏重排：偏好设置与搜索移入常驻动作区，移动端不再折叠进 burger 菜单、一步可达；移动端 burger 移到左侧顶替 logo，右侧仅保留偏好与搜索两个图标；外部链接仍在 burger 菜单内展示，桌面端布局不变",
        ],
        en: [
          "The article width preference now also applies to archive/tag pages: the list column follows the narrow/wide steps, and the year rail tracks it as well (previously hardcoded to 50em)",
          "Navbar rework: preferences and search move into an always-visible actions area, reachable in one tap on mobile instead of being folded into the burger menu; on mobile the burger replaces the logo on the left, leaving only the two action icons on the right; external links stay inside the burger menu, and the desktop layout is unchanged",
        ],
        category: "uiux",
      },
      {
        date: "7.13",
        cn: ["拆分偏好设置样式：导航栏快捷弹窗的样式移入常驻的 default.css，preferences.css 仅保留 /preferences 独立页样式且只在该页面加载；弹窗打开时不再懒加载 CSS，空闲预热列表同步移除该样式表"],
        en: [
          "Split the preferences styles: the navbar quick popup styles move into the always-loaded default.css, while preferences.css keeps only the standalone /preferences page styles and is loaded on that page only; opening the popup no longer lazy-loads CSS, and the stylesheet is dropped from the idle prewarm list",
        ],
        category: "refactor",
      },
      {
        date: "7.13",
        cn: ["设置页 Typography 区块调整：字重移到字号下方；自定义字体区块常驻显示（移除折叠开关）；移除 Apply 按钮，输入框失焦或按 Enter 后自动应用自定义字体"],
        en: [
          "Tweak the Typography section of the settings page: the weight row moves below the size row; the custom fonts block is always visible (the collapse toggle is removed); the Apply button is gone — custom fonts now apply automatically when an input loses focus or on Enter",
        ],
        category: "uiux",
      },
      {
        date: "7.12",
        cn: [
          "归档页标签弹窗重设计为沉浸式「幕帘」下拉：点击标题后 hero 区域保持原位，标签列表从其下方展开至视口底部、逐个上浮浮现，无卡片底色，直接浮于模糊淡出的文章列表之上（导航栏与页脚同步模糊），hero 标题染上强调色、分隔线在幕帘打开期间隐藏。浏览器不支持 CSS 锚点定位时回退为原先的居中弹窗",
          "弹窗头部精简为一行小字（标签栏目名 + 文章统计）；关闭按钮改为 hero 右侧的裸 × 符号，仅在幕帘打开时浮现",
          "归档列表行重新加回发布日期：以等宽小字显示在标题前，长标题换行时以悬挂缩进对齐标题文字；悬浮预览中的日期保持不变",
        ],
        en: [
          "Redesign the archive tag picker as an immersive curtain dropdown: clicking the title keeps the hero in place while the tag list floats in below it down to the bottom of the viewport with a staggered rise-in, with no card surface, directly over the blurred, faded post list (navbar and footer blur along with it); the hero title picks up the accent color and the hero divider is hidden while the curtain is open. Browsers without CSS anchor positioning fall back to the previous centered dialog",
          "Slim down the picker header to a single small-print row (topics label + post stats); the close control becomes a bare × at the hero's right edge, shown only while the curtain is open",
          "Bring the publish date back to archive list rows, shown in small mono type before the title, with a hanging indent so wrapped title lines stay aligned; the date in the hover preview is unchanged",
        ],
        category: "uiux",
      },
      {
        date: "7.12",
        cn: [
          "精简归档页 DOM 层级：h1 直接作为 hero（移除 header.archive-hero 与 h1 包裹层）、移除 .archive-stack 包裹层、season 分组的 header 包裹层与 .timeline 容器、条目内的 .archive-item__row 包裹层，以及年份标记内的 span；标签弹窗与年份侧栏结构不变",
          "如有依赖 .archive-stack / .timeline / .archive-item__row / .archive-era__year / .archive-hero__heading 的自定义样式，请迁移到 .archive-page / .archive-group / .archive-item / .archive-era / .archive-hero",
        ],
        en: [
          "Flatten the archive page DOM: the h1 is now the hero itself (dropping the header.archive-hero and h1 wrappers), and the .archive-stack wrapper, the season group's header wrapper and .timeline container, the per-item .archive-item__row wrapper, and the span inside the year marker are all removed; the tag picker popup and year rail markup are unchanged",
          "Custom styles targeting .archive-stack / .timeline / .archive-item__row / .archive-era__year / .archive-hero__heading should migrate to .archive-page / .archive-group / .archive-item / .archive-era / .archive-hero",
        ],
        category: "refactor",
      },
      {
        date: "7.12",
        cn: ["归档页标签弹窗新增 All Posts 入口（含总文章数），可从任意标签/年份归档一键回到全部文章", "归档列表行简化为仅标题；发布日期移入悬浮预览弹层，取代原先的 N° 00x 序号，显示在阅读时长左侧"],
        en: [
          "Add an All Posts entry (with total post count) to the archive tag picker popup, allowing a one-click return to the full archive from any tag or year view",
          "Archive list rows are simplified to the title only; the publish date moves into the hover preview popup, replacing the previous N° 00x running index to the left of the read time",
        ],
        category: "uiux",
      },
      {
        date: "7.10",
        cn: ["修复脚注悬浮预览在正文两端被截断的问题：hover 时 JS 测量并水平钳制 tooltip，使其始终位于正文可视区域内"],
        en: ["Fix footnote hover previews being clipped near the edges of the article body: the tooltip is now measured on hover and horizontally clamped to stay within the content area"],
        category: "fix",
      },
      {
        date: "7.09",
        cn: [
          "偏好设置入口重构为 Obsidian Web Clipper 风格的快捷弹窗：字号 / 文章宽度 / 行高三组 stepper、主题模式 / 配色方案 / 字体 / 语言四个下拉，以及进入完整设置页的 Settings 按钮；桌面端悬浮于导航栏右下、无遮罩且不锁定滚动，可实时对照正文查看排版效果，移动端呈现为底部面板",
          "新增文章宽度设置：五档栏宽（42em–64em）仅作用于文章页正文列，偏好持久化于 localStorage 并由首屏内联脚本即时生效",
          "语言切换移入快捷弹窗（下拉列出全部语言，缺少翻译的条目置灰不可选），并移除 navbar 的语言切换图标",
          "完整设置迁移至独立页面 /preferences/（含 en 路由与 hreflang）：保留主题模式预览卡、浅色/深色方案、字号、行高滑杆、字重、自定义字体 CSS 与实时预览，并新增文章宽度档位；弹窗中字体行的设置图标可直达 Typography 区块",
        ],
        en: [
          "Rebuild the preferences entry as an Obsidian Web Clipper style quick popup: three steppers (font size / article width / line height), four icon selects (theme mode / color palette / typeface / language), and a Settings button leading to the full settings page; on desktop it floats below the navbar with no backdrop or scroll lock so typography changes can be compared against the article in real time, while on mobile it becomes a bottom sheet",
          "Add an article width preference: five column widths (42em–64em) that only affect the article column, persisted in localStorage and applied by the inline boot script before first paint",
          "Move language switching into the quick popup (a select listing every language, with untranslated entries disabled) and remove the navbar language icon",
          "Move the full settings to a standalone /preferences/ page (with an en route and hreflang links): it keeps the theme mode preview cards, light/dark schemes, font size, line-height slider, weight, custom web font CSS, and the live preview, and gains the article width control; the font-row settings icon in the popup deep-links to the Typography section",
        ],
        category: "feature",
      },
      {
        date: "7.09",
        cn: [
          "精简页面 DOM 层级：移除 section.section 与 div.card 两个包裹层，文章链路由 section > .main-content > .card > article.card-content > .content 精简为 .main-content > article.article > .content；封面与评论/文章信息弹层改为 article 的兄弟节点，视觉布局保持不变",
          "如有依赖 .section / .card / .card-content 类名的自定义样式，请迁移到 .main-content / .article",
        ],
        en: [
          "Flatten the page DOM: remove the section.section and div.card wrappers, reducing the article chain from section > .main-content > .card > article.card-content > .content to .main-content > article.article > .content; the cover and the comment/article-info popovers become siblings of the article element, with no visual change",
          "Custom styles targeting the .section / .card / .card-content class names should migrate to .main-content / .article",
        ],
        category: "refactor",
      },
      {
        date: "7.09",
        cn: [
          "脚注引用悬浮预览：鼠标悬停正文中的脚注角标时，原地弹出脚注原文（保留链接与格式）；内容由构建期 markdown-it 插件（include/hexo/mdit/footnote-tooltip.js）内嵌进 HTML，纯 CSS 显示，运行时零 JS",
          "预览仅在具备 hover 的精确指针设备上启用，触屏仍保持点击跳转到页底脚注的原有行为",
        ],
        en: [
          "Footnote hover previews: hovering a footnote marker in the article body pops up the footnote's content in place (links and formatting preserved); the content is embedded into the HTML at build time by a markdown-it plugin (include/hexo/mdit/footnote-tooltip.js) and shown with pure CSS — zero runtime JS",
          "Previews are enabled only on hover-capable fine-pointer devices; on touch screens tapping a marker still jumps to the footnote at the bottom of the page as before",
        ],
        category: "feature",
      },
      {
        date: "7.08",
        cn: [
          "Markdown 渲染引擎从 markdown-exit 迁移到 markdown-it-ts：保持 markdown-it 插件生态与 renderAsync 异步渲染接口，解析性能进一步提升",
          "将 markdown-exit-ratex 插件内联到主题 include/hexo/mdit/ratex.js，并直接调用捆绑的 RaTeX 平台二进制渲染 SVG 公式，移除对外部插件包的依赖",
        ],
        en: [
          "Migrate the Markdown rendering engine from markdown-exit to markdown-it-ts: keeps the markdown-it plugin ecosystem and the renderAsync async rendering interface while further improving parse performance",
          "Inline the markdown-exit-ratex plugin into the theme's include/hexo/mdit/ratex.js and spawn the bundled RaTeX platform binary directly for SVG math, removing the external plugin package dependency",
        ],
        category: "refactor",
      },
      {
        date: "6.18",
        cn: [
          "新增 Sunny 浅色主题（归入浅色配色方案）：提供温暖的米色基础配色，并叠加受 dany.works 启发的氛围——金色阳光光晕与全屏 multiply 视频光影",
          "Sunny 视频光影静音播放，并在首屏内联启动；仅在 Sunny 模式下创建视频层与预加载媒体，避免影响其他主题性能",
          "视频光影为来自 Wikimedia Commons 的 CC BY-SA 素材，已转码压缩，署名见 source/media/CREDITS.md",
        ],
        en: [
          "Add a Sunny light theme (grouped under the light color scheme): a warm cream base palette layered with a dany.works-inspired atmosphere — a golden sun glow and a full-screen multiply-blended video texture",
          "The Sunny video texture plays silently and boots inline on first paint; the video layer and media preload are created only in Sunny mode to avoid impacting other themes",
          "The video texture is CC BY-SA media from Wikimedia Commons, transcoded and compressed; attribution lives in source/media/CREDITS.md",
        ],
        category: "feature",
      },
      {
        date: "6.15",
        cn: ["完善归档弹窗的弹出逻辑判定规则，弹窗展示时，页面底层所有背景元素统一施加模糊处理。"],
        en: [
          "Improve the judgment rules for the display logic of the archive popup, and uniformly apply blur processing to all underlying background elements of the page once the popup is rendered.",
        ],
        category: "feature",
      },
      {
        date: "6.14",
        cn: [
          "新增 image-group 自定义组件，用横向样片墙展示多张不同比例图片：每张图等高、宽度按自然比例变化，object-fit: contain 保证不裁剪，并通过固定组件高度避免图片加载推动后续内容产生 CLS",
          "组件支持 height / gap / label 属性、原生横向滚动、左右按钮和 hover/focus caption，适合不需要轮播顺序但需要集中展示同组照片的文章场景",
          "image-group 新增 wide 属性：可让组件在较宽视口突破文章正文栏宽，居中扩展到更接近视口的宽度；默认限制为 min(72rem, 100vw - 2rem)，避免横向溢出",
        ],
        en: [
          "Add an image-group custom element for mixed-ratio image sets: images share one visual height while their widths follow natural ratios, object-fit: contain prevents cropping, and the fixed component height avoids image-loading CLS for following content",
          "Support height / gap / label attributes, native horizontal scrolling, arrow buttons, and hover/focus captions for posts that need a grouped photo presentation rather than sequential carousel navigation",
          "Add a wide attribute to image-group so it can break out of the article column on wider viewports and center itself at a more viewport-like width; the default cap is min(72rem, 100vw - 2rem) to avoid horizontal overflow",
        ],
        category: "Feat",
      },
      {
        date: "6.11",
        cn: [
          "Accordion 从自定义元素改为 CSS-only 可选组件：删除 source/js/components/accordion.js，新增 /css/optional/accordion.css；内容直接使用原生 <details name> / <summary> 获得互斥展开，不再需要加载 JS",
          "保留原有视觉与纯 CSS 展开动画：用 summary::before 渲染加号图标，details[open] 驱动旋转，::details-content + interpolate-size 处理展开/收起动画，并通过 prefers-reduced-motion 关闭动效",
          "Accordion 结构测试改为覆盖原生 details 写法，同时保留 markdown-exit 对未缩进列表的边界约束验证",
        ],
        en: [
          "Convert Accordion from a custom element to a CSS-only optional component: delete source/js/components/accordion.js and add /css/optional/accordion.css. Content now uses native <details name> / <summary> for exclusive expansion without loading JavaScript",
          "Keep the existing visual treatment and CSS-only animation: render the plus icon with summary::before, rotate it from details[open], animate expansion with ::details-content + interpolate-size, and disable motion through prefers-reduced-motion",
          "Update Accordion structure tests to cover the native details markup while preserving markdown-exit boundary coverage for unindented lists",
        ],
        category: "refactor",
      },
      {
        date: "6.08",
        cn: [
          "偏好设置页去掉与整体视觉不搭的左侧 sidebar，并移除顶部 Appearance / Typography tabs；设置内容改为连续的 Appearance 与 Typography section，减少导航和初始化代码",
          "主题配置区不再为每个配色方案展示一张代码预览卡，改为 Light 与 Dark 两张预览卡；每张卡展示当前 scheme 的 palette 色块，并通过紧凑下拉菜单切换具体 scheme",
          "隐藏偏好设置页与 popup 内部滚动条，并进一步压平偏好设置视觉层级：移除 section/card 的多层装饰、冗余说明文案、预览卡图标和 Light / Dark 卡片标题；自定义字体帮助也从 popover 改为内联说明",
          "排版预览文案改为叶芝《当你老了》的中英文片段，预览内容更适合作为字体效果样张",
          "页面顶部新增返回上一页链接；全站 settings 快捷键从 Ctrl/Cmd+P 改为 Ctrl/Cmd+,",
          "进入与离开偏好设置页时主动跳过 native view-transition，不再播放主内容淡入淡出；导航栏偏好设置入口改为更简洁的 Lucide settings-2 图标",
          "偏好设置入口改为站内 Popup：不再生成或拉取 preferences.html，点击导航栏图标或按 Ctrl/Cmd+, 时按需加载 preferences.css / preferences.js 并打开弹层；再次触发会关闭弹层",
          "移除文章标题操作区的字体设置按钮，偏好设置只保留导航栏入口与 Ctrl/Cmd+, 快捷键，减少文章页操作噪音",
        ],
        en: [
          "Remove the preferences sidebar and the top-level Appearance / Typography tabs. Settings now render as continuous Appearance and Typography sections, reducing navigation and initialization code",
          "Collapse the seven per-scheme code preview cards into two Light and Dark preview cards. Each card now shows palette swatches for the current scheme, with a compact select for changing the concrete scheme",
          "Hide scrollbars in the preferences page and popup, then further flatten the preferences hierarchy by removing layered section/card decoration, redundant helper copy, preview-card icons, and Light / Dark card headings. Custom-font help now renders inline instead of using a popover",
          "Replace the typography preview copy with localized excerpts from Yeats' When You Are Old so the sample reads more naturally as a type specimen",
          "Add a back link at the top of the page and change the global settings shortcut from Ctrl/Cmd+P to Ctrl/Cmd+,",
          "Actively skip native view-transitions when entering or leaving preferences so the main-content fade no longer plays, and replace the navbar preferences entry with a cleaner Lucide settings-2 icon",
          "Turn the preferences entry into an in-page popup: preferences.html is no longer generated or fetched, and clicking the navbar icon or pressing Ctrl/Cmd+, loads preferences.css / preferences.js on demand before opening the popup. Triggering it again closes the popup",
          "Remove the article title-bar font settings button, leaving preferences accessible through the navbar entry and Ctrl/Cmd+, shortcut so article controls stay quieter",
        ],
        category: "Style",
      },
      {
        date: "6.07",
        cn: [
          "新增本地化 /preferences.html 偏好设置页：主题设置从 navbar 的临时 popover 迁移为完整页面，支持 System / Light / Dark 模式，并可分别选择浅色与深色配色方案；旧的 themePreference 字符串存储会自动兼容为新的 mode + light + dark 结构",
          "文章字体设置从文章页弹层迁移到偏好设置页，保留字号、行高、字体类型、字重、自定义网页字体与预览；文章工具栏的字体按钮改为跳转偏好设置页，同时移除旧 theme selector 组件、脚本与文章字体弹层绑定代码",
        ],
        en: [
          "Add localized /preferences.html pages: theme settings move from the navbar popover to a full preference page, with System / Light / Dark modes and separate light/dark color-scheme choices. Existing string-based themePreference values are normalized into the new mode + light + dark structure",
          "Move article typography settings from the article popover to the preference page, preserving size, line height, typeface, weight, custom web fonts, and preview. The article toolbar font action now links to preferences, while the old theme selector component/script and article font-popover bindings are removed",
        ],
        category: "Feat",
      },
      {
        date: "6.06",
        cn: ["修复浏览器后退 / 前进时 navbar 偶发 FOUC：navbar 不再注册独立的 native View Transition name，避免历史导航恢复时显示过期的导航栏快照；页面过渡仍只保留正文区域淡入淡出"],
        en: [
          "Fix intermittent navbar FOUC during browser back / forward navigation: the navbar no longer registers a separate native View Transition name, preventing stale navbar snapshots during history restores while keeping the main content fade transition intact",
        ],
        category: "fix",
      },
      {
        date: "6.04",
        cn: [
          "归档页接管主题索引：tag generator 不再额外生成 /tags/ 索引页，删除独立的 tags.jsx / tags.css，head.jsx 也不再加载 tags.css；主题入口改为 archive-hero 右侧的 # 数量按钮，打开轻量 popover 列出当前语言下有文章的 tag，并在 tag 页标记当前项",
          "重做 archive-hero：eyebrow 只保留文章数量，移除 Archive / Tag 文案、分隔点和罗马数字水印；标题与元信息改为极简双列布局，移动端自然堆叠，底部只保留一条安静的细分隔线",
        ],
        en: [
          "Let the archive page absorb the tag index: the tag generator no longer emits a separate /tags/ index, the standalone tags.jsx / tags.css are removed, and head.jsx stops loading tags.css. The topic entry is now a compact # count button in archive-hero, opening a lightweight popover of tags with posts in the current language and marking the active tag page",
          "Refine archive-hero: the eyebrow now only carries the entry count, with Archive / Tag copy, dot separator, and the Roman numeral watermark removed. The title and meta use a minimal two-column layout that stacks cleanly on mobile, with one quiet bottom rule",
        ],
        category: "uiux",
      },
      {
        date: "6.04",
        cn: [
          "新增本地化 /status.html：status generator 为每种语言输出状态页，展示文章总数与 busuanzi PV / UV；新增 status.css 与中英翻译，head.jsx 仅在状态页加载这份样式",
          "页脚作者链接改为进入对应语言的 status.html，Swup 导航时同步刷新 .footer-author 的 href，避免跨语言导航后仍指向旧语言状态页",
        ],
        en: [
          "Add localized /status.html pages: the status generator emits one status page per language, showing total posts plus busuanzi PV / UV metrics. Add status.css and bilingual strings, with head.jsx loading that stylesheet only on status pages",
          "Turn the footer author mark into a link to the matching-language status.html, and refresh .footer-author href during Swup navigation so cross-language visits do not keep pointing at the previous language status page",
        ],
        category: "Feat",
      },
      {
        date: "6.04",
        cn: [
          "修复文章 popover 点击穿透：字体设置、评论和文章信息 popover 都增加透明 backdrop button，:popover-open 改为覆盖整个视口并把实际面板放在上层；点击面板外会关闭 popover，不再落到下方文章链接或按钮上",
          "同步调整弹层尺寸与背景：面板主体负责宽度、圆角、阴影和滚动，评论 / 字体设置弹层在桌面保持原有宽度约束，移动端仍限制在视口内",
        ],
        en: [
          "Fix article popover click-through: font settings, comments, and article info popovers now include a transparent backdrop button, while :popover-open covers the viewport and places the real panel above it. Clicking outside the panel closes the popover instead of hitting article links or buttons underneath",
          "Tighten popover sizing and surface treatment at the same time: the panel body now owns width, radius, shadow, and scrolling; comment / font-settings panels keep their desktop width constraints while remaining viewport-bounded on mobile",
        ],
        category: "fix",
      },
      {
        date: "5.30",
        cn: [
          "image-carousel 限高：轮播图高度不再超过视口的 80%。对竖图（portrait），改为限制 .stage 的 max-width（= 宽高比 × max-height）并居中，而非直接裁剪或加黑边——宽度收窄、高度封顶但宽高比保持不变。在 _resolveRatio 解析出的宽高比基础上额外算出数值比并写入 --carousel-max-width；上限可用 --carousel-max-height CSS 变量覆盖（默认 80vh）",
        ],
        en: [
          "Cap image-carousel height at 80% of the viewport. For portrait images, constrain the stage's max-width (= aspect ratio × max-height) and center it rather than cropping or letterboxing — the width narrows and the height is capped while the aspect ratio stays intact. _resolveRatio now also derives a numeric ratio and writes --carousel-max-width; override the cap via the --carousel-max-height CSS variable (default 80vh)",
        ],
        category: "uiux",
      },
      {
        date: "5.30",
        cn: [
          "修复搜索框未搜索时底部边框重叠：把输入框与结果之间的分隔线从 .searchbox-input-container 常驻的 border-bottom 改为 .searchbox-body:not(:empty) 的 border-top，仅在有结果时出现——此前结果区为空（含初始未搜索状态及零结果搜索）时，输入容器的 border-bottom 会与 .searchbox-container 自身的圆角底边框叠在一起、并撞进圆角形成双线",
        ],
        en: [
          "Fix the doubled bottom border on the search box before searching: move the input/results divider from a permanent border-bottom on .searchbox-input-container to a border-top on .searchbox-body:not(:empty) so it only appears when there are results — previously, when the results body was empty (the initial pre-search state and zero-result searches) the input container's border-bottom stacked onto .searchbox-container's own rounded bottom border and ran into the corners, forming a double line",
        ],
        category: "fix",
      },
      {
        date: "5.29",
        cn: [
          "归档页文章预览弹层从 JS 改为纯 CSS 实现：删除 source/js/components/archive-popup.js（337 行）、head.jsx 中的条件 &lt;script&gt; 与 main.js 的 __gnixInitArchivePopup 调用；不再由 JS 创建并复用单个 body 级节点，改为每个 .archive-item 在模板（article_media.jsx）内内联自己的 popup",
          "显隐与开关延迟改由 :hover / :focus-within + transition-delay 承担（开 180ms / 关 140ms，对应原 HOVER_DELAY / CLOSE_DELAY）；弹层 display:none 时保持摘要不进入布局与无障碍树（沿用原 &lt;template&gt; 的懒加载特性），靠 @starting-style + transition display allow-discrete 实现淡入",
          "定位改用 CSS 锚点定位（anchor-name + anchor-scope 让每个弹层绑定到各自的 item，position-try-fallbacks 自动翻转）：≥1280px 优先放右侧，否则放下方，空间不足时翻到上方——取代原 JS 的视口测量、右/下/上选择与滚动/缩放重定位逻辑",
          '序号 N° 001 改用 CSS 计数器（counter-increment + @counter-style { pad: 3 "0" }），accent 配色直接继承 --archive-accent；阅读时长的分隔符与 "read" 后缀由伪元素生成、大写交给 text-transform',
          "移除 .archive-group 的 content-visibility:auto / contain-intrinsic-size：其 paint 容器会裁剪溢出到组外的弹层，style 容器会把计数器按组重置——计数器改在 .archive-stack 上 reset 以保证跨组连续编号",
          "锚点定位不可用的浏览器（如 Firefox）通过 @supports 直接隐藏弹层（fail closed），归档列表本身不受影响",
        ],
        en: [
          "Reimplement the archive post-preview popup in pure CSS: delete source/js/components/archive-popup.js (337 lines), its conditional &lt;script&gt; in head.jsx, and the __gnixInitArchivePopup call in main.js. Instead of JS creating and reusing one body-level node, each .archive-item now inlines its own popup in the template (article_media.jsx)",
          "Drive show/hide and open/close delays with :hover / :focus-within + transition-delay (180ms open / 140ms close, the former HOVER_DELAY / CLOSE_DELAY). The popup stays display:none when closed so the excerpt never enters layout or the a11y tree (the old &lt;template&gt; laziness), with @starting-style + transition display allow-discrete handling the fade-in",
          "Position via CSS anchor positioning (anchor-name + anchor-scope bind each popup to its own item; position-try-fallbacks flips automatically): prefer the right of the item at ≥1280px, else below, flipping above when space is tight — replacing the JS viewport measuring, right/below/above selection, and scroll/resize repositioning",
          'Render the "N° 001" index with a CSS counter (counter-increment + @counter-style { pad: 3 "0" }) and inherit the accent straight from --archive-accent; the read-time separator and " read" suffix come from pseudo-elements, with uppercasing left to text-transform',
          "Drop content-visibility:auto / contain-intrinsic-size from .archive-group: its paint containment clipped popups that overflow the group and its style containment reset the counter per group — the counter now resets on .archive-stack for continuous cross-group numbering",
          "Browsers without anchor positioning (e.g. Firefox) hide the popup via @supports (fail closed); the archive listing itself is unaffected",
        ],
        category: "refactor",
      },
      {
        date: "5.28",
        cn: [
          "h2 标题改为 flex 布局：移除原本的整行 border-bottom，改为从标题文字垂直中点向右延伸一条虚线（1px dashed var(--surface0)），编号（counter）从文字左侧移到虚线最右端，与文字保持在同一基线高度",
        ],
        en: [
          "Restyle h2 as a flex container: drop the full-width border-bottom and instead extend a 1px dashed line (var(--surface0)) from the vertical midpoint of the heading text out to the right, with the counter number moved from the left of the text to the far end of the dashed line, vertically aligned with the text",
        ],
        category: "uiux",
      },
      {
        date: "5.26",
        cn: [
          '语言切换按钮在当前文章无对应翻译时直接渲染为禁用 &lt;button disabled&gt;，悬浮显示"该文章暂无 X 翻译"提示；移除原本的"点击 → 弹 toast"交互（涉及全局 capture 阶段 click 监听器、showSiteToast 函数及 .site-toast 样式），改由原生 title tooltip + disabled 状态承担反馈',
        ],
        en: [
          'When the current article has no translation, render the language switch as a disabled &lt;button&gt; whose native title tooltip says "this article has no X translation"; remove the previous click → toast flow (the global capture-phase click listener, showSiteToast helper, and .site-toast styles) in favor of native title tooltip + disabled state',
        ],
        category: "refactor",
      },
      {
        date: "5.26",
        cn: [
          "拆分 default.css：把内容渲染样式（.content 及其后代、表格、blockquote、task-list、medium-zoom、heimu）、文章元数据（标题/meta-bar/字体设置 popover/comment popover/info popover/语言切换 popover）、.cover-image、TOC 浮动按钮与 #toc 全部迁出到新建的 source/css/article.css；head.jsx 仅在 isArticleLike（post + page）时加载 article.css，归档/标签索引等页面不再拉取这部分样式",
          "default.css 从 2404 行减到 991 行，只保留主题色变量、字体 @font-face、reset、navbar、theme selector、footer、searchbox 和 :popover-open 基础样式（搜索框 + 主题选择器分支），属于站点级骨架",
          "把 :popover-open 的 .toc-body 和 .article-popover 分支随 TOC / 文章 popover 一起迁到 article.css，避免无 TOC 的页面解析这部分嵌套规则",
        ],
        en: [
          "Split default.css: move content rendering styles (.content and descendants, tables, blockquote, task-list, medium-zoom, heimu), article metadata (title / meta-bar / font-settings popover / comment popover / info popover / language-switch popover), .cover-image, the floating TOC button and #toc into a new source/css/article.css; head.jsx only loads article.css when isArticleLike (post + page), so archive / tag-index pages no longer pull those styles",
          "default.css shrinks from 2404 to 991 lines, retaining only theme color variables, font @font-face, reset, navbar, theme selector, footer, searchbox, and the :popover-open base (searchbox + theme-selector branches) — the site-level scaffolding",
          "Move the .toc-body and .article-popover branches of :popover-open into article.css alongside the TOC and article popovers, so pages without TOC do not parse those nested rules",
        ],
        category: "Perf",
      },
      {
        date: "5.26",
        cn: [
          "自托管 Swup：把 swup、@swup/head-plugin、@swup/scripts-plugin 用 esbuild 打包为 source/js/host/swup/swup-bundle.js（26KB minified），不再从 unpkg.com 拉取，国内访问稳定；新增 npm 脚本 build:swup 用于升级时重新打包",
          '主入口 main.js 改为 ES module：直接 import 本地 swup 实例并 swup.hooks.on("page:view", initPage)，移除原本为绕过 module/classic script 时序问题而保留的 window.swup 同步检查 + gnix:swup-ready CustomEvent 双保险逻辑；decrypt.js 同步简化',
          "移除 swup.js 中冗余的全局 click 拦截器：swup 内部 link delegation 已处理导航期间的重复点击，外层补丁无需保留",
        ],
        en: [
          "Self-host Swup: bundle swup, @swup/head-plugin, and @swup/scripts-plugin into source/js/host/swup/swup-bundle.js (26KB minified) via esbuild instead of fetching from unpkg.com, giving stable access from mainland China; add npm script build:swup to regenerate the bundle when upgrading",
          'Convert main.js to an ES module: directly import the local swup instance and call swup.hooks.on("page:view", initPage); drop the window.swup synchronous check + gnix:swup-ready CustomEvent dual-binding pattern that previously worked around module/classic script ordering. decrypt.js is simplified the same way',
          "Remove the redundant global click interceptor from swup.js: swup's own link delegation already handles repeated clicks during in-flight navigations, so the outer guard is dead weight",
        ],
        category: "refactor",
      },
      {
        date: "5.26",
        cn: [
          "在 head.jsx 按页面类型条件渲染页面级资源：archive.css 与 archive-popup.js 仅在 archive / tag 页面输出，tags.css 仅在 tags 索引页输出；callout_blocks.css 与 shiki.css 仅在 post 或 page（about、links 等）页面输出",
          "移除 data-page-head 约定与对应的 after_render:html 正则后处理（include/hexo/filter.js），改由 Inferno 原生条件渲染实现；Swup head-plugin 在跨页导航时自动加载新增资源",
          "Swup head-plugin 改回 persistTags: true：旧 head 中已有的脚本/样式不在导航时被移除，避免对 outerHTML 精确匹配判定有差异时把脚本重新 appendChild 触发再次执行（曾导致 medium-zoom 多 instance 互相打架）；副作用是长会话会累积访问过的页面类型用过的资源，但首屏仍是按需加载",
          "archive-popup.js 在文件末尾自调用 initArchivePopup()：Swup head-plugin 动态注入脚本时是异步加载的，会晚于 page:view，导致 main.js 在脚本就绪前就调用 window.__gnixInitArchivePopup 而 no-op；自调用保证脚本一就绪就绑定到当前页面",
          "归档生成器 include/hexo/generator/archive.js 移除 redirectTo：i18n 启用且默认语言带前缀（如 /zh-CN/）时，直接把默认语言的归档内容写到站点根 /index.html，不再用 meta-refresh 跳转",
        ],
        en: [
          "Conditionally render page-level assets in head.jsx by page type: archive.css and archive-popup.js only on archive / tag pages, tags.css only on the tags index page; callout_blocks.css and shiki.css only on posts and pages (about, links, etc.)",
          "Drop the data-page-head convention and its after_render:html regex post-processing (include/hexo/filter.js) in favor of native Inferno conditional rendering; Swup head-plugin adds new assets on navigation",
          "Set Swup head-plugin persistTags: true: scripts and styles already in the current head are kept across navigations rather than removed and re-appended, avoiding the case where any outerHTML mismatch caused the script to be re-executed (which made medium-zoom spin up duplicate instances that fought over click handlers). Tradeoff is asset accumulation over a long session, but the first-paint is still on-demand",
          "Self-invoke initArchivePopup() at the bottom of archive-popup.js: when Swup head-plugin injects the script dynamically it loads asynchronously and resolves after page:view, so main.js calls window.__gnixInitArchivePopup before the script is ready and silently no-ops; the self-invocation ensures the popup binds to the current page as soon as the script lands",
          "Drop redirectTo from include/hexo/generator/archive.js: when i18n is enabled and the default language has a non-empty prefix (e.g. /zh-CN/), emit the default language archive content directly at /index.html instead of a meta-refresh redirect",
        ],
        category: "Perf",
      },
      {
        date: "5.25",
        cn: [
          "废弃归档与标签页的分页功能：archive_generator 与 tag_generator 现在为每种语言各生成一份完整列表，移除 hexo-pagination 依赖以及 per_page / pagination_dir 相关配置",
          "不再生成 /archives/ 页面（与首页内容完全一致），首页即归档列表；旧的 /archives/ 链接将 404",
          "移除 archive_generator 的 yearly / monthly / daily 按时间分组聚合页生成逻辑，对应配置项已废弃可从站点 _config 中删除",
        ],
        en: [
          "Drop pagination from archive and tag pages: archive_generator and tag_generator now emit a single full listing per language; hexo-pagination dependency and per_page / pagination_dir options are gone",
          "Stop emitting /archives/ (it duplicated the home page); the home page itself is the archive listing — existing /archives/ links will 404",
          "Remove archive_generator yearly / monthly / daily time-bucketed pages; the corresponding config keys are deprecated and can be removed from site _config",
        ],
        category: "refactor",
      },
      {
        date: "5.24",
        cn: ["修复 x-tree 嵌套在非活动 x-tab 中时子项不可见的问题：移除初始 max-height 测量（在 display:none 的父级中 scrollHeight 恒为 0，导致树永久折叠），改由 toggleNode 在展开/折叠时按需测量"],
        en: [
          "Fix x-tree children being invisible when nested inside an inactive x-tab: drop the initial max-height measurement (scrollHeight is 0 under a display:none ancestor, leaving the tree permanently collapsed) and rely on toggleNode to measure on demand",
        ],
        category: "fix",
      },
      {
        date: "5.24",
        cn: [
          "搜索框整体视觉重设计：玻璃质感容器（backdrop-blur）+ 统一圆角；section header 极简化；post item 用 surface 背景代替文字色跳变作为 hover/active 反馈，active 增加左侧高亮条；tag 结果改为内联 pill 排列",
          "修复搜索高亮：搜索 he 在 apache 中现在显示完整 apache 并高亮 he（原本只显示 he）；文章/页面标题也参与高亮；解码 content.json 中的 HTML 实体，例如 UI&#x2F;UX 正确显示为 UI/UX",
        ],
        en: [
          "Redesign searchbox: glass container with backdrop-blur and unified border-radius; minimal section labels; surface-based hover/active feedback on post items with a left accent bar for the active item; tag results render as inline pills",
          "Fix search highlight: searching `he` against `apache` now shows the full `apache` with `he` highlighted (previously only `he` was shown); post/page titles are also highlighted; HTML entities pre-encoded in content.json are decoded so e.g. UI&#x2F;UX renders correctly as UI/UX",
        ],
        category: "uiux",
      },
      {
        date: "5.24",
        cn: ["合并 layout/search/insight.jsx 到 layout/common/search.jsx：insight 是唯一搜索插件，移除多余的 dispatcher 层"],
        en: ["Merge layout/search/insight.jsx into layout/common/search.jsx: insight is the only search plugin; remove the dispatcher indirection"],
        category: "refactor",
      },
      {
        date: "5.23",
        cn: ["将变更日志提取为 x-changelog 自定义组件，数据与渲染逻辑单一来源，支持中英双语 lang 属性切换"],
        en: ["Extract changelog into an x-changelog custom component with single-source data and bilingual lang attribute switching"],
        category: "refactor",
      },
      {
        date: "5.23",
        cn: ["移除文章弹窗（字体设置、文章信息、评论）的标题栏"],
        en: ["Remove popover headers from article font settings, article info, and comment popovers"],
        category: "uiux",
      },
      {
        date: "5.22",
        cn: ["重构 i18n：改用 `__{lang}.md` 文件后缀作为多语言文章约定，简化目录结构与查找逻辑"],
        en: ["Refactor i18n: switch to `__{lang}.md` filename suffix convention for multi-language posts, simplifying directory layout and lookup logic"],
        category: "refactor",
      },
      {
        date: "5.20 - 5.22",
        cn: ["将首页合并进归档页，归档列表支持 hover 预览弹窗；清理重复样式与残留代码"],
        en: ["Merge home page into archive; archive list now supports a hover preview popup; clean up duplicate styles and stale code"],
        category: "Feat",
      },
      {
        date: "5.18",
        cn: [
          "将 hexo-generator-sitemap 移植到主题内部（include/hexo/sitemap.js），用模板字符串和内置简易 glob 匹配替换 nunjucks 和 micromatch 依赖；保留原插件的 hexo.config.sitemap 配置 schema，可直接卸载外部插件",
        ],
        en: [
          "Port hexo-generator-sitemap into the theme (include/hexo/sitemap.js), replacing nunjucks and micromatch with template literals and an inline glob matcher; preserves the upstream hexo.config.sitemap schema so the external plugin can be removed without site config changes",
        ],
        category: "refactor",
      },
      {
        date: "5.18",
        cn: [
          "将 markdown-it-obsidian-callouts 移植到主题作为默认插件（位于 include/hexo/obsidian-callouts.js），支持 [!note] 等 Obsidian/GitHub 风格 callouts 与 ad-* admonitions 语法",
          "修复 callout 标题中包含 inline code 时因 shiki 异步渲染而输出 [object Promise] 的问题；admonition body 同步改为 render 阶段异步渲染，使内嵌的代码块也能正常高亮",
          "优化 callout_blocks.css：清理无用 CSS 变量、修正 details[close] 错误选择器、仅对可折叠 callout 启用 cursor:pointer 与 hover、隐藏原生 summary marker；支持通过 admonition color: header 自定义单个 callout 颜色",
        ],
        en: [
          "Port markdown-it-obsidian-callouts into the theme as a default plugin (at include/hexo/obsidian-callouts.js), supporting [!note]-style Obsidian/GitHub callouts and ad-* admonition syntax",
          "Fix [object Promise] output when callout titles contain inline code (shiki async rendering); admonition bodies now also render asynchronously at render-time so nested fenced code blocks highlight correctly",
          "Optimize callout_blocks.css: drop dead CSS variables, fix the bogus details[close] selector, gate cursor:pointer and hover behind &lt;details&gt;, hide the native summary marker; support per-callout color override via admonition color: header",
        ],
        category: "Feat",
      },
      {
        date: "5.8",
        cn: ["支持中英文切换，集成markdown-exit作为md渲染器，在构建时为表格包裹figure.wrapper", "移除 @mdit/tabs，改用 x-tabs 自定义组件"],
        en: [
          "Add Chinese/English language switching, integrate markdown-exit as the Markdown renderer, wrap tables with figure.wrapper during build",
          "Remove @mdit/tabs, replace with x-tabs custom component",
        ],
        category: "Feat",
      },
      {
        date: "5.7",
        cn: [
          "将 article-info-popover 从 article.jsx 提取为独立的 article_info.jsx 组件",
          "替换 Markdown 源文件和评论图标为新的 SVG",
          "当评论弹窗存在时通过 requestIdleCallback 预加载 Twikoo JS，使评论点击时渲染更快",
        ],
        en: [
          "Extract article-info-popover from article.jsx into a standalone article_info.jsx component",
          "Replace markdown source and comment icons with new SVGs",
          "Preload Twikoo JS via requestIdleCallback when comment popover exists so comments render faster on click",
        ],
        category: "refactor",
      },
      {
        date: "5.7",
        cn: [
          "新增 md_generator：对于无密码文章，读取源 .md 文件，前置 UTF-8 BOM 以便浏览器原生渲染，并通过 Readable.from(buffer) 将其与生成的 HTML 一起输出；在文章头部暴露 rel=alternate text/markdown 链接，并在文章信息弹窗中提供 Markdown 源文件链接",
        ],
        en: [
          "Add md_generator: for non-password posts, read the source .md file, prepend UTF-8 BOM so browsers render it natively, and emit it alongside the generated HTML via Readable.from(buffer). Expose rel=alternate text/markdown in article head and a Markdown source link in the article info popover",
        ],
        category: "Feat",
      },
      {
        date: "5.6",
        cn: [
          "添加边注样式：.content 内的 &lt;aside&gt; 元素渲染为次文本颜色的注释，带细左边框；在 ≥1280px 屏幕上通过负 margin-right 浮动到右页边，与 .content 并列且不占用其宽度，边注顶部与相邻段落顶部对齐；在较小屏幕上回退为段落下方的流式块",
          "集成 hexo-generator-tag/archive/home 索引",
        ],
        en: [
          "Add side note style: &lt;aside&gt; elements inside .content render as subtext-colored notes with a thin left rule; on screens >= 1280px they float into the right margin via negative margin-right so they sit beside .content without taking width from it, and the aside top aligns with the adjacent paragraph top; on smaller screens they fall back to an in-flow block below the paragraph",
          "Integrate hexo-generator-tag/archive/home index",
        ],
        category: "Feat",
      },
      {
        date: "5.5",
        cn: [
          "重构 image-carousel：从第一张图片自动推导宽高比（通过缓存的 light-DOM &lt;img&gt; 就绪时获取，否则使用分离的 Image() 探测），替代硬编码 3/2——显式 ratio 属性仍优先；将 next/prev/dot/keyboard/touch 入口统一为单个 _userNav 辅助函数以重置自动播放时钟；将 chevron SVG 和魔数（默认间隔、滑动阈值、回退比例）提取为模块级常量；监听 ratio 属性变化",
          "重写 text-image-section：放弃包装 div，改用 &lt;figure&gt; 作为宿主元素的直接子元素，使用 display:flow-root 包含浮动并隔离父块级格式化上下文布局（例如避免引用块左边框在移动端渗入图片区域），保留用户内容为直接子元素而非重新序列化 innerHTML",
        ],
        en: [
          "Refactor image-carousel: auto-derive aspect ratio from the first image (via cached light-DOM &lt;img&gt; when ready, otherwise a detached Image() probe) instead of hardcoding 3/2 — explicit ratio attribute still wins; consolidate next/prev/dot/keyboard/touch entry points through a single _userNav helper that resets the autoplay clock; extract chevron SVGs and magic numbers (default interval, swipe threshold, fallback ratio) to module-scope constants; observe ratio attribute changes",
          "Rewrite text-image-section: drop wrapper divs in favor of &lt;figure&gt; as a direct child of the host element, use display:flow-root to contain floats and isolate the layout from parent block formatting (e.g. blockquote left borders bleeding into the image area on mobile), preserve user content as direct children instead of re-serializing innerHTML",
        ],
        category: "refactor",
      },
      {
        date: "5.5",
        cn: [
          "字体设置重置按钮现在能从 default.css 读取原始 --font-* 值，即使用户已通过内联样式覆盖，方法是临时剥离内联覆盖再读取计算样式",
          "放弃字体设置弹窗内的 i18n（显示设置、自定义字体、应用/重置等）——UI 固定为英文；从 languages/en.yml 和 zh-CN.yml 中移除未使用的键",
          "字体设置重置按钮现在用默认 CSS 变量值（如 --font-serif）填充输入框，使用户可以从默认值查看和编辑，而非空字段",
          "将 --article-font-family 应用于浮动目录并在移动端缩小目录字体，使标题在小屏幕上舒适显示",
          "在 x-chat shadow DOM 内添加 .chat-heading 样式，使聊天消息可使用非 h2/h3 标题而不污染文章目录",
          "重新设计 x-chat：极简网格布局，头像+标题在第 1 行，气泡在第 2 行；移动端气泡下移至标题下方的全宽行，避免头像占用水平空间；优化气泡内的排版、滚动条、代码/键盘/列表样式",
        ],
        en: [
          "Font settings reset button now reads the original --font-* values from default.css even after the user has overridden them inline, by temporarily stripping the inline overrides while reading the computed style",
          "Drop i18n inside the font settings popover (Display Settings, Custom Fonts, Apply/Reset, etc.) — UI is fixed in English; remove unused keys from languages/en.yml and zh-CN.yml",
          "Font settings reset button now fills inputs with the default CSS variable values (e.g. --font-serif) so users can see and edit from the defaults instead of empty fields",
          "Apply --article-font-family to floating TOC and shrink TOC font sizes on mobile so headings fit comfortably on small screens",
          "Add .chat-heading style inside x-chat shadow DOM so chat messages can use a non-h2/h3 heading that does not pollute the article TOC",
          "Redesign x-chat: minimalist grid layout with avatar+header on row 1 and bubble on row 2; on mobile the bubble drops to a full-width row below the header so avatar no longer eats horizontal space; refined typography, scrollbar, code/kbd/list styles inside bubbles",
        ],
        category: "uiux",
      },
      {
        date: "5.4",
        cn: ['对非关键 CSS（标注、zeoseven 字体）使用 media="print" 技巧替代 preload+swap，消除浏览器"preload 未使用"警告'],
        en: ['Replace preload+swap with media="print" trick for non-critical CSS (callouts, zeoseven fonts) to eliminate "preload not used" browser warnings'],
        category: "Perf",
      },
      {
        date: "5.4",
        cn: ["通过读取 hexo.config 修复 Atom 订阅源缺失 title、subtitle 和 author 字段"],
        en: ["Fix Atom feed missing title, subtitle, and author fields by reading from hexo.config"],
        category: "fix",
      },
      {
        date: "5.3",
        cn: ["在自定义字体设置中添加等宽字体输入框", "允许自定义 CSS URL 文本框垂直调整大小", "为自定义字体表单字段添加 name 属性"],
        en: ["Add monospace font input to custom font settings", "Allow vertical resizing of custom CSS URL textarea", "Add name attributes to custom font form fields"],
        category: "fix",
      },
      {
        date: "5.2",
        cn: ["在每次页面加载时初始化文章排版属性并在 html 元素上设置默认值", "为桌面端粘性导航栏添加半透明模糊效果"],
        en: ["Initialize article typography attributes on every page load and seed defaults on the html element", "Add translucent blur treatment to the desktop sticky navbar"],
        category: "fix",
      },
      {
        date: "5.1",
        cn: ["聚合 Busuanzi 页面 PV/UV，覆盖干净 URL、尾部斜杠和 index.html 变体", "改进 Open Graph 和 Twitter Card 元数据，使用规范化描述、绝对去重图片、区域设置、文章标签以及图片 alt/type 字段"],
        en: [
          "Aggregate Busuanzi page PV/UV across clean URL, trailing slash, and index.html variants",
          "Improve Open Graph and Twitter Card metadata with normalized descriptions, absolute deduped images, locale, article tags, and image alt/type fields",
        ],
        category: "Feat",
      },
      {
        date: "4.28",
        cn: ["重新设计标签和归档页面，使用新衬线字体"],
        en: ["Redesign tags and archive page, use new serif font"],
        category: "uiux",
      },
      {
        date: "4.26 4.27",
        cn: ["添加文章操作弹窗（字体设置、信息和评论）", "将许可详情移入文章信息", "使用 CSS 变量作为文章排版预设", "优化弹窗样式、焦点状态和操作图标", "调整移动端卡片和评论弹窗布局"],
        en: [
          "Add article action popovers for font settings, info, and comments",
          "Move license details into article info",
          "Use CSS variables for article typography presets",
          "Polish popover styling, focus states, and action icons",
          "Tune mobile card and comment popover layout",
        ],
        category: "uiux",
      },
      {
        date: "4.24",
        cn: ['重新设计文章布局：标题移至元数据下方，标签移至页脚，添加"阅读更多"链接，支持摘要'],
        en: ["Redesign article layout: move title below metadata, move tags to footer, add Read More link, support excerpts"],
        category: "uiux",
      },
      {
        date: "4.22",
        cn: ["重新排序字体栈并调整排版"],
        en: ["Reorder font stack and adjust typography"],
        category: "refactor",
      },
      {
        date: "4.17",
        cn: ["在订阅源中移除加密文章", "为图片显示 figcaption"],
        en: ["Remove encrypted post in feed", "Display figcaption for images"],
        category: "Feat",
      },
      {
        date: "4.16",
        cn: ["移除部分边框"],
        en: ["Remove some border"],
        category: "uiux",
      },
      {
        date: "4.12",
        cn: ["使用 feedsmith 添加 RSS/Atom 订阅源生成和自动发现"],
        en: ["Add RSS/Atom feed generation with autodiscovery using feedsmith"],
        category: "Feat",
      },
      {
        date: "4.8",
        cn: ["在聊天组件中隐藏滚动条，支持跨浏览器兼容"],
        en: ["Hide scrollbar in chat component with cross-browser compatibility"],
        category: "fix",
      },
      {
        date: "4.8",
        cn: ["为 hexo 服务器添加热重载脚本，任何源文件变更时自动重载"],
        en: ["Add hot reload script for hexo server, auto reload on any source file change"],
        category: "Feat",
      },
      {
        date: "4.8",
        cn: ["修复鼠标悬停在 owo-body 上时背景色意外变为透明的问题"],
        en: ["The background color unexpectedly becomes transparent when hovering over owo-body"],
        category: "fix",
      },
      {
        date: "3.14",
        cn: ["将 CDN 托管的 Swup UMD 脚本替换为 bun 打包的模块，单个 27KB 包"],
        en: ["Replace CDN-hosted Swup UMD scripts with bun-bundled module, single 27KB bundle"],
        category: "refactor",
      },
      {
        date: "3.7",
        cn: ["修复 Twikoo 评论在 SPA 导航中不加载的问题，通过 loadScriptOnce/loadCSSOnce 按需加载 JS/CSS 资源"],
        en: ["Fix Twikoo comment not loading on SPA navigation, load JS/CSS assets on demand via loadScriptOnce/loadCSSOnce"],
        category: "fix",
      },
      {
        date: "3.7",
        cn: ["提取 loadCSSOnce 辅助函数，在 mermaid 和 twikoo 中复用"],
        en: ["Extract loadCSSOnce helper, reuse across mermaid and twikoo"],
        category: "refactor",
      },
      {
        date: "3.6",
        cn: ["在加载时预计算小写搜索字段，提升转义常量以消除每次调用分配"],
        en: ["Precompute lowercase search fields at load time, hoist escape constants to eliminate per-call allocations"],
        category: "Perf",
      },
      {
        date: "3.6",
        cn: ["将手动 Swup page:view 钩子替换为 data-swup-reload-script 属性"],
        en: ["Replace manual Swup page:view hooks with data-swup-reload-script attribute"],
        category: "refactor",
      },
      {
        date: "3.6",
        cn: ["将覆盖层（主题选择器、搜索框、目录）迁移到原生 Popover API", "改进无障碍性：为搜索和主题选择器添加 ARIA 属性，Tab 导航和焦点恢复"],
        en: ["Migrate overlays (theme selector, searchbox, TOC) to native Popover API", "Improve a11y: add ARIA attributes to search and theme selector, Tab nav & focus restoration"],
        category: "refactor",
      },
      {
        date: "3.4",
        cn: ["Swup：避免不必要的脚本重载"],
        en: ["Swup: Avoid unnecessary script reloading"],
        category: "fix",
      },
      {
        date: "3.4",
        cn: ["移除 JS 属性，使 minify-html 能将 HTML 压缩为单行"],
        en: ["Remove the JS attribute so minify-html could compress HTML into a single line"],
        category: "refactor",
      },
      {
        date: "3.4",
        cn: ["在 oklch 颜色空间中使用 color-mix 生成颜色"],
        en: ["Use color-mix in oklch color space to generate colors"],
        category: "refactor",
      },
      {
        date: "2.25",
        cn: ["添加 image-carousel 自定义元素，支持导航、自动播放和触摸滑动"],
        en: ["Add image-carousel custom element with navigation, autoplay and touch swipe support"],
        category: "Feat",
      },
      {
        date: "2.25",
        cn: ["添加切换目录的快捷键，提升键盘可访问性"],
        en: ["Add shortcut to toggle TOC for keyboard accessibility"],
        category: "Feat",
      },
      {
        date: "2.25",
        cn: ["将 text-image-section 迁移到浮动布局，将 image-width 重命名为 width，reverse 重命名为 left"],
        en: ["Migrate text-image-section to float layout, rename image-width to width, reverse to left"],
        category: "refactor",
      },
      {
        date: "2.19",
        cn: ["添加 text-image-section 自定义元素组件"],
        en: ["Add text-image-section custom element component"],
        category: "Feat",
      },
      {
        date: "2.19",
        cn: ["统一目录样式，将 SVG 替换为汉堡菜单按钮"],
        en: ["Unified TOC styling, replace SVG with hamburger menu button"],
        category: "refactor",
      },
      {
        date: "2.14",
        cn: ["在归档页面添加面包屑组件"],
        en: ["Add Breadcrumb components in archive page"],
        category: "uiux",
      },
      {
        date: "2.8",
        cn: ["Twikoo 初始化错误"],
        en: ["Twikoo init bug"],
        category: "fix",
      },
      {
        date: "2.7",
        cn: ["添加堆叠卡片展示主题", "调整任务列表内边距"],
        en: ["Add stacked-card to display themes", "tweak task-list padding"],
        category: "uiux",
      },
      {
        date: "2.2",
        cn: ["改进链接样式，添加正文文本颜色，更新元数据分隔符"],
        en: ["Improve link styling, add body text color, update meta separators"],
        category: "uiux",
      },
      {
        date: "2.1",
        cn: ["使用新 Marquee 卡片重写 ABOUT 页面，删除 now 页面"],
        en: ["Rewrite ABOUT page with new Marquee card, delete now page"],
        category: "Feat",
      },
      {
        date: "1.29",
        cn: ["添加 rose pine 主题"],
        en: ["Add rose pine theme"],
        category: "Feat",
      },
      {
        date: "1.16",
        cn: ["导航栏使用 mingcute 图标", "Logo 使用 homemade-apple 字体"],
        en: ["Use mingcute icons for navbar", "Use homemade-apple font for logo"],
        category: "uiux",
      },
      {
        date: "1.12",
        cn: ["使用 Swup 替换 Pjax 进行页面过渡"],
        en: ["Replace Pjax with Swup for page transitions"],
        category: "refactor",
      },
      {
        date: "1.1",
        cn: ["为文章所有标题级别添加锚点", "重构归档页面，按年份和季节组织"],
        en: ["Add anchors to all heading levels in articles", "Refactor archive page, organize by year and season"],
        category: "refactor",
      },
    ],
  },
  {
    year: 2025,
    items: [
      {
        date: "1.31",
        cn: ["为 Hexo 博客适配 Obsidian 语法，添加 Obsidian 语法支持"],
        en: ["Adapt Obsidian syntax for Hexo blog, add Obsidian syntax support"],
        category: "Feat",
      },
      {
        date: "2.12",
        cn: ["复制 hexo-shiki 插件代码并发布到 npm，默认使用 Maple Mono 字体 + Catppuccin Mocha 主题"],
        en: ["Copy hexo-shiki plugin code and publish to npm, default to Maple Mono font + Catppuccin Mocha theme"],
        category: "Feat",
      },
      {
        date: "2.17",
        cn: ["基于 Catppuccino Mocha 主题调整深色模式颜色"],
        en: ["Adjust Dark Mode colors based on Catppuccino Mocha theme"],
        category: "refactor",
      },
      {
        date: "2.22",
        cn: ["切换到 Medium Zoom 进行页内图片预览"],
        en: ["Switch to Medium Zoom for in-page image preview"],
        category: "Feat",
      },
      {
        date: "5.24",
        cn: ["为 Live2D 模型添加深色模式切换；调整标注样式"],
        en: ["Add dark mode switching for live2d model; tweak callout styles"],
        category: "Feat",
      },
      {
        date: "6.1",
        cn: ["重构 hexo-shiki-highlight，添加交通灯装饰"],
        en: ["Refactor hexo-shiki-highlight, add Traffic Light decoration"],
        category: "refactor",
      },
      {
        date: "6.2",
        cn: ["优化表格和引用样式"],
        en: ["Optimize table and quote styles"],
        category: "uiux",
      },
      {
        date: "6.20",
        cn: ["为更多组件适配 Catppuccin 浅色/深色主题，更改浅色主题背景，更新标签样式，添加悬停效果"],
        en: ["Adapt more components to Catppuccin light/dark theme, change light theme background, update tag styles, add hover effects"],
        category: "uiux",
      },
      {
        date: "6.21",
        cn: ["通过 git 子模块分离主题和博客文章，实现独立源码控制"],
        en: ["Separate theme and blog posts via git submodule for independent source control"],
        category: "other",
      },
      {
        date: "6.28",
        cn: ["添加 hexo-shiki-highlight 功能，支持浅色/深色主题", "重构 obsidian-callout，支持浅色/深色主题"],
        en: ["Add hexo-shiki-highlight Feat, support light/dark theme", "Refactor obsidian-callout, support light/dark theme"],
        category: "Feat",
      },
      {
        date: "6.29",
        cn: [
          "开发 hexo-mermaid-diagram 插件，在右下角添加 GitHub 式控制面板，仅在使用 mermaid 时嵌入 iframe",
          "优化字体大小，使用 FontTools 进行字体子集化，移除繁体中文，保留拉丁文和常用简体中文",
          "尝试 EdgeOne CDN（认证要求过多，短暂试用后切回 Cloudflare）",
        ],
        en: [
          "Develop hexo-mermaid-diagram plugin, add GitHub-like control panel in bottom right, only embed iframe when mermaid is used",
          "Optimize font size, use FontTools for font subsetting, remove Traditional Chinese, keep Latin and common Simplified Chinese",
          "Try EdgeOne CDN (too many authentication requirements, switched back to Cloudflare after brief trial)",
        ],
        category: "Feat",
      },
      {
        date: "7.2",
        cn: ["将对象存储从 Cloudflare R2 迁移到 Bitiful S4"],
        en: ["Migrate object storage from Cloudflare R2 to Bitiful S4"],
        category: "Perf",
      },
      {
        date: "8.9",
        cn: ["从导航栏移除 /GALLERY，通过 Vercel 部署 exif-photo-blog 到 photos.vluv.space", "整理 /ABOUT 和 NOW 内容"],
        en: ["Remove /GALLERY from Navigation Bar, deploy exif-photo-blog to photos.vluv.space via Vercel", "Organize /ABOUT and NOW content"],
        category: "uiux",
      },
      {
        date: "8.10",
        cn: ["使用 Google 字体 Noto Sans，中文字体项目 Maple Mono NF CN"],
        en: ["Use Google Font for Noto Sans, Chinese Webfont Project for Maple Mono NF CN"],
        category: "Feat",
      },
      {
        date: "9.2",
        cn: ["添加 ICP 备案，为国内图片设置 CDN"],
        en: ["Add ICP filing, set up domestic CDN for images"],
        category: "Feat",
      },
      {
        date: "9.6",
        cn: ["博客封面和文章图片支持渐进加载"],
        en: ["Blog cover and post images support progressive loading"],
        category: "Perf",
      },
      {
        date: "9.8",
        cn: ["设置国内和国际 CDN 分流（EdgeOne CDN + Bitiful）"],
        en: ["Set up domestic and international CDN splitting (EdgeOne CDN + Bitiful)"],
        category: "Perf",
      },
      {
        date: "9.9",
        cn: ["为 CDN 分流自托管部分 npm 包，优化国内加载速度"],
        en: ["Self-host some npm packages for CDN splitting, optimize domestic loading speed"],
        category: "Perf",
      },
      {
        date: "9.11",
        cn: ["使用 Busuanzi 替代 vercount 进行访客统计，优化加载速度"],
        en: ["Use Busuanzi instead of vercount for visitor counting, optimize loading speed"],
        category: "Perf",
      },
      {
        date: "10.10",
        cn: ["精简 bulma CSS 框架，优化页面性能"],
        en: ["Streamline bulma CSS framework, optimize page Perf"],
        category: "Perf",
      },
      {
        date: "10.21",
        cn: ["移动端 UX 优化，隐藏小部件"],
        en: ["Mobile UX optimization, hide widgets"],
        category: "uiux",
      },
      {
        date: "11.16",
        cn: ["添加颜色主题切换，支持 Catppuccin、Tokyo Night 等", "优化页脚和面包屑 UI", "优化标注和 Twikoo UI", "更新 hexo-shiki-highlight，支持多主题"],
        en: [
          "Add color theme switching, support Catppuccin, Tokyo Night, etc.",
          "Optimize Footer and Breadcrumb UI",
          "Optimize Callout and twikoo UI",
          "Update hexo-shiki-highlight, support multi-theme",
        ],
        category: "uiux",
      },
      {
        date: "11.21",
        cn: ["使用 markdown-it-mathjax3-pro 插件进行服务端数学渲染", "开发 markdown-it-inline-code 插件实现行内代码高亮"],
        en: ["Use markdown-it-mathjax3-pro plugin for server-side math rendering", "Develop markdown-it-inline-code plugin for inline code highlighting"],
        category: "Feat",
      },
      {
        date: "11.30",
        cn: ["使用纯文本重新设计 Logo", "响应式导航栏设计，移动端显示 logo 和 navbar-burger"],
        en: ["Redesign logo using plain text", "Responsive navbar design, show logo & navbar-burger on mobile"],
        category: "uiux",
      },
      {
        date: "12.08",
        cn: ["切换到 markdown-exit 渲染引擎", "使用 &lt;code&gt;@mdit/tabs&lt;/code&gt; 替代 Hexo 自定义标签"],
        en: ["Switch to markdown-exit rendering engine", "Use &lt;code&gt;@mdit/tabs&lt;/code&gt; instead of Hexo Custom Tag"],
        category: "refactor",
      },
      {
        date: "12.13",
        cn: ["使用 biome 进行代码检查和格式化"],
        en: ["Use biome for linting and formatting"],
        category: "refactor",
      },
      {
        date: "12.18",
        cn: ["优化搜索框 UIUX 和性能", "使用 esbuild 和 @minify-html/node 进行资源压缩"],
        en: ["Optimize Search Box UIUX & Perf", "Use esbuild and @minify-html/node for asset compression"],
        category: "uiux",
      },
      {
        date: "12.21",
        cn: ["编写并使用 markdown-exit-mermaid 插件进行 mermaid 渲染"],
        en: ["Write and use markdown-exit-mermaid plugin for mermaid rendering"],
        category: "Feat",
      },
    ],
  },
  {
    year: 2024,
    items: [
      {
        date: "1.3",
        cn: ["切换到 Hexo 框架 + Icarus 主题（HTML 繁琐，懒得学 Vue/React），迁移部分文章"],
        en: ["Switch to Hexo framework + Icarus theme (HTML is tedious, too lazy to learn vue/react), migrate some articles"],
        category: "Feat",
      },
      {
        date: "1.13",
        cn: ["添加 Gallery 页面"],
        en: ["Add Gallery Page"],
        category: "Feat",
      },
      {
        date: "1.15",
        cn: ["尝试 gittalk 和 utterances，最终选择 Twikoo 作为评论系统"],
        en: ["Try gittalk and utterances, finally choose Twikoo as comment system"],
        category: "Feat",
      },
      {
        date: "3.12",
        cn: ["在阿里云购买 &lt;code&gt;jvav.love&lt;/code&gt; 域名一年，费用为个位数", '使用 ZOHO 设置企业邮箱并向计算机网络老师发送邮件（用于"五个一工程"项目作业）'],
        en: [
          "Buy &lt;code&gt;jvav.love&lt;/code&gt; domain for one year on Alibaba Cloud, cost is single digit.",
          'Use ZOHO to set up enterprise email and send email to computer network teacher (for "五个一工程" project assignment)',
        ],
        category: "other",
      },
      {
        date: "4.26",
        cn: ["使用 Hexo-Blog-Encrypt 插件为部分文章设置密码"],
        en: ["Use Hexo-Blog-Encrypt plugin to set passwords for some articles"],
        category: "Feat",
      },
      {
        date: "6.14",
        cn: ["添加 Vercel 部署，为文章图片设置圆角"],
        en: ["Add Vercel deployment, set rounded corners for post images"],
        category: "Feat",
      },
      {
        date: "6.15",
        cn: ["添加 Onedrive 页面"],
        en: ["Add Onedrive Page"],
        category: "Feat",
      },
      {
        date: "7.25",
        cn: ["添加 Asoul Live2D 模型，好可爱"],
        en: ["Add Asoul Live2d model, so cute"],
        category: "Feat",
      },
      {
        date: "9.14",
        cn: ["移除 git deployer，切换到命令行 git push 配合 GitHub Action 部署"],
        en: ["Remove git deployer, switch to command line git push with GitHub action for deployment"],
        category: "refactor",
      },
      {
        date: "9.16",
        cn: ["部署到 Cloudflare Pages"],
        en: ["Deploy to Cloudflare Pages"],
        category: "Feat",
      },
      {
        date: "9.23",
        cn: ["在 namesilo 购买 vluv.space 域名；添加友链页面"],
        en: ["Buy vluv.space domain on namesilo; add friend links page"],
        category: "Feat",
      },
      {
        date: "9.28",
        cn: ["使用 lazyload、gulp、instant page 等方案优化性能"],
        en: ["Use lazyload, gulp, instant page and other solutions to optimize Perf"],
        category: "Perf",
      },
      {
        date: "9.30",
        cn: ["将 Twikoo 部署迁移到 Azure 服务器，1h1g 勉强够用"],
        en: ["Move twikoo deployment to Azure server, 1h1g is barely sufficient"],
        category: "Perf",
      },
      {
        date: "10.1",
        cn: ["将代码渲染从 highlight.js 切换到 shiki"],
        en: ["Switch code rendering from highlight.js to shiki"],
        category: "Feat",
      },
      {
        date: "10.9",
        cn: ["添加 Clarity"],
        en: ["Add Clarity"],
        category: "Feat",
      },
      {
        date: "10.12",
        cn: ["在 About 页面添加时间线"],
        en: ["Add Time Line to About Page"],
        category: "Feat",
      },
      {
        date: "11.15",
        cn: ["使用 Cloudflare R2 Storage 进行对象存储，将包管理器切换到 bun"],
        en: ["Use Cloudflare R2 Storage for object storage, switch package manager to bun"],
        category: "Perf",
      },
      {
        date: "11.29",
        cn: ["切换到 Font Awesome 6 图标包"],
        en: ["Switch to Font Awesome 6 icon pack"],
        category: "Feat",
      },
      {
        date: "12.2",
        cn: ["使用 Excalidraw 绘制 Logo 和 Icon"],
        en: ["Draw Logo & Icon with Excalidraw"],
        category: "other",
      },
    ],
  },
  {
    year: 2023,
    items: [
      {
        date: "7.15",
        cn: ["创建个人网站首页，部署到 GitHub Page；基于 html+js+css"],
        en: ["Create personal website Homepage, deploy to GitHub Page; based on html+js+css"],
        category: "Feat",
      },
      {
        date: "7.17",
        cn: ["设置背景音乐"],
        en: ["Set background music"],
        category: "Feat",
      },
      {
        date: "8.16",
        cn: ["使用纯 html+css 编写时间线组件；记录初中到大一的事件；添加 404.html"],
        en: ["Write timeline component with pure html+css; record events from middle school to freshman year; add 404.html"],
        category: "Feat",
      },
    ],
  },
];

// The same release notes are rendered by Hexo and by the standalone component.
if (typeof module !== "undefined") module.exports = CHANGELOG_DATA;
if (typeof window !== "undefined") window.__CHANGELOG_DATA__ = CHANGELOG_DATA;
