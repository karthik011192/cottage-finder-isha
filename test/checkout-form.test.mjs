// Runs Fill form against a copy of every field on Isha's real checkout page (listed 2026-12-26), hidden ones included.
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const file = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const lab = (label, inner) => `<div class="inp-lab"><label>${label}</label>${inner}</div>`;
const hid = (type, label, inner) => `<div data-guest="${type}"${type === "primary" ? ' class="d-none"' : ""}>${lab(label, inner)}</div>`;
const sel = (name, options, extra = "") => `<select name="${name}" ${extra}>${options.map(([t, v]) => `<option value="${v ?? t}">${t}</option>`).join("")}</select>`;
const block = (n) => `<div class="accordion-item"><div class="accordion-body"><div class="form-fields">
<input type="checkbox" class="guest-primary" id="p${n}"><label for="p${n}">Is Primary Guest</label>
${lab("First Name", '<input type="text" name="firstName" placeholder="First Name">')}${lab("Last Name", '<input type="text" name="lastName" placeholder="Last Name">')}
${lab("Gender", sel("gender", [["--", ""], ["Male"], ["Female"], ["Others"]]))}
${lab("Date Of Birth", '<input type="date" name="dateOfBirth" placeholder="dateOfBirth" data-adult="true" max="2026-12-26">')}
${lab("Email", '<input type="email" name="email" placeholder="Email Address">')}
${lab("Mobile No.", sel("countryCode", [["+91"]]) + '<input type="number" name="mobileNo" placeholder="mobileNo">')}
${hid("primary", "Whatsapp No", sel("whatsAppMobileNoCountryCode", [["+91"]]) + '<input type="number" name="whatsAppMobileNo"><input type="checkbox" name="whatsappSameCheckbox">')}
${lab("Nationality", sel("nationality", [["India"], ["Other", "other"]]))}
${hid("primary", "Country", sel("country", [["India"], ["Other", "other"]]))}
${hid("primary", "Pincode/Zipcode", '<input type="text" name="pincode">')}${hid("primary", "Address", '<input type="text" name="address">')}
${hid("primary", "City", '<input type="text" name="city">')}${hid("primary", "State", sel("state", [["--", ""], ["Karnataka"], ["Tamil Nadu"]]))}
${hid("secondary", "Relationship with primary guest?", sel("relationshipWithPrimary", [["--", ""], ["Wife", "wife"], ["Husband", "husband"], ["Other", "other"]]) + '<input type="text" name="relationshipWithPrimary-other" class="d-none">')}
${hid("primary", "Purpose of visit", sel("purposeOfVisit", [["--", ""], ["Dhyanalinga"], ["Others", "other"]]))}
${lab("Have you attended any isha programs?", sel("programAttended", [["No", "NO"], ["Isha Kriya"], ["Inner Engineering"]], "multiple"))}
${hid("primary", "Occupation", '<input type="text" name="occupation">')}${hid("primary", "Company name?", '<input type="text" name="companyName">')}
</div></div></div>`;
const company = ["gst_number", "company_name", "company_email", "company_phone", "company_address", "company_city", "company_state", "company_pincode", "company_country"];
const html = `<style>.d-none{display:none}</style><main><form id="checkout-form"><div class="accordion">${block(0)}${block(1)}</div>
<input type="checkbox" id="bookingReferenceCheckbox"><input type="text" name="bookingReferenceCode" class="d-none">
<input type="checkbox" id="gstInvoice"><div id="gst-form-fields" class="d-none">${company.map((n) => lab(n.replace("_", " "), `<input type="text" name="${n}">`)).join("")}</div>
<input type="checkbox" id="termsConditions"><button type="button" id="confirm-reservation">Proceed to payment</button></form></main>
<script>document.querySelectorAll('[data-guest=primary] input,[data-guest=primary] select').forEach(e=>e.disabled=true);
document.getElementById('confirm-reservation').onclick=()=>{document.body.dataset.paid='1'}</script>`;
const guests = [
  { firstName: "Ananya", lastName: "Rao", birthDate: "1992-03-14", gender: "Female", phone: "+91 98765 43210", email: "a@example.com", program: "No", address: "12 Lake View Road, Indiranagar", city: "Bengaluru", state: "Karnataka", pincode: "560038" },
  { firstName: "Vikram", lastName: "Rao", birthDate: "1989-11-02", gender: "Other", phone: "9876500000", email: "v@example.com", program: "Inner Engineering", relationship: "Husband" }
];
// What Isha's own script does when a guest is ticked as primary.
const tickPrimary = ({ at, first, email }) => {
  const b = document.querySelectorAll(".accordion-item")[at];
  b.querySelector(".guest-primary").checked = true;
  b.querySelectorAll("[data-guest=primary]").forEach((d) => { d.classList.remove("d-none"); d.querySelectorAll("input,select").forEach((e) => (e.disabled = false)); });
  b.querySelectorAll("[data-guest=secondary]").forEach((d) => { d.classList.add("d-none"); d.querySelectorAll("input,select").forEach((e) => (e.disabled = true)); });
  for (const [n, v] of [["firstName", first], ["email", email]]) { const e = b.querySelector(`[name=${n}]`); e.value = v; e.readOnly = true; }
};

