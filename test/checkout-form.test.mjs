// Loads a copy of the structure of Isha's real checkout page (seen 2026-12-26) in Chromium.
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const file = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const block = (n) => `<div class="accordion-item"><div class="accordion-body">
<label for="p${n}">Is Primary Guest</label><input type="checkbox" class="guest-primary" id="p${n}">
<input type="text" name="firstName" placeholder="First Name"><input type="text" name="lastName" placeholder="Last Name">
<select name="gender"><option value="">--</option><option>Male</option><option>Female</option><option>Others</option></select>
<input type="date" name="dateOfBirth" placeholder="dateOfBirth"><input type="email" name="email" placeholder="Email Address">
<select name="countryCode"><option value="91">+91</option></select><input type="number" name="mobileNo" placeholder="mobileNo">
<select name="nationality"><option>India</option><option>Other</option></select>
<select name="relationshipWithPrimary"><option value="">--</option><option>Wife</option></select></div></div>`;
const guests = [
  { firstName: "Ananya", lastName: "Rao", birthDate: "1992-03-14", gender: "Female", phone: "+91 98765 43210", email: "a@example.com" },
  { firstName: "Vikram", lastName: "Rao", birthDate: "1989-11-02", gender: "Male", phone: "9876500000", email: "v@example.com" }
];

async function fill(saved, prepare) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route("https://cottage.isha.in/**", (route) => route.fulfill({ contentType: "text/html",
      body: `<main><form id="checkout_form">${block(0)}${block(1)}<input type="checkbox" id="termsConditions"><button type="button">Proceed to payment</button></form></main>` }));
    await page.addInitScript(() => {
      window.chrome = { runtime: { onMessage: { addListener: (fn) => (window.send = (m) => new Promise((r) => fn(m, {}, r))) }, sendMessage: async () => {} },
        storage: { local: { get: async () => ({}), set: async () => {} } } };
    });
    await page.goto("https://cottage.isha.in/booking/checkout");
    if (prepare) await page.evaluate(prepare);
    for (const f of ["config/site-config.js", "lib/stay-logic.js", "content/banner.js", "content/content.js"]) await page.addScriptTag({ path: file(f) });
    await page.evaluate((g) => window.send({ type: "fill-form", preferences: { guests: g } }), saved);
    return await page.evaluate(() => ({
      guests: [...document.querySelectorAll(".accordion-item")].map((b) => Object.fromEntries([...b.querySelectorAll("[name]")].map((e) => [e.name, e.value]))),
      ticked: document.querySelectorAll("input:checked").length
    }));
  } finally {
    await browser.close();
  }
}

test("checkout fills every guest, with date of birth and a plain mobile number", async () => {
  const { guests: got, ticked } = await fill(guests);
  assert.deepEqual([got[0].firstName, got[0].dateOfBirth, got[0].gender, got[0].mobileNo, got[0].email], ["Ananya", "1992-03-14", "Female", "9876543210", "a@example.com"]);
  assert.deepEqual([got[1].firstName, got[1].dateOfBirth, got[1].gender, got[1].mobileNo, got[1].email], ["Vikram", "1989-11-02", "Male", "9876500000", "v@example.com"]);
  assert.equal(ticked, 0, "terms and primary guest are left to the user");
});
test("one saved guest leaves the second block empty", async () => {
  const { guests: got } = await fill(guests.slice(0, 1));
  assert.equal(got[1].firstName + got[1].dateOfBirth + got[1].email, "");
});
test("a name Isha has locked is not overwritten", async () => {
  const { guests: got } = await fill(guests, () => { const e = document.querySelector("[name=firstName]"); e.value = "Locked"; e.readOnly = true; });
  assert.equal(got[0].firstName, "Locked");
  assert.equal(got[0].lastName, "Rao");
});
