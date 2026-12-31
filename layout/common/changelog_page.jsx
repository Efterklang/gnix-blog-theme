const { Component } = require("../../include/util/common");
const data = require("../../source/js/data/changelog-data");
const { render, version } = require("../../source/js/components/changelog-template");

module.exports = class extends Component {
  render() {
    const { page, helper } = this.props;
    const lang = String(helper.language_locale(page)).startsWith("zh") ? "cn" : "en";
    return <main class="changelog-page"><x-changelog lang={lang === "cn" ? "zh-CN" : "en"} data-rendered={version} dangerouslySetInnerHTML={{ __html: render(data, lang) }}></x-changelog></main>;
  }
};
