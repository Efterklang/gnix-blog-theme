const { Component } = require("../include/util/common");
const Article = require("./common/article");
const ChangelogPage = require("./common/changelog_page");
const { isChangelogPage } = require("../include/util/changelog");

module.exports = class extends Component {
  render() {
    const { config, page, helper, site } = this.props;

    if (isChangelogPage(page)) return <ChangelogPage page={page} helper={helper} />;

    return <Article config={config} page={page} helper={helper} site={site} index={false} />;
  }
};
