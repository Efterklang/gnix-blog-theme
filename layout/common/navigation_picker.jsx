const { Component } = require("../../include/util/common");
const { Icon } = require("../../include/util/lucide");

module.exports = class NavigationPicker extends Component {
  render() {
    const { id, className = "", title, closeLabel = "Close", children, footer } = this.props;
    // Bind synchronously: a native popover can open before the page's lazy
    // module loads, and beforetoggle keeps the trigger's state accurate then.
    const triggerScript = `(function(){var picker=document.getElementById(${JSON.stringify(id)});var triggers=[].slice.call(document.querySelectorAll('[aria-controls]')).filter(function(t){return t.getAttribute('aria-controls')===picker.id;});function sync(open){triggers.forEach(function(t){t.setAttribute('aria-expanded',String(open));});}picker.addEventListener('beforetoggle',function(event){sync(event.newState==='open');});sync(picker.matches(':popover-open'));})();`;
    return (
      <>
      <div id={id} class={`navigation-picker ${className}${footer ? " navigation-picker--actions" : ""}`} popover="auto" role="dialog" aria-label={title}>
        <div class="navigation-picker__body">
          <header class="navigation-picker__head">
            <h2 class="navigation-picker__title">{title}</h2>
            <button type="button" class="navigation-picker__close" popovertarget={id} popovertargetaction="hide" aria-label={closeLabel}>
              <Icon name="x" size={18} />
            </button>
          </header>
          <div class="navigation-picker__content">{children}</div>
          {footer ? <footer class="navigation-picker__footer">{footer}</footer> : null}
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: triggerScript }} />
      </>
    );
  }
};
