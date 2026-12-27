# Cottage Finder for Isha Yoga Center (Unofficial)

Chrome extension (Manifest V3, plain JavaScript, no build step). Watches cottage availability on https://cottage.isha.in and fills your own saved guest details when you click. Not affiliated with Isha Foundation.

![A desktop alert when a chosen cottage opens](store/screenshot-1-alert.png)

## What it does

1. **Preferences:** pick exact dates or a date window, the cottages you'd accept (in priority order) or any cottage that fits all the adults, guests, and how often to check (5–30 minutes, default 10).
2. **Start watching:** a cottage.isha.in tab runs the page's own availability search on that schedule. When a chosen cottage is open you get a desktop notification, a chime, an `OPEN` badge, and the tab comes to the front.
3. **Fill form (on click):** sets the dates, adds the top available choice to the cart, and fills guest fields that are on the page. You sign in, review and pay yourself.

It never signs in, never touches password/OTP/card/UPI fields, never presses Pay or confirm, and pauses watching while a room is in your cart.

## Install

**From the Chrome Web Store:** [Add Cottage Finder to Chrome](https://chromewebstore.google.com/detail/cottage-finder-for-isha-y/eaaflmacjahckongopkehficofcomkpk).

**From source:** download this repository, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the folder.

## Files

| Path | What |
| --- | --- |
| `config/site-config.js` | Selectors, room catalog, limits. Update this when Isha changes the page |
| `lib/stay-logic.js` | Pure helpers (validation, matching, form planning) |
| `background/service-worker.js` | Alarm, watcher, notifications, badge |
| `background/offscreen.*` | Plays the chime |
| `content/content.js`, `content/banner.js` | Runs on cottage.isha.in: search, read results, fill |
| `popup/`, `options/` | Toolbar popup and preferences |

## Build

```bash
node scripts/build.mjs   # writes dist/cottage-finder-isha-<version>.zip
```

Upload that zip in the Chrome Web Store Developer Dashboard. Privacy policy URL for the store: https://github.com/karthik011192/cottage-finder-isha/blob/main/PRIVACY.md
