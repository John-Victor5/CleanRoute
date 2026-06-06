const defaultSettings = {
  isActive: true,
  isSuperStrict: false,
  whitelist: ["google.com"],
  blacklist: []
};

const POPULAR_SITES = [
  "google.com", "bing.com", "duckduckgo.com", "yahoo.com", "baidu.com",
  "gmail.com", "outlook.com", "calendar.google.com", "drive.google.com",
  "facebook.com", "instagram.com", "twitter.com", "x.com", "linkedin.com",
  "reddit.com", "pinterest.com", "tiktok.com", "snapchat.com",
  "youtube.com", "youtu.be", "netflix.com", "twitch.tv", "vimeo.com",
  "spotify.com", "soundcloud.com",
  "github.com", "gitlab.com", "stackoverflow.com", "npmjs.com",
  "developer.mozilla.org", "developers.google.com",
  "claude.ai", "chat.openai.com", "openai.com", "gemini.google.com",
  "anthropic.com", "copilot.microsoft.com",
  "bbc.com", "cnn.com", "reuters.com", "apnews.com", "nytimes.com",
  "amazon.com", "ebay.com", "paypal.com", "stripe.com",
  "wikipedia.org", "wikimedia.org", "archive.org",
  "cloudflare.com", "vercel.app", "netlify.app",
  "microsoft.com", "apple.com", "support.apple.com"
];

let tabBlockCounts = {};
let lastCommittedUrls = {};

function resetBlockCount(tabId) {
  tabBlockCounts[tabId] = 0;
  console.log(`Block counter reset for tab ${tabId}`);
}

function incrementBlockCount(tabId, reason = "block") {
  if (!tabId || tabId === -1) return;
  if (tabBlockCounts[tabId] === undefined) tabBlockCounts[tabId] = 0;
  tabBlockCounts[tabId]++;
  console.log(`Block count++ for tab ${tabId} (${reason}) → now ${tabBlockCounts[tabId]}`);
}

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function updateDNRRules() {
  const data = await chrome.storage.local.get(defaultSettings);
  const rules = [];
  let ruleId = 1;

  if (data.isActive) {

    // 1. Blacklist block (highest priority)
    if (data.blacklist.length > 0) {
      rules.push({
        id: ruleId++,
        priority: 20,
        action: { type: "block" },
        condition: {
          requestDomains: data.blacklist,
          resourceTypes: ["main_frame"]
        }
      });
    }

    // 2. Whitelist allow
    if (data.whitelist.length > 0) {
      rules.push({
        id: ruleId++,
        priority: 15,
        action: { type: "allow" },
        condition: {
          requestDomains: data.whitelist,
          resourceTypes: ["main_frame"]
        }
      });
    }

    // 3. Popular sites allow (only in normal mode)
    if (!data.isSuperStrict) {
      rules.push({
        id: ruleId++,
        priority: 12,
        action: { type: "allow" },
        condition: {
          requestDomains: POPULAR_SITES,
          resourceTypes: ["main_frame"]
        }
      });
    }

    // 4. First‑party allow (same domain)
    rules.push({
      id: ruleId++,
      priority: 10,
      action: { type: "allow" },
      condition: {
        domainType: "firstParty",
        resourceTypes: ["main_frame"]
      }
    });

    // 5. Allow when initiator is whitelisted
    if (data.whitelist.length > 0) {
      rules.push({
        id: ruleId++,
        priority: 9,
        action: { type: "allow" },
        condition: {
          initiatorDomains: data.whitelist,
          resourceTypes: ["main_frame"]
        }
      });
    }
  }

  const removeRuleIds = Array.from({ length: 10 }, (_, i) => i + 1);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules: rules
  });

  const mode = data.isSuperStrict ? "SUPER STRICT" : "Normal";
  console.log(
    `Rules Updated — Extension: ${data.isActive ? "ACTIVE" : "INACTIVE"} | Mode: ${mode} | Rules: ${rules.length}`
  );
}

chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId !== 0) return;
  const tabId = details.tabId;
  const newUrl = details.url;
  const lastUrl = lastCommittedUrls[tabId];
  if (lastUrl !== newUrl) {
    lastCommittedUrls[tabId] = newUrl;
    resetBlockCount(tabId);
  }
});

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.id) {
    resetBlockCount(tab.id);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  delete tabBlockCounts[tabId];
  delete lastCommittedUrls[tabId];
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "getBlockCount") {
    (async () => {
      try {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          const count = tabBlockCounts[activeTab.id] || 0;
          sendResponse({ count });
        } else {
          sendResponse({ count: 0 });
        }
      } catch (e) {
        sendResponse({ count: 0 });
      }
    })();
    return true;
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(defaultSettings);
  const toSet = {};
  for (const [key, val] of Object.entries(defaultSettings)) {
    if (data[key] === undefined) toSet[key] = val;
  }
  if (Object.keys(toSet).length > 0) {
    await chrome.storage.local.set(toSet);
  }
  await updateDNRRules();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    updateDNRRules();
  }
});

chrome.webNavigation.onCreatedNavigationTarget.addListener(async (details) => {
  const data = await chrome.storage.local.get(defaultSettings);
  if (!data.isActive) return;

  const targetDomain = getDomain(details.url);

  let sourceDomain = "";
  let sourceTabId = details.sourceTabId;
  try {
    if (sourceTabId !== -1) {
      const sourceTab = await chrome.tabs.get(sourceTabId);
      sourceDomain = getDomain(sourceTab.url);
    }
  } catch {
    console.log("Tab Closer: Unable to fetch source tab data.");
  }

  const isBlacklisted =
    data.blacklist.some(d => targetDomain.includes(d) || sourceDomain.includes(d));
  const isSameSite = targetDomain === sourceDomain;
  const isWhitelisted =
    data.whitelist.some(d => sourceDomain.includes(d) || targetDomain.includes(d));
  const isPopular =
    !data.isSuperStrict &&
    POPULAR_SITES.some(d => targetDomain.includes(d) || sourceDomain.includes(d));

  if (isBlacklisted) {
    console.warn(`TAB CLOSER: Closed blacklisted redirect (tab ${details.tabId}) → ${targetDomain}`);
    incrementBlockCount(sourceTabId, "popup-blacklist");
    chrome.tabs.remove(details.tabId);
  } else if (!isSameSite && !isWhitelisted && !isPopular) {
    console.warn(`TAB CLOSER: Closing un-whitelisted redirect (tab ${details.tabId}) ${sourceDomain} → ${targetDomain}`);
    incrementBlockCount(sourceTabId, "popup-not-allowed");
    chrome.tabs.remove(details.tabId);
  } else {
    console.log(`TAB CLOSER: Allowed new tab → ${targetDomain}`);
  }
});

chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
  const { rule, request } = info;
  if (!rule || rule.action?.type !== "block") return;
  if (request?.resourceType !== "main_frame") return;

  const tabId = request.tabId;
  if (tabId && tabId > 0) {
    incrementBlockCount(tabId, "DNR-block");
  }
  console.log(
    `[FILTER] BLOCKED | Rule: ${rule.id} | Tab: ${tabId} | Source: ${request?.initiator || "Direct"} | Target: ${request?.url}`
  );
});