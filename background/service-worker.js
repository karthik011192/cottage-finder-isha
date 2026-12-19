importScripts("../config/site-config.js", "../lib/stay-logic.js");

const ALARM = "isha-stay-watch";
let checkInFlight = false;

chrome.runtime.onInstalled.addListener(() => {
  ensureDefaults().catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  restoreBadge().catch(() => {});
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) {
    checkAvailability("alarm").catch(() => {});
  }
});

chrome.notifications.onClicked.addListener((id) => {
  if (!String(id).startsWith("isha-stay-")) return;
  focusSavedTab().catch(() => {});
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type === "play-chime") return false;
  handleMessage(message)
    .then((response) => sendResponse(response))
    .catch((error) => sendResponse({ ok: false, message: error.message || String(error) }));
  return true;
});

async function handleMessage(message) {
  if (message.type === "get-status") return getStatus();
  if (message.type === "start-watch") return startWatch();
  if (message.type === "stop-watch") return stopWatch();
  if (message.type === "fill-form") return fillForm();
  if (message.type === "preferences-updated") return rescheduleIfWatching();
  if (message.type === "open-booking") {
    const tab = await openBookingTab({ withDates: false, active: true });
    return { ok: true, tabId: tab.id };
  }
  return { ok: false, message: "Unknown request." };
}

async function ensureDefaults() {
  const data = await chrome.storage.local.get(["preferences", "watcher"]);
  const next = {};
  if (!data.preferences) next.preferences = IshaStay.defaultPreferences();
  if (!data.watcher) next.watcher = IshaStay.defaultWatcher();
  if (Object.keys(next).length) await chrome.storage.local.set(next);
  await restoreBadge();
}

async function getState() {
  const data = await chrome.storage.local.get(["preferences", "watcher"]);
  return {
    preferences: data.preferences || IshaStay.defaultPreferences(),
    watcher: { ...IshaStay.defaultWatcher(), ...(data.watcher || {}) }
  };
}

async function getStatus() {
  const state = await getState();
  const validation = IshaStay.validatePreferences(state.preferences);
  return {
    ok: true,
    preferences: validation.preferences,
    watcher: state.watcher,
    validation: { ok: validation.ok, errors: validation.errors, warnings: validation.warnings }
  };
}

async function startWatch() {
  const state = await getState();
  const validation = IshaStay.validatePreferences(state.preferences);
  if (!validation.ok) {
    return { ok: false, message: validation.errors.join(" ") };
  }
  const watcher = IshaStay.defaultWatcher();
  watcher.enabled = true;
  await chrome.storage.local.set({ watcher: watcher });
  await chrome.alarms.create(ALARM, {
    when: Date.now() + 400,
    periodInMinutes: validation.preferences.watchIntervalMinutes
  });
  await paintBadge(watcher);
  return { ok: true };
}

async function stopWatch() {
  await chrome.alarms.clear(ALARM);
  const state = await getState();
  const watcher = { ...state.watcher, enabled: false };
  await chrome.storage.local.set({ watcher: watcher });
  await paintBadge(watcher);
  return { ok: true, watcher: watcher };
}

async function rescheduleIfWatching() {
  const state = await getState();
  if (!state.watcher.enabled) return { ok: true };
  const prefs = IshaStay.normalizePreferences(state.preferences);
  await chrome.alarms.create(ALARM, {
    when: Date.now() + prefs.watchIntervalMinutes * 60 * 1000,
    periodInMinutes: prefs.watchIntervalMinutes
  });
  return { ok: true };
}

async function fillForm() {
  const state = await getState();
  const validation = IshaStay.validatePreferences(state.preferences);
  if (!validation.ok) return { ok: false, message: validation.errors.join(" ") };
  const tab = await tabForFill();
  const response = await sendWhenReady(tab.id, {
    type: "fill-form",
    preferences: validation.preferences,
    interactive: true
  });
  return response || { ok: false, message: "The booking page did not respond." };
}

async function checkAvailability() {
  if (checkInFlight) return;
  checkInFlight = true;
  try {
    const state = await getState();
    if (!state.watcher.enabled) return;
    const validation = IshaStay.validatePreferences(state.preferences);
    if (!validation.ok) {
      await stopWatch();
      await notifyPlain("Watcher stopped", validation.errors[0]);
      return;
    }
    let tab = await bookingTab();
    if (!tab) tab = await openBookingTab({ withDates: true, active: false });
    const beforeOpen = await getState();
    if (!beforeOpen.watcher.enabled) return;
    await chrome.storage.local.set({ watcher: { ...beforeOpen.watcher, enabled: true, tabId: tab.id } });
    const response = await sendWhenReady(tab.id, {
      type: "run-check",
      preferences: validation.preferences,
      interactive: false
    });
    await applyCheckResult(response, validation.preferences);
  } finally {
    checkInFlight = false;
  }
}

