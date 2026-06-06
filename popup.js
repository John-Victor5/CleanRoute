const defaultSettings = {
  isActive: true,
  isSuperStrict: false,
  whitelist: ["google.com"],
  blacklist: []
};

function cleanDomain(input) {
  try {
    let url = input.trim();
    if (!url.startsWith("http")) url = "http://" + url;
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return input.trim();
  }
}

async function init() {
  const data = await chrome.storage.local.get(defaultSettings);
  const toggle = document.getElementById("toggleStatus");
  toggle.checked = data.isActive;
  toggle.addEventListener("change", () => {
    chrome.storage.local.set({ isActive: toggle.checked });
    updateStrictVisibility(toggle.checked);
  });

  const strictToggle = document.getElementById("toggleStrict");
  strictToggle.checked = data.isSuperStrict;
  strictToggle.addEventListener("change", () => {
    chrome.storage.local.set({ isSuperStrict: strictToggle.checked });
    updateStrictLabel(strictToggle.checked);
  });

  updateStrictVisibility(data.isActive);
  updateStrictLabel(data.isSuperStrict);

  document.getElementById("addWhitelist").addEventListener("click", () => addDomain("whitelist"));
  document.getElementById("addBlacklist").addEventListener("click", () => addDomain("blacklist"));

  document.getElementById("whitelistInput").addEventListener("keydown", e => {
    if (e.key === "Enter") addDomain("whitelist");
  });
  document.getElementById("blacklistInput").addEventListener("keydown", e => {
    if (e.key === "Enter") addDomain("blacklist");
  });

  renderList("whitelist", data.whitelist);
  renderList("blacklist", data.blacklist);

  async function updateBlockCount() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "getBlockCount" });
      const countEl = document.getElementById("blockCountDisplay");
      if (countEl) countEl.textContent = response.count || 0;
    } catch (e) {
      console.error("Failed to get block count", e);
    }
  }
  updateBlockCount();

  const interval = setInterval(updateBlockCount, 2000);
  window.addEventListener("unload", () => clearInterval(interval));
}

function updateStrictVisibility(isActive) {
  const strictSection = document.getElementById("strictSection");
  strictSection.style.opacity = isActive ? "1" : "0.4";
  strictSection.style.pointerEvents = isActive ? "auto" : "none";
}

function updateStrictLabel(isSuperStrict) {
  const label = document.getElementById("strictLabel");
  if (label) {
    label.textContent = isSuperStrict
      ? "🔒 Super Strict: ON — only your whitelist is allowed"
      : "🌐 Normal: popular sites allowed by default";
    label.style.color = isSuperStrict ? "#ef4444" : "#6b7280";
  }
}

async function addDomain(type) {
  const inputEl = document.getElementById(`${type}Input`);
  const domain = cleanDomain(inputEl.value);
  if (!domain) return;

  const data = await chrome.storage.local.get(defaultSettings);
  if (!data[type].includes(domain)) {
    data[type].push(domain);
    await chrome.storage.local.set({ [type]: data[type] });
    renderList(type, data[type]);
  }
  inputEl.value = "";
  inputEl.focus();
}

async function removeDomain(type, domain) {
  const data = await chrome.storage.local.get(defaultSettings);
  data[type] = data[type].filter(d => d !== domain);
  await chrome.storage.local.set({ [type]: data[type] });
  renderList(type, data[type]);
}

function renderList(type, list) {
  const container = document.getElementById(`${type}Container`);
  container.innerHTML = "";

  if (list.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No entries yet";
    empty.style.color = "#9ca3af";
    empty.style.fontStyle = "italic";
    container.appendChild(empty);
    return;
  }

  list.forEach(domain => {
    const li = document.createElement("li");
    li.textContent = domain;

    const btn = document.createElement("button");
    btn.textContent = "Remove";
    btn.className = "btn-remove";
    btn.onclick = () => removeDomain(type, domain);

    li.appendChild(btn);
    container.appendChild(li);
  });
}


document.addEventListener("DOMContentLoaded", init);
