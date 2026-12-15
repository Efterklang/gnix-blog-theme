const { Component, cacheComponent } = require("../../include/util/common");

const STORAGE_KEY = "gnix:cookie-consent";
const LEGACY_STORAGE_KEY = "cookieconsent_status";

const COOKIE_CONSENT_STYLE = `
.gnix-cookie-consent {
  position: fixed;
  bottom: max(1rem, env(safe-area-inset-bottom));
  left: max(var(--page-margin, 1rem), env(safe-area-inset-left));
  z-index: 140;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 0.875rem;
  max-width: calc(100vw - 2rem);
  padding: 4px 4px 4px 0.875rem;
  border: 0;
  border-radius: 10px;
  background: var(--popup-surface, var(--surface-elevated, var(--base)));
  box-shadow: var(--popup-shadow, var(--shadow-soft));
  color: var(--sub-text-color);
  font: var(--type-ui-font, 0.8125rem/1.4 var(--font-sans-serif));
  opacity: 0;
  transform: translate3d(0, 8px, 0) scale(0.985);
  transition: opacity 200ms var(--ease-out, ease-out), transform 220ms var(--ease-out, ease-out);
}

.gnix-cookie-consent.is-visible {
  opacity: 1;
  transform: translate3d(0, 0, 0) scale(1);
}

.gnix-cookie-consent.is-hiding {
  opacity: 0;
  transform: translate3d(0, 4px, 0) scale(0.985);
  pointer-events: none;
  transition-duration: 150ms;
}

.gnix-cookie-consent.is-static {
  position: static;
  width: fit-content;
  margin: 1rem auto;
}

.gnix-cookie-consent__message {
  margin: 0;
  min-width: 0;
  line-height: 1.4;
}

.gnix-cookie-consent__link {
  color: var(--sub-text-color);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.2em;
  text-decoration-color: color-mix(in oklab, var(--title-text-color) 32%, transparent);
  transition: color 140ms ease, text-decoration-color 140ms ease;
}

.gnix-cookie-consent__link:hover,
.gnix-cookie-consent__link:focus-visible {
  color: var(--title-text-color);
  text-decoration-color: var(--title-text-color);
}

.gnix-cookie-consent__link:focus-visible {
  outline: var(--focus-ring, 1px solid var(--title-text-color));
  outline-offset: 3px;
  border-radius: 2px;
}

.gnix-cookie-consent__button {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2rem;
  padding: 0 0.75rem;
  border: 0;
  border-radius: 6px;
  background: var(--title-text-color);
  color: var(--base);
  cursor: pointer;
  font: var(--font-weight-medium, 500) var(--type-ui-size, 0.8125rem)/1 var(--font-sans-serif);
  transition: opacity 120ms ease, transform 120ms var(--ease-out, ease-out);
}

.gnix-cookie-consent__button:active { transform: scale(0.96); }
.gnix-cookie-consent__button:focus-visible { outline: var(--focus-ring, 1px solid var(--title-text-color)); outline-offset: 2px; }

@media (hover: hover) and (pointer: fine) {
  .gnix-cookie-consent__button:hover { opacity: 0.88; }
}

@media (pointer: coarse) {
  .gnix-cookie-consent__button {
    min-height: 2.375rem;
    padding: 0 0.9rem;
  }
}

@media (max-width: 640px) {
  .gnix-cookie-consent {
    left: max(1rem, env(safe-area-inset-left));
    right: max(1rem, env(safe-area-inset-right));
    justify-content: space-between;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gnix-cookie-consent,
  .gnix-cookie-consent__link,
  .gnix-cookie-consent__button {
    transition: none;
    transform: none;
  }
}
`;

