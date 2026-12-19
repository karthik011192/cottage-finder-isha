const watchState = document.querySelector("#watch-state");
const lastChecked = document.querySelector("#last-checked");
const lastResult = document.querySelector("#last-result");
const note = document.querySelector("#note");
const fillButton = document.querySelector("#fill");
const startButton = document.querySelector("#start");
const stopButton = document.querySelector("#stop");

document.querySelector("#options").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.querySelector("#open-site").addEventListener("click", () => send({ type: "open-booking" }));
fillButton.addEventListener("click", () => runAction(fillButton, { type: "fill-form" }));
startButton.addEventListener("click", () => runAction(startButton, { type: "start-watch" }));
stopButton.addEventListener("click", () => runAction(stopButton, { type: "stop-watch" }));

chrome.storage.onChanged.addListener(() => {
  render().catch(() => {});
});

render().catch((error) => {
  note.textContent = error.message || "Could not read saved preferences.";
});

async function render() {
  const status = await send({ type: "get-status" });
  if (!status || !status.ok) {
    note.textContent = status?.message || "Could not read the watcher.";
    return;
  }
  const watcher = status.watcher || {};
  const validation = status.validation || { ok: false, errors: [], warnings: [] };
  const result = watcher.lastResult;
  watchState.textContent = watcher.enabled
    ? `Watching every ${status.preferences.watchIntervalMinutes} minutes`
    : "Watcher is off";
  lastChecked.textContent = watcher.lastCheckedAt
    ? `Last checked ${formatWhen(watcher.lastCheckedAt)}`
    : "Not checked yet";
  if (watcher.lastSkipped && (!result || watcher.lastSkipped.checkedAt > (result.checkedAt || ""))) {
    lastResult.dataset.status = "unavailable";
    lastResult.textContent = watcher.lastSkipped.message;
  } else if (result) {
    lastResult.dataset.status = result.status || "idle";
    lastResult.textContent = result.message || "No result yet.";
  } else {
    lastResult.dataset.status = "idle";
    lastResult.textContent = "No check yet. Save dates and a cottage, then start watching or fill the form.";
  }
  const pieces = [];
  if (!validation.ok && validation.errors?.length) pieces.push(validation.errors[0]);
  else if (validation.warnings?.length) pieces.push(validation.warnings[0]);
  note.textContent = pieces.join(" ");
  const busy = document.body.dataset.busy === "1";
  fillButton.disabled = busy || !validation.ok;
  startButton.disabled = busy || !validation.ok || !!watcher.enabled;
  stopButton.disabled = busy || !watcher.enabled;
  startButton.textContent = watcher.enabled ? "Watching" : "Start watching";
  window.__ishaPopupReady = true;
}

async function runAction(button, message) {
  document.body.dataset.busy = "1";
  button.disabled = true;
  const response = await send(message);
  document.body.dataset.busy = "";
  if (response && response.message) note.textContent = response.message;
  if (response && !response.ok && response.message) note.textContent = response.message;
  await render();
}

function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) resolve({ ok: false, message: chrome.runtime.lastError.message });
      else resolve(response);
    });
  });
}

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "at an unknown time";
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