async function fill(saved, primary) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route("https://cottage.isha.in/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
    await page.addInitScript(() => {
      window.chrome = { runtime: { onMessage: { addListener: (fn) => (window.send = (m) => new Promise((r) => fn(m, {}, r))) }, sendMessage: async () => {} },
        storage: { local: { get: async () => ({}), set: async () => {} } } };
    });
    await page.goto("https://cottage.isha.in/booking/checkout");
    if (primary) await page.evaluate(tickPrimary, primary);
    for (const f of ["config/site-config.js", "lib/stay-logic.js", "content/banner.js", "content/content.js"]) await page.addScriptTag({ path: file(f) });
    const reply = await page.evaluate((g) => window.send({ type: "fill-form", preferences: { guests: g } }), saved);
    return { message: JSON.stringify(reply), ...(await page.evaluate(() => ({
      guests: [...document.querySelectorAll(".accordion-item")].map((b) => Object.fromEntries([...b.querySelectorAll("[name]")].map((e) => [e.name, e.value]))),
      outside: [...document.querySelectorAll("#gst-form-fields input, [name=bookingReferenceCode]")].map((e) => e.value).join(""),
      ticked: [...document.querySelectorAll("input:checked")].map((e) => e.className || e.id),
      paid: document.body.dataset.paid || ""
    }))) };
  } finally {
    await browser.close();
  }
}
const pick = (g) => [g.firstName, g.lastName, g.gender, g.dateOfBirth, g.email, g.mobileNo, g.programAttended];
const A = ["Ananya", "Rao", "Female", "1992-03-14", "a@example.com", "9876543210", "NO"];
const V = ["Vikram", "Rao", "Others", "1989-11-02", "v@example.com", "9876500000", "Inner Engineering"];

test("both guests go in the right blocks; company boxes, ticks and payment are untouched", async () => {
  const r = await fill(guests);
  assert.deepEqual(pick(r.guests[0]), A);
  assert.deepEqual(pick(r.guests[1]), V);
  assert.equal(r.guests[1].relationshipWithPrimary, "husband");
  assert.equal(r.guests[0].address, "", "address is locked until someone is primary");
  assert.deepEqual([r.outside, r.ticked.length, r.paid], ["", 0, ""]);
  assert.match(r.message, /tick Is Primary Guest/);
});
test("after ticking primary, every required box is filled except purpose of visit", async () => {
  const r = await fill(guests, { at: 0, first: "Ananya", email: "a@example.com" });
  const g = r.guests[0];
  assert.deepEqual([g.address, g.city, g.state, g.pincode, g.country], ["12 Lake View Road, Indiranagar", "Bengaluru", "Karnataka", "560038", "India"]);
  assert.equal(g.whatsAppMobileNo, "");
  assert.deepEqual(pick(r.guests[1]), V);
  const optional = ["whatsAppMobileNo", "whatsAppMobileNoCountryCode", "whatsappSameCheckbox", "occupation", "companyName", "relationshipWithPrimary", "relationshipWithPrimary-other"];
  assert.deepEqual(Object.keys(g).filter((k) => !g[k] && !optional.includes(k)), ["purposeOfVisit"]);
});
test("the account holder ticked in block 2 gets their own details", async () => {
  const r = await fill(guests, { at: 1, first: "ananya", email: "a@example.com" });
  assert.equal(r.guests[1].dateOfBirth, "1992-03-14");
  assert.equal(r.guests[0].firstName, "Vikram");
});
test("an account holder who is not saved is left alone", async () => {
  const r = await fill(guests, { at: 0, first: "Meera", email: "m@example.com" });
  assert.deepEqual([r.guests[0].firstName, r.guests[0].dateOfBirth, r.guests[0].address], ["Meera", "", ""]);
  assert.equal(r.guests[1].firstName, "Ananya");
  assert.match(r.message, /left alone/);
});
test("one saved guest leaves the second block empty", async () => {
  const r = await fill(guests.slice(0, 1));
  assert.equal(r.guests[1].firstName + r.guests[1].dateOfBirth + r.guests[1].email, "");
});
test("details missing from settings are named, not skipped silently", async () => {
  const old = { firstName: "Ananya", lastName: "Rao", gender: "Female", phone: "9876543210", email: "a@example.com" };
  const r = await fill([old]);
  assert.match(r.message, /Guest 1: date of birth, Isha program; Guest 2: nobody saved yet/);
  assert.doesNotMatch((await fill(guests)).message, /Not filled/);
});
