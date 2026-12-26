# Chrome Web Store listing: Cottage Finder for Isha Yoga Center (Unofficial)

Copy each block into the matching field in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Package

Upload `dist/cottage-finder-isha-1.1.3.zip` (make it with `npm run build`). A copy is in `~/project/extensions/zips/`.

## Store listing tab

**Name** (from the manifest): Cottage Finder for Isha Yoga Center (Unofficial)

**Summary** (from the manifest): Unofficial, not affiliated with Isha Foundation. Alerts you when a cottage at Isha Yoga Center opens; fills your details on click.

**Description** (English first, then Telugu and Tamil in the same box; see the note at the end):

```
Stop refreshing the cottage booking page. Pick your dates and the cottages you'd take, and get a desktop alert the moment one opens up at Isha Yoga Center, Coimbatore.

Cottage Finder is an unofficial helper. It is not affiliated with, endorsed by, or connected to Isha Foundation.

WHAT IT DOES
• Watches cottage availability on cottage.isha.in for your exact dates, or for any stay of N nights inside a date window (handy around Mahashivratri and other busy weekends).
• Ranks your choices: Shivapadam, Nadhi, Nalanda, Alayam, Brahmaputra and their rate plans, in your order of preference.
• Alerts you with a desktop notification, a chime and an OPEN badge, and brings the booking tab to the front.
• Fills your own saved guest details when you click Fill form, and adds your top available choice to the cart. You review everything.

WHAT IT NEVER DOES
• Sign in for you, or read or fill password, OTP, card, UPI or bank fields.
• Press Pay or confirm a booking. Every booking step is yours.
• Check aggressively: it checks every 10 minutes by default (5 minutes at the most), and pauses while a room is in your cart.

PRIVACY
Your details are saved only on your computer (Chrome local storage) and never sent to the developer or anyone else. The extension only talks to cottage.isha.in, and only with dates. No analytics, no tracking, no ads.

Keep Chrome open for watching to work: checks run while the browser is running.

Open source: https://github.com/karthik011192/cottage-finder-isha

—

తెలుగు
ఇషా యోగా సెంటర్‌లో మీరు ఎంచుకున్న తేదీలకు కాటేజ్ ఖాళీ అయిన వెంటనే డెస్క్‌టాప్ అలర్ట్ వస్తుంది. మీ వివరాలను ఒకసారి సేవ్ చేసుకోండి; బుకింగ్ పేజీలో "Fill form" నొక్కినప్పుడు మాత్రమే అవి నింపబడతాయి.
• లాగిన్ చేయదు; OTP, కార్డ్, UPI వివరాలను తాకదు; Pay బటన్ నొక్కదు.
• మీ వివరాలు మీ కంప్యూటర్‌లోనే ఉంటాయి.
ఇది ఇషా ఫౌండేషన్‌తో సంబంధం లేని అనధికారిక సాధనం.

—

தமிழ்
நீங்கள் தேர்ந்தெடுத்த தேதிகளில் ஈஷா யோகா மையத்தில் குடில் கிடைத்தவுடன் டெஸ்க்டாப் அறிவிப்பு வரும். உங்கள் விவரங்களை ஒருமுறை சேமியுங்கள்; முன்பதிவு பக்கத்தில் "Fill form" அழுத்தும்போது மட்டுமே அவை நிரப்பப்படும்.
• உள்நுழையாது; OTP, கார்டு, UPI விவரங்களைத் தொடாது; Pay பொத்தானை அழுத்தாது.
• உங்கள் விவரங்கள் உங்கள் கணினியிலேயே இருக்கும்.
இது ஈஷா அறக்கட்டளையுடன் தொடர்பில்லாத அதிகாரப்பூர்வமற்ற கருவி.
```

**Category:** Productivity → Tools (or "Workflow & Planning")

**Language:** English (India)

**Images** (all in this folder):

| Field | File |
| --- | --- |
| Store icon (128×128) | `../icons/icon128.png` |
| Screenshots (1280×800) | `screenshot-1-alert.png`, `screenshot-2-dates.png`, `screenshot-3-cottages.png`, `screenshot-4-guests.png`, `screenshot-5-control.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |

Re-render them with `npm run store-assets` after a UI change. They use made-up sample guests.

**Homepage URL:** https://github.com/karthik011192/cottage-finder-isha

**Support URL:** https://github.com/karthik011192/cottage-finder-isha/issues

## Privacy practices tab

**Single purpose:**

```
Alerts the user when a cottage they chose becomes available on the Isha Yoga Center booking site (cottage.isha.in), and fills their own saved guest details into that site's booking form when they click.
```

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| storage | Saves the user's stay preferences and guest details on their own computer. |
| alarms | Runs the availability check on the schedule the user picks (every 5–30 minutes, 10 by default). |
| notifications | Shows a desktop alert when a chosen cottage becomes available. |
| offscreen | Plays a short chime with the alert. A service worker cannot play audio, so an offscreen document with reason AUDIO_PLAYBACK is used and closed after the sound. |
| Host permission (cottage.isha.in) | Reads availability on the public booking page and fills the user's details into the booking form when they click Fill form. No other site. |

**Remote code:** No, I am not using remote code.

**Data usage:** tick **Personally identifiable information** (names, dates of birth, ages, phone, email, address, ID numbers). Leave everything else unticked. Then tick all three certifications (not sold, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:** https://github.com/karthik011192/cottage-finder-isha/blob/main/PRIVACY.md

## Distribution tab

**Visibility:** Public. **Regions:** all (or just India).

## Note for the reviewer (Test instructions field)

```
Open the extension's Preferences, choose dates within the next 3 months and tick one cottage, then press Start watching in the popup. A cottage.isha.in tab runs the page's own availability search every 10 minutes and the popup shows the result. No account is needed for watching. The extension never signs in, never fills payment fields and never presses Pay; signing in and payment happen on Isha's own pages and are left to the user.
```

## Notes

- **Search keywords:** the Web Store has no keyword field. It ranks on the name, summary and description, so the description names the things people search: Isha Yoga Center, Coimbatore, cottage booking, Shivapadam, Nadhi, Nalanda, Mahashivratri. Don't add a keyword list: the Web Store treats that as spam.
- **Telugu and Tamil:** these sit in the English description because separate per-language listings need the extension itself to be translated (`_locales`). Have a native speaker read them before you submit.
- **Programs:** this extension watches cottages only, not Isha program registrations, so don't describe it as "program availability".
