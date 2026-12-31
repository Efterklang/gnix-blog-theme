# CLAUDE.md

## Rules

1. 完成工作之后，除非明确说明，否则不必运行`bunx hexo gen`等命令进行测试，也不需要编写测试案例，我会自己验证结果。
2. UI 只保留标题、真实内容、状态和必要操作。禁止自行添加 intro、eyebrow、kicker、tagline、总结口号、自动保存说明、装饰性面板序号或重复解释控件用途的段落；select 不显示原生箭头或另加装饰箭头。不要通过重命名 class、移动文案或添加豁免规避检查。作者已有的正文、个人简介与会影响操作决定的具体帮助信息保留。

## 外部项目

- `~/Projects/vluv` — 使用本主题的 Hexo 项目，含 `_config.yml` 和 `_config.gnix.yml`。

### 文章

多语言约定：`foo.md`（中文）/ `foo__en.md`（英文）

### 关键数据文件

- `source/js/data/changelog-data.js` — 更新日志双语数据，由 `x-changelog` 组件渲染。**有重大更新时可在该文件中记录**
