# CleanRoute Website

A Chrome extension that filters website navigation blocking unwanted third-party redirects while keeping your whitelisted sites fully accessible. Lightweight, declarative, and configurable from a popup UI.

---

> **⚠️ Please Read Before Using** ⚠️
>
> This extension is **not fully tested across all websites**. It is primarily built and tested for use cases like watching free anime or other streaming/content sites where aggressive popup ads when clicking on screen, redirect tabs, and ad-virus windows interrupt your experience. If you've ever been watching something and suddenly click screen and had 3 sketchy tabs open themselves that's exactly what this is designed to stop.
>
> **Some sites may break** if they rely on third-party navigation to function (e.g. login redirects, payment pages, OAuth flows). If a site stops working, add it to your **Whitelist** in the popup and it will be allowed through.
>
> Use at your own discretion. This is a personal utility tool, not a production-grade security product. [MIT License](LICENSE)

---

## Features

- **Active/Inactive toggle** - enable or disable all filtering instantly
- **Whitelist** - domains you explicitly allow (navigation to and from these is always permitted)
- **Blacklist** - domains you explicitly block (always blocked regardless of other rules)
- **Super Strict Mode** - blocks ALL third-party navigation except whitelisted sites (default-off; default mode allows popular sites automatically)
- **Tab Closer** - closes popup tabs and forced new-tab redirects that bypass `declarativeNetRequest`
- **Default Allow for popular sites** - in normal mode, well-known sites (Google, YouTube, GitHub, etc.) are allowed without manual whitelisting
- **Block Counter** - shows how many popups/redirects were blocked on the current page (resets on navigation)

---

## How It Works

CleanRoute uses the Chrome `declarativeNetRequest` API to apply prioritized rules on `main_frame` requests, and `webNavigation.onCreatedNavigationTarget` to catch popup/new-tab redirects that DNR rules don't cover.

### Rule Priority Table

| Priority | Action  | Condition                                              |
|----------|---------|--------------------------------------------------------|
| 20       | Block   | Domain is in blacklist                                 |
| 15       | Allow   | Domain is in whitelist                                 |
| 12       | Allow   | Domain is in built-in popular sites list (normal mode) |
| 10       | Allow   | First-party request (same domain)                      |
| 9        | Allow   | Initiated from a whitelisted domain                    |
| (implicit) | Block | Third-party, not from a whitelisted initiator          |

In **Super Strict Mode**, the priority-12 popular-sites rule is removed only your whitelist passes.

---

## File Structure

```
cleanroute/
├── manifest.json       # Extension manifest (MV3)
├── background.js       # Service worker: DNR rules + tab closer + block counter
├── popup.html          # Settings UI + block counter display
└── popup.js            # Popup logic (whitelist/blacklist management + counter)
```

---

## Installation (Developer Mode)

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the `cleanroute/` folder
5. The CleanRoute icon will appear in your toolbar

---

## Usage

Click the CleanRoute toolbar icon to open settings.

- **Toggle switch** (top-right of popup) - turns the extension on or off
- **Super Strict toggle** - switches between normal mode (popular sites allowed by default) and strict mode (whitelist-only)
- **Whitelist** - add domains you want to always allow (e.g. `claude.ai`, `github.com`)
- **Blacklist** - add domains you want to always block (e.g. `spam-site.com`)
- **Block Counter** - at the bottom of the popup, shows how many popups/redirects were blocked on the current tab (resets when you navigate to a new URL)

Domains can be entered with or without `https://` or `www.` - they are cleaned automatically.

> **Note:** In normal mode, a built-in list of popular domains (Google, YouTube, GitHub, Reddit, etc.) are allowed automatically. If you want to visit a site that is being blocked, simply add it to your whitelist. Switch to Super Strict mode to block everything not on your personal whitelist.

---

## Permissions

| Permission                        | Why it's needed                                              |
|-----------------------------------|--------------------------------------------------------------|
| `declarativeNetRequest`           | Apply network request blocking/allowing rules                |
| `declarativeNetRequestFeedback`   | Debug rule matches in development                            |
| `storage`                         | Persist whitelist, blacklist, and settings across sessions   |
| `tabs`                            | Read source tab URL and close unwanted popup tabs            |
| `webNavigation`                   | Detect new tabs opened by redirects or popups                |
| `<all_urls>`                      | Required for DNR rules to apply to all domains               |

---

## Defaults

On first install, the extension starts with:

```js
{
  isActive: true,
  isSuperStrict: false,
  whitelist: ["google.com"],
  blacklist: []
}
```

---

## Changelog

### v1.5
- Added **Super Strict Mode** - whitelist-only navigation, no default-allowed sites
- Added **built-in popular sites list** for normal mode (no need to whitelist Google, YouTube, GitHub, etc.)
- Added **Count Block** how many times a tabs has been blocked from a third-party domain
- Super Strict toggle persisted in `chrome.storage.local`

### v1.4
- Tab Closer: closes popup/new-tab redirects not caught by DNR
- Blacklist support added

### v1.0–1.3
- Initial release with whitelist-only filtering
- Popup UI with add/remove domain controls
- Active/inactive toggle