function stringifyScriptData(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

class CookieConsent extends Component {
  render() {
    const { head } = this.props;

    if (head) {
      return <style id="gnix-cookie-consent-style" dangerouslySetInnerHTML={{ __html: COOKIE_CONSENT_STYLE }} />;
    }

    const options = {
      storageKey: STORAGE_KEY,
      legacyStorageKey: LEGACY_STORAGE_KEY,
      policyLink: this.props.policyLink,
      isStatic: this.props.isStatic,
    };

    return (
      <script
        dangerouslySetInnerHTML={{
          __html: `
          (function() {
            var options = ${stringifyScriptData(options)};
            var rootSelector = "[data-gnix-cookie-consent]";

            function readStoredConsent() {
              try {
                var stored = window.localStorage && (localStorage.getItem(options.storageKey) || localStorage.getItem(options.legacyStorageKey));
                if (stored) return stored;
              } catch (_) {}

              var match = document.cookie.match(/(?:^|; )cookieconsent_status=([^;]+)/);
              return match ? decodeURIComponent(match[1]) : "";
            }

            function writeConsent(status) {
              try {
                localStorage.setItem(options.storageKey, status);
                localStorage.setItem(options.legacyStorageKey, status);
              } catch (_) {}

              document.cookie = "cookieconsent_status=" + encodeURIComponent(status) + "; path=/; max-age=31536000; SameSite=Lax";
              window.gnixCookieConsent = { status: status };

              try {
                window.dispatchEvent(new CustomEvent("gnix:cookie-consent", { detail: { status: status } }));
              } catch (_) {}
            }

            function createButton(label, action) {
              var button = document.createElement("button");
              button.type = "button";
              button.className = "gnix-cookie-consent__button";
              button.textContent = label;
              button.setAttribute("data-cookie-consent-action", action);
              return button;
            }

            function closeConsent(root, status) {
              writeConsent(status);
              if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                if (root.parentNode) root.parentNode.removeChild(root);
                return;
              }
              root.classList.remove("is-visible");
              root.classList.add("is-hiding");
              window.setTimeout(function() {
                if (root.parentNode) root.parentNode.removeChild(root);
              }, 170);
            }

            function initCookieConsent() {
              if (readStoredConsent() || document.querySelector(rootSelector)) return;

              var root = document.createElement("aside");
              root.className = "gnix-cookie-consent" + (options.isStatic ? " is-static" : "");
              root.setAttribute("data-gnix-cookie-consent", "");
              root.setAttribute("role", "region");
              root.setAttribute("aria-label", "Cookie notice");

              var message = document.createElement("p");
              message.className = "gnix-cookie-consent__message";
              message.appendChild(document.createTextNode("This site uses cookies."));

              if (options.policyLink) {
                var link = document.createElement("a");
                link.className = "gnix-cookie-consent__link";
                link.href = options.policyLink;
                link.target = "_blank";
                link.rel = "noopener";
                link.textContent = "Learn more";
                message.appendChild(document.createTextNode(" "));
                message.appendChild(link);
              }

              // 还没有禁用 Cookie 的实现，所以只给一个 Accept
              var accept = createButton("Accept", "allow");
              accept.addEventListener("click", function() {
                closeConsent(root, "allow");
              });

              root.appendChild(message);
              root.appendChild(accept);
              document.body.appendChild(root);
              window.requestAnimationFrame(function() {
                root.classList.add("is-visible");
              });
            }

            function runWhenActivated(callback) {
              (window.__gnixPrerender?.runWhenActivated || function(fn) { fn(); })(callback);
            }

            if (document.readyState === "loading") {
              document.addEventListener("DOMContentLoaded", function() {
                runWhenActivated(initCookieConsent);
              }, { once: true });
            } else {
              runWhenActivated(initCookieConsent);
            }
          })();
        `,
        }}
      />
    );
  }
}

CookieConsent.Cacheable = cacheComponent(CookieConsent, "plugin.cookieconsent", (props) => {
  const { head, plugin } = props;

  return {
    head,
    policyLink: plugin.policyLink || "https://www.cookiesandyou.com/",
    isStatic: plugin.static || false,
  };
});

module.exports = CookieConsent;
