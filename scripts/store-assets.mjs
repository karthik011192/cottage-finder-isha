// Renders the extension icons and Chrome Web Store images.
// icons/icon{16,32,48,128}.png, store/screenshot-*.png (1280x800), store/promo-small-440x280.png.
// Uses made-up sample guests. Usage: npm run store-assets
import { chromium } from "playwright";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "store");
fs.mkdirSync(out, { recursive: true });

// ---- Icon: a cottage with an alert dot. Original artwork, no Isha marks. ----
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#7c3f28"/>
  <path d="M24 62 L64 28 L104 62" fill="none" stroke="#f6f1e8" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M36 58 V100 H92 V58" fill="#f6f1e8"/>
  <rect x="55" y="74" width="18" height="26" rx="9" fill="#7c3f28"/>
  <circle cx="98" cy="30" r="15" fill="#f2b84b" stroke="#7c3f28" stroke-width="5"/>
</svg>`;
fs.writeFileSync(path.join(out, "icon.svg"), iconSvg);

const browser = await chromium.launch({ channel: "chromium", headless: true });
for (const size of [16, 32, 48, 128]) {
  const pg = await browser.newPage({ viewport: { width: size, height: size } });
  await pg.setContent(`<html><body style="margin:0;background:transparent">${iconSvg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await pg.screenshot({ path: path.join(root, "icons", `icon${size}.png`), omitBackground: true });
  await pg.close();
}
await browser.close();

// ---- Screens from the real extension pages, with sample data. ----
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "isha-assets-")), {
  channel: "chromium", headless: true, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
});
const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
const id = new URL(sw.url()).host;
const url = (f) => `chrome-extension://${id}/${f}`;

// Sample stay about six weeks out.
const iso = (d) => d.toISOString().slice(0, 10);
const inDate = new Date(Date.now() + 42 * 86400000);
const outDate = new Date(inDate.getTime() + 2 * 86400000);
const dmy = (d) => iso(d).split("-").reverse().join("-");
const prefs = {
  searchMode: "exact", checkInDate: iso(inDate), checkOutDate: iso(outDate), checkInTime: "13",
  extendCheckout: false, lateCheckoutHour: "16", windowStart: "", windowDays: 15, stayNights: 2,
  anyRoom: false, adults: 4, children: 0,
  selectionOrder: ["12393:29584", "12386:29584", "12388:29588"],
  guests: [
    { firstName: "Ananya", lastName: "Rao", age: "34", gender: "Female", phone: "9876543210", email: "ananya.rao@example.com", idType: "Aadhaar", idNumber: "" },
    { firstName: "Vikram", lastName: "Rao", age: "37", gender: "Male", phone: "", email: "", idType: "", idNumber: "" }
  ],
  watchIntervalMinutes: 10, soundEnabled: true
};
const openMsg = `Shivapadam 4 Family Cottage — AC upto 4 People is available for ${dmy(inDate)} to ${dmy(outDate)}.`;
const setState = (watcher) => sw.evaluate(([p, w]) => chrome.storage.local.set({ preferences: p, watcher: w }), [prefs, watcher]);
const watching = { enabled: true, tabId: null, lastCheckedAt: new Date(Date.now() - 3 * 60000).toISOString(), lastSkipped: null, lastNotifiedKey: null,
  lastResult: { status: "unavailable", message: `Not available yet for ${dmy(inDate)} to ${dmy(outDate)}. Checked your 3 cottages.`, checkedAt: new Date(Date.now() - 3 * 60000).toISOString() } };
const open = { ...watching, lastCheckedAt: new Date(Date.now() - 60000).toISOString(),
  lastResult: { status: "available", message: openMsg, checkedAt: new Date(Date.now() - 60000).toISOString() } };

const shoot = async (file, size, prep) => {
  const pg = await ctx.newPage();
  await pg.setViewportSize(size);
  await pg.goto(url(file));
  await pg.waitForTimeout(700);
  if (prep) await prep(pg);
  await pg.waitForTimeout(200);
  const buf = await pg.screenshot();
  await pg.close();
  return "data:image/png;base64," + buf.toString("base64");
};
const scrollTo = (sel) => (pg) => pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "start" }), sel);

// Let the service worker finish its install defaults before writing sample state.
await new Promise((r) => setTimeout(r, 1500));
await setState(watching);
const popupWatching = await shoot("popup/popup.html", { width: 360, height: 300 });
await setState(open);
const popupOpen = await shoot("popup/popup.html", { width: 360, height: 300 });
const optDates = await shoot("options/options.html", { width: 900, height: 640 }, scrollTo("#stay-heading"));
const optRooms = await shoot("options/options.html", { width: 900, height: 640 }, scrollTo("#room-heading"));
const optGuests = await shoot("options/options.html", { width: 900, height: 640 }, scrollTo("#guest-heading"));
await setState({ enabled: false, tabId: null, lastCheckedAt: null, lastResult: null, lastSkipped: null, lastNotifiedKey: null });