async function applyCheckResult(response, prefs) {
  const state = await getState();
  if (!state.watcher.enabled) return;
  const watcher = { ...state.watcher };
  const result = {
    status: response?.status || "error",
    message: response?.message || "The booking page did not respond.",
    match: response?.match || null,
    checkedAt: response?.checkedAt || new Date().toISOString(),
    checkInDate: response?.checkInDate || prefs.checkInDate,
    checkOutDate: response?.checkOutDate || prefs.checkOutDate,
    refreshed: !!response?.refreshed
  };
  if (result.status === "skipped") {
    watcher.lastSkipped = result;
  } else {
    watcher.lastResult = result;
    watcher.lastCheckedAt = result.checkedAt;
    watcher.lastSkipped = null;
  }
  if (IshaStay.shouldNotify(state.watcher.lastResult, result)) {
    watcher.lastNotifiedKey = IshaStay.stayKey(result);
    await chrome.storage.local.set({ watcher: watcher });
    await notifyAvailable(result);
    if (prefs.soundEnabled) await playChime();
    if (watcher.tabId) await focusTab(watcher.tabId);
  } else {
    await chrome.storage.local.set({ watcher: watcher });
  }
  await paintBadge(watcher);
}

async function rememberSkip(watcher, message) {
  const next = {
    ...watcher,
    lastSkipped: {
      status: "skipped",
      message: message,
      checkedAt: new Date().toISOString()
    }
  };
  await chrome.storage.local.set({ watcher: next });
}

async function notifyAvailable(result) {
  const body = result.message || IshaStay.describeOffer(result.match);
  try {
    await chrome.notifications.create(`isha-stay-open-${Date.now()}`, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: "A cottage is available",
      message: body,
      priority: 2,
      requireInteraction: true
    });
  } catch (error) {
    // Notifications can fail in a locked-down browser. The popup still shows the result.
  }
}

async function notifyPlain(title, message) {
  try {
    await chrome.notifications.create(`isha-stay-note-${Date.now()}`, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: title,
      message: message
    });
  } catch (error) {
    // Ignore. The popup reads the same state from storage.
  }
}

async function playChime() {
  try {
    if (chrome.offscreen?.hasDocument && (await chrome.offscreen.hasDocument())) {
      await chrome.offscreen.closeDocument();
    }
    await chrome.offscreen.createDocument({
      url: "background/offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play a short chime when a chosen cottage becomes available."
    });
    await chrome.runtime.sendMessage({ type: "play-chime" });
  } catch (error) {
    // The notification is still shown when audio is blocked.
  }
}

async function paintBadge(watcher) {
  if (!watcher?.enabled) {
    await chrome.action.setBadgeText({ text: "" });
    return;
  }
  if (watcher.lastResult?.status === "available") {
    await chrome.action.setBadgeBackgroundColor({ color: "#1f6b45" });
    await chrome.action.setBadgeText({ text: "OPEN" });
    return;
  }
  await chrome.action.setBadgeBackgroundColor({ color: "#7c3f28" });
  await chrome.action.setBadgeText({ text: "ON" });
}

async function restoreBadge() {
  const state = await getState();
  await paintBadge(state.watcher);
}

async function bookingTab() {
  const tabs = await chrome.tabs.query({ url: ISHA_SITE.tabQueries.booking });
  if (!tabs.length) return null;
  tabs.sort((a, b) => Number(b.active) - Number(a.active) || (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return tabs[0];
}

async function openBookingTab(options) {
  const state = await getState();
  const prefs = IshaStay.normalizePreferences(state.preferences);
  const canPrime = options.withDates && prefs.searchMode !== "window" && prefs.checkInDate && prefs.checkOutDate;
  const url = canPrime ? IshaStay.watchingUrl(prefs) : ISHA_SITE.urls.booking;
  return chrome.tabs.create({ url: url, active: !!options.active });
}

async function tabForFill() {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = hostname(active && active.url);
  if (host === ISHA_SITE.hosts.booking) return active;
  const existing = await bookingTab();
  if (existing) {
    await chrome.tabs.update(existing.id, { active: true });
    return existing;
  }
  return openBookingTab({ withDates: true, active: true });
}

function hostname(url) {
  try {
    return new URL(url).hostname;
  } catch (error) {
    return "";
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForComplete(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (tab.status === "complete") return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }, 20000);
    function listener(id, info) {
      if (id === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function sendWhenReady(tabId, message) {
  await waitForComplete(tabId);
  let last = "The booking page did not respond.";
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, message);
      if (response) return response;
    } catch (error) {
      last = error.message || String(error);
    }
    await delay(400);
  }
  return { ok: false, status: "error", message: last, checkedAt: new Date().toISOString() };
}

async function focusTab(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId);
    await chrome.tabs.update(tabId, { active: true });
    if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
  } catch (error) {
    // The tab may have been closed.
  }
}

async function focusSavedTab() {
  const state = await getState();
  if (state.watcher.tabId) await focusTab(state.watcher.tabId);
}
