import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ URLSearchParams });
for (const f of ["config/site-config.js", "lib/stay-logic.js"]) vm.runInContext(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), ctx);
const { IshaStay } = ctx;
const small = { roomId: "12392", ratePlanId: "29586", rateName: "Non-AC upto 2 People", available: true };
const family = { roomId: "12393", ratePlanId: "29584", rateName: "AC upto 4 People", available: true };
const any = (adults, selectionOrder = []) => ({ anyRoom: true, adults, selectionOrder });

test("any cottage skips rooms too small for the group", () => {
  assert.equal(IshaStay.pickOffer([small, family], any(4)), family);
  assert.equal(IshaStay.pickOffer([small], any(4)), null);
  assert.equal(IshaStay.pickOffer([small, family], any(2)), small);
});
test("a ticked cottage is still accepted even if it is small", () => {
  assert.equal(IshaStay.pickOffer([small, family], any(4, ["12392:29586"])), small);
});
test("unknown plan names are not hidden", () => {
  const odd = { ...small, rateName: "New plan" };
  assert.equal(IshaStay.pickOffer([odd], any(4)), odd);
});
test("window search passes over a day that only has small rooms", () => {
  const calendar = { aggregate: [{ date: "2027-01-10", count: 5 }, { date: "2027-01-11", count: 5 }],
    rooms: { 12392: [{ date: "2027-01-10", count: 5 }, { date: "2027-01-11", count: 4 }], 12393: [{ date: "2027-01-10", count: 0 }, { date: "2027-01-11", count: 1 }] } };
  const day = (p) => IshaStay.findOpening(IshaStay.countsForSearch(calendar, p), "2027-01-10", 2, 1).checkInDate;
  assert.equal(day(any(4)), "2027-01-11");
  assert.equal(day(any(2)), "2027-01-10");
  assert.equal(day(any(4, ["12392:29586"])), "2027-01-10");
});
test("a group bigger than every cottage gets a clear error unless it ticks rooms", () => {
  const p = { searchMode: "window", windowStart: "2027-01-10", windowDays: 5, stayNights: 1 };
  const now = new Date(2027, 0, 1);
  assert.match(IshaStay.validatePreferences({ ...p, ...any(8) }, now).errors.join(), /No single cottage fits 8 adults/);
  assert.equal(IshaStay.validatePreferences({ ...p, ...any(8, ["12392:29586"]) }, now).ok, true);
  assert.equal(IshaStay.validatePreferences({ ...p, ...any(5) }, now).ok, true);
});