const icon = "data:image/svg+xml;base64," + Buffer.from(iconSvg).toString("base64");
const notification = `<div class="note"><img src="${icon}"><div><b>A cottage is available</b><span>${openMsg}</span></div></div>`;

const frame = (title, sub, inner) => `<!doctype html><html><head><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1280px; height: 800px; overflow: hidden; background: linear-gradient(135deg, #f6f1e8, #ead9c3);
         font-family: -apple-system, "Avenir Next", system-ui, sans-serif; color: #241c16; display: flex; align-items: center; gap: 56px; padding: 0 72px; }
  .copy { flex: 1; }
  .tag { font-size: 15px; font-weight: 600; color: #7c3f28; margin-bottom: 18px; }
  h1 { font: 700 46px/1.12 Palatino, Georgia, serif; margin-bottom: 20px; }
  p { font-size: 21px; line-height: 1.45; color: #5e5047; max-width: 470px; }
  ul { font-size: 21px; line-height: 1.7; color: #5e5047; padding-left: 24px; }
  .stack { flex: none; display: flex; flex-direction: column; gap: 22px; align-items: flex-end; }
  .shot { border-radius: 14px; overflow: hidden; box-shadow: 0 24px 60px rgba(70, 36, 18, .22), 0 0 0 1px rgba(70, 36, 18, .08); background: #fff; }
  .shot img { display: block; width: 100%; }
  .note { width: 420px; display: flex; gap: 14px; align-items: flex-start; background: rgba(255,255,255,.96); border-radius: 16px; padding: 16px;
          box-shadow: 0 16px 40px rgba(70, 36, 18, .2); font-size: 15px; line-height: 1.35; }
  .note img { width: 40px; height: 40px; }
  .note b { display: block; margin-bottom: 3px; }
  .foot { position: absolute; left: 72px; bottom: 34px; font-size: 14px; color: #8a7565; }
</style></head><body>
  <div class="copy"><div class="tag">Cottage Finder for Isha Yoga Center · Unofficial</div><h1>${title}</h1>${sub}</div>
  <div class="stack">${inner}</div>
  <div class="foot">Not affiliated with Isha Foundation. Your details stay in your browser.</div>
</body></html>`;
const shot = (img, w) => `<div class="shot" style="width:${w}px"><img src="${img}"></div>`;

const render = async (name, html, size = { width: 1280, height: 800 }) => {
  const pg = await ctx.newPage();
  await pg.setViewportSize(size);
  await pg.setContent(html);
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(out, name), scale: "css" });
  await pg.close();
  console.log("wrote", path.join("store", name));
};

await render("screenshot-1-alert.png", frame("Know the moment a cottage opens",
  "<p>Pick your dates and cottages, press Start watching, and get a desktop alert and a chime when one becomes available.</p>",
  notification + shot(popupOpen, 360)));
await render("screenshot-2-dates.png", frame("Exact dates, or a whole window",
  "<p>Watch fixed dates, or tell it “any 2 nights in the next 15 days” and it finds the first opening.</p>", shot(optDates, 640)));
await render("screenshot-3-cottages.png", frame("Rank the cottages you’d take",
  "<p>Tick the cottages and rate plans that work for your group and put your favourite first. Alerts follow your order.</p>", shot(optRooms, 640)));
await render("screenshot-4-guests.png", frame("Your details, filled in one click",
  "<p>Save your group once. When you’re on the booking page, click Fill form and your own details go in. You review everything.</p>", shot(optGuests, 640)));
await render("screenshot-5-control.png", frame("You stay in control",
  "<ul><li>Never signs in for you</li><li>Never touches OTP, card or UPI fields</li><li>Never presses Pay or confirms a booking</li><li>Checks politely: every 10 minutes by default</li></ul>",
  shot(popupWatching, 360)));
await render("promo-small-440x280.png", `<!doctype html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 440px; height: 280px; background: linear-gradient(135deg, #f6f1e8, #e6d2b8); font-family: -apple-system, system-ui, sans-serif;
         color: #241c16; display: flex; flex-direction: column; justify-content: center; padding: 0 36px; }
  img { width: 64px; height: 64px; margin-bottom: 18px; }
  h1 { font: 700 27px/1.15 Palatino, Georgia, serif; margin-bottom: 8px; }
  p { font-size: 15px; color: #5e5047; }
</style></head><body><img src="${icon}"><h1>Cottage Finder for Isha Yoga Center</h1><p>Get alerted when a cottage opens. Unofficial.</p></body></html>`, { width: 440, height: 280 });

await ctx.close();
