# CLAUDE.md

## Rules

1. 完成工作之后，除非明确说明，否则不必运行`bunx hexo gen`等命令进行测试，也不需要编写测试案例，我会自己验证结果。

2. 每次修改 UI（layout、source/css、source/js 中的界面代码）后，必须运行 `bun run lint:ui`，并修复全部 UI Issues 后才能完成任务。多轮修改要逐轮执行，不能只在最后运行。此检查不需要生成全站。
3. UI 只保留标题、真实内容、状态和必要操作。禁止自行添加 intro、eyebrow、kicker、tagline、总结口号、自动保存说明、装饰性面板序号或重复解释控件用途的段落；select 不显示原生箭头或另加装饰箭头。不要通过重命名 class、移动文案或添加豁免规避检查。作者已有的正文、个人简介与会影响操作决定的具体帮助信息保留。

## 外部项目

- `~/Projects/vluv` — 使用本主题的 Hexo 项目，含 `_config.yml` 和 `_config.gnix.yml`。

### 文章

`source/_posts` 是指向 `~/OneDrive/Documents/posts/blog/_posts/` 的软链接，**必须编辑原文件**：

多语言约定：`foo.md`（中文）/ `foo__en.md`（英文）

- 其中`~/OneDrive/Documents/posts/blog/_posts/test_components__en.md` 是组件文档，介绍`./source/js/components/`中各组件的用法

### 关键数据文件

- `source/js/data/changelog-data.js` — 更新日志双语数据，由 `x-changelog` 组件渲染。**有重大更新时可在该文件中记录**
