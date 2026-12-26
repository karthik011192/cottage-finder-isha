// Pure helpers shared by the options page, popup, service worker, and content script.
// No network calls. Dates follow the booking page's local-time, truncated day count.
(function (root) {
  function site() {
    return root.ISHA_SITE;
  }

  function emptyGuest() {
    return {
      firstName: "",
      lastName: "",
      birthDate: "",
      age: "",
      gender: "",
      phone: "",
      email: "",
      idType: "",
      idNumber: "",
      relationship: "",
      program: "",
      address: "",
      city: "",
      state: "",
      pincode: ""
    };
  }

  function defaultWatcher() {
    return {
      enabled: false,
      tabId: null,
      lastCheckedAt: null,
      lastResult: null,
      lastSkipped: null,
      lastNotifiedKey: null
    };
  }

  function defaultPreferences() {
    const limits = site().limits;
    return {
      searchMode: "exact",
      checkInDate: "",
      checkOutDate: "",
      checkInTime: "13",
      extendCheckout: false,
      lateCheckoutHour: "16",
      windowStart: "",
      windowDays: limits.defaultWindowDays,
      stayNights: limits.defaultStayNights,
      anyRoom: false,
      adults: 2,
      children: 0,
      selectionOrder: [],
      guests: [emptyGuest()],
      watchIntervalMinutes: limits.defaultWatchMinutes,
      soundEnabled: true
    };
  }

  function clampInterval(value) {
    const limits = site().limits;
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return limits.defaultWatchMinutes;
    return Math.min(limits.maxWatchMinutes, Math.max(limits.minWatchMinutes, Math.round(parsed)));
  }

  function checkoutHourFor(checkInTime) {
    const row = site().checkInTimes.find((item) => item.value === String(checkInTime));
    return row ? row.checkoutValue : "11";
  }

  function checkoutLabelFor(checkInTime) {
    const row = site().checkInTimes.find((item) => item.value === String(checkInTime));
    return row ? row.checkoutLabel : "";
  }

  function checkInLabel(checkInTime) {
    const row = site().checkInTimes.find((item) => item.value === String(checkInTime));
    return row ? row.label : "";
  }

  function isoToDmy(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!match) return "";
    return `${match[3]}-${match[2]}-${match[1]}`;
  }

  function ishaDateTime(iso, hour) {
    const dmy = isoToDmy(iso);
    if (!dmy) return "";
    return `${dmy} ${String(hour).padStart(2, "0")}:00:00`;
  }

  function clampNumber(value, min, max, fallback) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  }

  function isoFromDate(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function addDays(iso, days) {
    const date = parseIsoAtHour(iso, 0);
    if (!date) return "";
    date.setDate(date.getDate() + days);
    return isoFromDate(date);
  }

  function looseDmy(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!match) return "";
    return `${Number(match[3])}-${Number(match[2])}-${match[1]}`;
  }

  function normalizeCalendarDate(value) {
    const text = String(value || "").trim();
    let match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
    if (match) {
      return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
    }
    match = /^(\d{1,2})-(\d{1,2})-(\d{4})/.exec(text);
    if (match) {
      return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
    }
    return "";
  }

  function parseIsoAtHour(iso, hour) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(hour), 0, 0, 0);
    if (Number.isNaN(date.getTime())) return null;
    return date;
  }

  // Mirrors moment.diff(..., "days") + 1 used by cottage.isha.in, for a timezone without DST.
  function countNights(prefs) {
    const start = parseIsoAtHour(prefs.checkInDate, Number(prefs.checkInTime));
    const end = parseIsoAtHour(prefs.checkOutDate, Number(checkoutHourFor(prefs.checkInTime)));
    if (!start || !end) return NaN;
    return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  }

  function catalogEntries(source) {
    const entries = [];
    let index = 0;
    for (const room of source.rooms) {
      for (const plan of room.plans) {
        entries.push({
          index: index,
          key: `${room.id}:${plan.id}`,
          roomId: String(room.id),
          ratePlanId: String(plan.id),
          roomName: room.name,
          rateName: plan.name,
          label: `${room.name} — ${plan.name}`
        });
        index += 1;
      }
    }
    return entries;
  }

  function orderedCatalog(source, selectionOrder) {
    const entries = catalogEntries(source);
    const rank = new Map((selectionOrder || []).map((key, index) => [key, index]));
    return entries.slice().sort((a, b) => {
      const aRank = rank.has(a.key) ? rank.get(a.key) : 1000 + a.index;
      const bRank = rank.has(b.key) ? rank.get(b.key) : 1000 + b.index;
      return aRank - bRank || a.index - b.index;
    });
  }

  function entryByKey(source, key) {
    return catalogEntries(source).find((entry) => entry.key === key) || null;
  }

  function occupancyHint(rateName) {
    const exact = /for\s+(\d+)\s+people/i.exec(rateName || "");
    if (exact) {
      const count = Number(exact[1]);
      return { min: count, max: count };
    }
    const upto = /upto\s+(\d+)/i.exec(rateName || "");
    if (upto) return { min: 1, max: Number(upto[1]) };
    return null;
  }

  // True when a rate plan has room for the adults. Unknown plan names are kept rather than hidden.
  function fitsAdults(rateName, adults) {
    const hint = occupancyHint(rateName);
    return !hint || !adults || hint.max >= adults;
  }

  function roomIdsThatFit(source, adults) {
    return new Set(
      catalogEntries(source)
        .filter((entry) => fitsAdults(entry.rateName, adults))
        .map((entry) => entry.roomId)
    );
  }

  function cleanBirthDate(value) {
    const text = String(value || "").trim();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(text)) return "";
    const date = new Date(`${text}T00:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text || date > new Date()) return "";
    return text;
  }

  function normalizeGuest(input) {
    const guest = emptyGuest();
    const source = input || {};
    guest.firstName = String(source.firstName || "").trim().slice(0, 80);
    guest.lastName = String(source.lastName || "").trim().slice(0, 80);
    guest.gender = String(source.gender || "").trim().slice(0, 40);
    guest.phone = String(source.phone || "").trim().slice(0, 20);
    guest.email = String(source.email || "").trim().slice(0, 120);
    guest.idType = String(source.idType || "").trim().slice(0, 40);
    guest.idNumber = String(source.idNumber || "").trim().slice(0, 40);
    guest.relationship = String(source.relationship || "").trim().slice(0, 40);
    guest.program = String(source.program || "").trim().slice(0, 40);
    guest.address = String(source.address || "").trim().slice(0, 200);
    guest.city = String(source.city || "").trim().slice(0, 50);
    guest.state = String(source.state || "").trim().slice(0, 60);
    guest.pincode = String(source.pincode || "").trim().slice(0, 12);
    guest.birthDate = cleanBirthDate(source.birthDate);
    const age = String(source.age || "").trim();
    guest.age = /^\d{1,3}$/.test(age) ? String(Number(age)) : "";
    return guest;
  }

  function allowedLateHour(checkInTime, hour) {
    const choices = site().lateCheckoutChoices[String(checkInTime)] || [];
    if (!choices.length) return "";
    if (choices.some((choice) => choice.value === String(hour))) return String(hour);
    return choices[0].value;
  }

  function normalizePreferences(input) {
    const base = defaultPreferences();
    const source = input || {};
    const checkInTime = site().checkInTimes.some((item) => item.value === String(source.checkInTime))
      ? String(source.checkInTime)
      : base.checkInTime;
    const adults = Math.min(site().limits.maxAdults, Math.max(1, Math.round(Number(source.adults) || base.adults)));
    const children = Math.min(
      site().limits.maxChildren,
      Math.max(0, Math.round(Number(source.children) || 0))
    );
    const selectionOrder = Array.isArray(source.selectionOrder)
      ? source.selectionOrder.map(String).filter((key) => /^\d+:\d+$/.test(key))
      : [];
    let guests = Array.isArray(source.guests) ? source.guests.map(normalizeGuest) : [];
    guests = guests.slice(0, site().limits.maxGuests);
    if (!guests.length) guests = [emptyGuest()];
    const extendCheckout = checkInTime !== "18" && !!source.extendCheckout;
    const limits = site().limits;
    const searchMode = source.searchMode === "window" ? "window" : "exact";
    return {
      searchMode: searchMode,
      checkInDate: /^\d{4}-\d{2}-\d{2}$/.test(source.checkInDate || "") ? source.checkInDate : "",
      checkOutDate: /^\d{4}-\d{2}-\d{2}$/.test(source.checkOutDate || "") ? source.checkOutDate : "",
      windowStart: /^\d{4}-\d{2}-\d{2}$/.test(source.windowStart || "") ? source.windowStart : "",
      windowDays: clampNumber(source.windowDays, limits.minWindowDays, limits.maxWindowDays, limits.defaultWindowDays),
      stayNights: clampNumber(source.stayNights, 1, limits.maxNights, limits.defaultStayNights),
      anyRoom: source.anyRoom === true,
      checkInTime: checkInTime,
      extendCheckout: extendCheckout,
      lateCheckoutHour: extendCheckout ? allowedLateHour(checkInTime, source.lateCheckoutHour) : allowedLateHour(checkInTime, "16"),
      adults: adults,
      children: children,
      selectionOrder: selectionOrder,
      guests: guests,
      watchIntervalMinutes: clampInterval(source.watchIntervalMinutes),
      soundEnabled: source.soundEnabled !== false
    };
  }

  function startOfToday(now) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function validatePreferences(input, now) {
    const prefs = normalizePreferences(input);
    const errors = [];
    const warnings = [];
    const today = startOfToday(now || new Date());
    const horizon = new Date(today.getTime());
    horizon.setMonth(horizon.getMonth() + site().limits.maxMonthsAhead);
    if (prefs.searchMode === "window") {
      if (!prefs.windowStart) {
        errors.push("Choose the first day of the window.");
      } else {
        const start = parseIsoAtHour(prefs.windowStart, 0);
        if (!start || start < today) {
          errors.push("The window starts in the past.");
        } else if (start > horizon) {
          warnings.push("The booking page only opens dates about 3 months ahead.");
        }
      }
      if (prefs.stayNights > prefs.windowDays) {
        errors.push("The stay is longer than the window.");
      }
      if (!prefs.anyRoom && !prefs.selectionOrder.length) {
        errors.push("Choose at least one cottage, or allow any cottage.");
      }
    } else if (!prefs.checkInDate || !prefs.checkOutDate) {
      errors.push("Choose a check-in and a check-out date.");
    } else {
      const checkIn = parseIsoAtHour(prefs.checkInDate, 0);
      const checkOut = parseIsoAtHour(prefs.checkOutDate, 0);
      if (!checkIn || !checkOut || checkOut <= checkIn) {
        errors.push("Check-out must be after check-in.");
      } else if (checkIn < today) {
        errors.push("Check-in is in the past.");
      } else {
        const nights = countNights(prefs);
        if (nights > site().limits.maxNights) {
          errors.push(`This stay is ${nights} nights. The booking site allows at most ${site().limits.maxNights}.`);
        }
        if (checkIn > horizon) {
          warnings.push("The booking page only opens dates about 3 months ahead.");
        }
      }
      if (!prefs.selectionOrder.length && !prefs.anyRoom) {
        errors.push("Choose at least one accommodation, highest priority first.");
      }
    }
    if (prefs.anyRoom && !prefs.selectionOrder.length && !roomIdsThatFit(site(), prefs.adults).size) {
      errors.push(`No single cottage fits ${prefs.adults} adults. Tick the cottages you would combine instead.`);
    }
    const first = entryByKey(site(), prefs.selectionOrder[0]);
    if (prefs.selectionOrder.length && !first) {
      warnings.push("A saved room is not in the current cottage list. Update config/site-config.js if Isha renamed it.");
    }
    if (first) {
      const hint = occupancyHint(first.rateName);
      if (hint && prefs.adults > hint.max) {
        warnings.push(`${first.label} fits ${hint.max} adults, and you saved ${prefs.adults}.`);
      }
      if (hint && prefs.adults < hint.min) {
        warnings.push(`${first.label} is priced for ${hint.min} adults.`);
      }
    }
    const primary = prefs.guests[0];
    if (primary.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(primary.email)) {
      warnings.push("The primary email does not look complete.");
    }
    if (primary.phone && primary.phone.replace(/\D/g, "").length < 8) {
      warnings.push("The primary phone number looks short.");
    }
    return { ok: errors.length === 0, errors: errors, warnings: warnings, preferences: prefs };
  }

  function prefsFromWatchHash(hash) {
    const raw = String(hash || "").replace(/^#/, "");
    const params = new URLSearchParams(raw);
    if (params.get("isha-stay") !== "1") return null;
    const checkInDate = params.get("in") || "";
    const checkOutDate = params.get("out") || "";
    const checkInTime = params.get("t") || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkInDate) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOutDate)) return null;
    if (!site().checkInTimes.some((item) => item.value === checkInTime)) return null;
    const extendCheckout = params.get("late") === "1" && checkInTime !== "18";
    return {
      checkInDate: checkInDate,
      checkOutDate: checkOutDate,
      checkInTime: checkInTime,
      extendCheckout: extendCheckout,
      lateCheckoutHour: allowedLateHour(checkInTime, params.get("lh") || "16")
    };
  }

  function watchingUrl(prefs) {
    const normalized = normalizePreferences(prefs);
    const params = new URLSearchParams();
    params.set("isha-stay", "1");
    params.set("in", normalized.checkInDate);
    params.set("out", normalized.checkOutDate);
    params.set("t", normalized.checkInTime);
    params.set("late", normalized.extendCheckout ? "1" : "0");
    params.set("lh", normalized.lateCheckoutHour || "16");
    return `${site().urls.booking}#${params.toString()}`;
  }

  function nextCartRecord(existing, partial) {
    const current = existing && typeof existing === "object" ? existing : {};
    const extend = !!partial.extendCheckout && partial.checkInTime !== "18";
    return {
      ...current,
      checkin: ishaDateTime(partial.checkInDate, partial.checkInTime),
      checkout: ishaDateTime(partial.checkOutDate, checkoutHourFor(partial.checkInTime)),
      hotelId: site().hotelId,
      configData: Array.isArray(current.configData) ? current.configData : [],
      lateCheckout: extend,
      lateCheckoutHour: extend ? partial.lateCheckoutHour : null
    };
  }

  function parseCalendarPayload(payload) {
    const root = payload && payload.data && payload.data.data
      ? payload.data.data
      : payload && payload.data && payload.data.aggregate
        ? payload.data
        : payload && payload.aggregate
          ? payload
          : null;
    if (!root) return { aggregate: [], rooms: {} };
    const aggregate = root.aggregate && root.aggregate.availableRoomCount ? root.aggregate.availableRoomCount : [];
    const rooms = {};
    for (const room of root.allRoomTypes || []) {
      const id = String(room.roomTypeId || room.roomId || "");
      if (id) rooms[id] = room.availableRoomCount || [];
    }
    return { aggregate: aggregate, rooms: rooms };
  }

  function countsForSearch(calendar, prefs) {
    if (!calendar) return [];
    if (!prefs || !Object.keys(calendar.rooms || {}).length) return calendar.aggregate || [];
    if (!prefs.anyRoom && !(prefs.selectionOrder || []).length) return calendar.aggregate || [];
    // Ticked cottages always count. "Any cottage" adds the ones big enough for the group.
    const roomIds = new Set((prefs.selectionOrder || []).map((key) => String(key).split(":")[0]));
    if (prefs.anyRoom) roomIdsThatFit(site(), prefs.adults).forEach((id) => roomIds.add(id));
    const merged = new Map();
    roomIds.forEach((roomId) => {
      (calendar.rooms[roomId] || []).forEach((row) => {
        const date = normalizeCalendarDate(row.date);
        if (!date) return;
        merged.set(date, (merged.get(date) || 0) + (Number(row.count) || 0));
      });
    });
    return [...merged.entries()].map(([date, count]) => ({ date: date, count: count }));
  }

  function findOpening(counts, windowStart, windowDays, nights) {
    if (!windowStart || nights < 1 || windowDays < nights) return null;
    const byDate = new Map();
    for (const row of counts || []) {
      const date = normalizeCalendarDate(row.date);
      if (!date) continue;
      byDate.set(date, Number(row.count) || 0);
    }
    const lastOffset = windowDays - nights;
    for (let offset = 0; offset <= lastOffset; offset += 1) {
      const checkInDate = addDays(windowStart, offset);
      let open = true;
      for (let night = 0; night < nights; night += 1) {
        const day = addDays(checkInDate, night);
        if ((byDate.get(day) || 0) <= 0) {
          open = false;
          break;
        }
      }
      if (open) {
        return {
          checkInDate: checkInDate,
          checkOutDate: addDays(checkInDate, nights),
          nights: nights
        };
      }
    }
    return null;
  }

  function pickOffer(offers, prefs) {
    const preferred = pickStayMatch(offers, prefs && prefs.selectionOrder);
    if (preferred) return preferred;
    if (prefs && prefs.anyRoom) {
      return (offers || []).find((offer) => offer.available && fitsAdults(offer.rateName, prefs.adults)) || null;
    }
    return null;
  }

  function pickStayMatch(offers, selectionOrder) {
    for (const key of selectionOrder || []) {
      const parts = String(key).split(":");
      const roomId = parts[0];
      const ratePlanId = parts[1];
      const found = (offers || []).find(
        (offer) => offer.available && offer.roomId === roomId && offer.ratePlanId === ratePlanId
      );
      if (found) return found;
    }
    return null;
  }

  function stayKey(result) {
    const match = result && result.match;
    if (!match) return "";
    return [match.roomId, match.ratePlanId, result.checkInDate || "", result.checkOutDate || ""].join("|");
  }

  function shouldNotify(previous, next) {
    if (!next || next.status !== "available" || !next.match) return false;
    if (!previous || previous.status !== "available") return true;
    return stayKey(previous) !== stayKey(next);
  }

  function isForbiddenButtonText(text) {
    return site().forbiddenButtonPattern.test(String(text || "").replace(/\s+/g, " ").trim());
  }

  function fieldBlob(meta) {
    return [meta.label, meta.name, meta.id, meta.placeholder, meta.autocomplete, meta.type]
      .filter(Boolean)
      .join(" ");
  }

  function fieldKind(meta) {
    const type = String(meta.type || "").toLowerCase();
    if (type === "password" || type === "hidden" || type === "submit" || type === "button") return "skip";
    if (type === "file") return "file";
    const autocomplete = String(meta.autocomplete || "").toLowerCase();
    if (autocomplete.startsWith("cc-")) return "payment";
    const blob = fieldBlob(meta);
    if (site().paymentFieldPattern.test(blob)) return "payment";
    const patterns = site().guestFieldPatterns;
    for (const kind of site().guestFieldOrder) {
      const pattern = patterns[kind];
      if (pattern.types && pattern.types.includes(type)) return kind;
      if (pattern.autocomplete && pattern.autocomplete.includes(autocomplete) && autocomplete) return kind;
      const name = `${meta.name || ""} ${meta.id || ""}`;
      if (pattern.names && pattern.names.some((expression) => expression.test(name))) return kind;
      const label = `${meta.label || ""} ${meta.placeholder || ""}`;
      if (pattern.labels && pattern.labels.some((expression) => expression.test(label))) {
        if (kind === "age" && (type === "date" || type === "datetime-local")) continue;
        return kind;
      }
    }
    return "skip";
  }

  function guestValue(guest, kind) {
    if (!guest) return "";
    if (kind === "fullName") return [guest.firstName, guest.lastName].filter(Boolean).join(" ").trim();
    if (kind === "firstName") return guest.firstName || "";
    if (kind === "lastName") return guest.lastName || "";
    if (kind === "birthDate") return guest.birthDate || "";
    if (kind === "age") return guest.age || "";
    if (kind === "gender") return guest.gender || "";
    if (kind === "phone") return guest.phone || "";
    if (kind === "email") return guest.email || "";
    if (kind === "idType") return guest.idType || "";
    if (kind === "idNumber") return guest.idNumber || "";
    if (["relationship", "program", "address", "city", "state", "pincode"].includes(kind)) return guest[kind] || "";
    return "";
  }

  // Number boxes go blank if given "+91 98765 43210", and date boxes only take yyyy-mm-dd.
  function valueForField(guest, field) {
    const value = guestValue(guest, field.kind);
    if (field.kind === "birthDate" && field.type !== "date") return "";
    if (field.kind === "gender" && value === "Other" && !matchOption(field.options, value)) return "Others";
    if (field.kind === "phone" && field.type === "number") {
      const digits = value.replace(/\D/g, "").replace(/^0+/, "");
      return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
    }
    return value;
  }

  function looseMatch(candidate, wanted) {
    const left = String(candidate || "").trim().toLowerCase();
    const right = String(wanted || "").trim().toLowerCase();
    if (!left || !right) return false;
    if (left === right) return true;
    const escaped = right.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`).test(left);
  }

  function matchOption(options, wanted) {
    const list = options || [];
    const exact = list.find((option) => String(option.value).toLowerCase() === String(wanted).toLowerCase());
    if (exact) return exact.value;
    const byLabel = list.find((option) => looseMatch(option.label, wanted) || looseMatch(option.value, wanted));
    return byLabel ? byLabel.value : "";
  }

  function radioMatches(field, wanted) {
    return looseMatch(field.radioLabel, wanted) || looseMatch(field.radioValue, wanted);
  }

  // Isha locks the name and email of the signed-in primary guest. Match that block to the right saved
  // person so nobody else's date of birth lands beside it. Other blocks take the rest in order.
  function assignGuests(blocks, guests) {
    const left = guests.slice();
    const result = blocks.map((block) => {
      const fixed = (kind) => ((block.find((field) => field.kind === kind && field.fixedValue) || {}).fixedValue || "").trim().toLowerCase();
      const email = fixed("email");
      const first = fixed("firstName");
      if (!email && !first) return null;
      let at = left.findIndex((guest) => email && String(guest.email || "").trim().toLowerCase() === email);
      if (at === -1) {
        at = left.findIndex((guest) => first && String(guest.firstName || "").trim().toLowerCase().split(/\s+/)[0] === first.split(/\s+/)[0]);
      }
      return at === -1 ? "other-person" : left.splice(at, 1)[0];
    });
    return result.map((guest) => guest || left.shift());
  }

  const DETAIL_NAMES = {
    firstName: "first name", lastName: "last name", gender: "gender", birthDate: "date of birth", email: "email", phone: "phone",
    relationship: "relationship", program: "Isha program", address: "address", city: "city", state: "state", pincode: "PIN code"
  };

  function planGuestFills(fields, guests) {
    const missing = [];
    const notes = [];
    const actions = [];
    const groups = new Map();
    let sawGuestField = false;
    for (const field of fields || []) {
      if (field.kind === "file") {
        if (!notes.includes("file")) notes.push("file");
        continue;
      }
      if (!field.kind || field.kind === "skip" || field.kind === "payment") continue;
      sawGuestField = true;
      const bucket = groups.get(field.group) || [];
      bucket.push(field);
      groups.set(field.group, bucket);
    }
    if (!sawGuestField) notes.push("no-guest-fields");
    // With guest blocks on the page, anything outside them is not a guest: Isha has hidden company and GST boxes there.
    if (groups.size > 1) groups.delete(0);
    const groupIds = [...groups.keys()].sort((a, b) => a - b);
    const assigned = assignGuests(groupIds.map((id) => groups.get(id)), guests || []);
    groupIds.forEach((groupId, index) => {
      if (assigned[index] === "other-person") {
        if (!notes.includes("account-guest")) notes.push("account-guest");
        return;
      }
      const guest = assigned[index];
      if (!guest) {
        if (!notes.includes("extra-blocks")) notes.push("extra-blocks");
        missing.push(`Guest ${index + 1}: nobody saved yet`);
        return;
      }
      const inGroup = groups.get(groupId);
      const splitName = inGroup.some((field) => field.kind === "firstName" || field.kind === "lastName");
      const used = new Set();
      const blanks = [];
      for (const field of inGroup) {
        if (field.kind === "fullName" && splitName) continue;
        if (used.has(field.kind)) continue;
        if (field.locked) {
          used.add(field.kind);
          continue;
        }
        const value = valueForField(guest, field);
        if (!value) {
          // The first guest is usually the primary guest, who is not asked for a relationship.
          const expected = DETAIL_NAMES[field.kind] && !(field.kind === "relationship" && index === 0);
          if (expected && !field.hasValue && !blanks.includes(DETAIL_NAMES[field.kind])) blanks.push(DETAIL_NAMES[field.kind]);
          continue;
        }
        if (field.control === "radio") {
          if (!radioMatches(field, value)) continue;
          actions.push({ key: field.key, value: field.radioValue, control: "radio", kind: field.kind, group: groupId });
          used.add(field.kind);
          continue;
        }
        if (field.control === "select") {
          const chosen = matchOption(field.options, value);
          if (!chosen) continue;
          actions.push({ key: field.key, value: chosen, control: "select", kind: field.kind, group: groupId });
          used.add(field.kind);
          continue;
        }
        actions.push({ key: field.key, value: value, control: "text", kind: field.kind, group: groupId });
        used.add(field.kind);
      }
      if (blanks.length) missing.push(`Guest ${index + 1}: ${blanks.join(", ")}`);
    });
    const savedGuests = (guests || []).filter((guest) => guestValue(guest, "fullName") || guest.email || guest.phone);
    if (savedGuests.length > groupIds.length && groupIds.length > 0 && !notes.includes("unplaced-guests")) {
      notes.push("unplaced-guests");
    }
    return { actions: actions, notes: notes, missing: missing };
  }

  function elementText(element) {
    return String(element && element.textContent ? element.textContent : "").replace(/\s+/g, " ").trim();
  }

  function cssIdent(id) {
    if (/^[A-Za-z_][\w-]*$/.test(id)) return id;
    if (typeof CSS !== "undefined" && CSS.escape) return CSS.escape(id);
    return id.replace(/[^A-Za-z0-9_-]/g, "");
  }

  function labelText(doc, element) {
    const aria = element.getAttribute("aria-label");
    if (aria) return aria.trim();
    const labelledBy = element.getAttribute("aria-labelledby");
    if (labelledBy && doc.getElementById) {
      const label = doc.getElementById(labelledBy.split(/\s+/)[0]);
      if (label) return elementText(label);
    }
    if (element.id) {
      const explicit = doc.querySelector(`label[for="${cssIdent(element.id)}"]`);
      if (explicit) return elementText(explicit);
    }
    const wrap = element.closest && element.closest("label");
    if (wrap) return elementText(wrap);
    return element.getAttribute("placeholder") || "";
  }

  function fillableElements(doc) {
    return [...doc.querySelectorAll("input, select, textarea")].filter((element) => {
      if (!element.closest) return true;
      return !element.closest("#isha-stay-helper-root, #login_form, .lei-bookwidget, .order-cart, .proceed-checkout-buttons");
    });
  }

  function collectFieldMetas(doc) {
    const nodes = fillableElements(doc);
    const containers = [];
    function groupIndex(element) {
      const container = element.closest(
        "[data-guest-index], fieldset, .guest, .guest-details, .guest-block, .traveller, .traveler, .visitor, .accordion-item"
      );
      if (!container) return 0;
      let index = containers.indexOf(container);
      if (index === -1) {
        containers.push(container);
        index = containers.length - 1;
      }
      return index + 1;
    }
    const fields = [];
    const radios = new Set();
    nodes.forEach((element) => {
      const type = (element.getAttribute("type") || element.type || "").toLowerCase();
      if (type === "radio") {
        const name = element.getAttribute("name") || "";
        const radioKey = `${groupIndex(element)}:${name}`;
        if (radios.has(`${radioKey}:${element.value}:${elementText(element)}`)) return;
        radios.add(`${radioKey}:${element.value}:${elementText(element)}`);
      }
      const meta = {
        key: String(fields.length),
        type: type,
        name: element.getAttribute("name") || "",
        id: element.id || "",
        label: labelText(doc, element),
        placeholder: element.getAttribute("placeholder") || "",
        autocomplete: element.getAttribute("autocomplete") || "",
        group: groupIndex(element),
        locked: !!(element.readOnly || element.disabled),
        hasValue: !!element.value,
        fixedValue: element.readOnly ? String(element.value || "") : "",
        control: element.tagName === "SELECT" ? "select" : type === "radio" ? "radio" : "text",
        radioValue: type === "radio" ? element.value : "",
        radioLabel: type === "radio" ? labelText(doc, element) : "",
        options:
          element.tagName === "SELECT"
            ? [...element.options].map((option) => ({ value: option.value, label: elementText(option) }))
            : []
      };
      meta.kind = fieldKind(meta);
      fields.push(meta);
    });
    return fields;
  }

  function scrapeOffers(doc, selectors) {
    const offers = [];
    doc.querySelectorAll(selectors.roomItem).forEach((room) => {
      const roomId = room.getAttribute("data-roomid") || "";
      const name = elementText(room.querySelector(selectors.roomTitle));
      room.querySelectorAll(selectors.mealPlan).forEach((plan) => {
        const button = plan.querySelector(`${selectors.addButton}.${selectors.availableButtonClass}`);
        const anyButton = plan.querySelector(selectors.addButton);
        offers.push({
          roomId: roomId,
          ratePlanId: plan.getAttribute("data-meal-plan-id") || "",
          name: name,
          rateName: elementText(plan.querySelector(selectors.mealPlanKey)),
          priceText: elementText(plan.querySelector(selectors.mealPlanPrice)),
          available: !!(button && !plan.querySelector(selectors.waitlist)),
          buttonText: elementText(anyButton)
        });
      });
    });
    return offers;
  }

  function resultsReady(doc, selectors) {
    const plans = [...doc.querySelectorAll(`${selectors.roomArchive} ${selectors.mealPlan}`)];
    if (!plans.length) return false;
    return plans.some((plan) => {
      const combos = plan.closest(selectors.combos);
      if (combos && combos.classList.contains("d-none")) return false;
      const button = plan.querySelector(selectors.addButton);
      if (!button) return false;
      const text = elementText(button);
      return button.classList.contains(selectors.availableButtonClass) || text === "Not Available" || button.classList.contains("waitlist");
    });
  }

  function describeOffer(match) {
    if (!match) return "";
    const price = match.priceText && !/checking price/i.test(match.priceText) ? ` (${match.priceText})` : "";
    return `${match.name} — ${match.rateName}${price}`;
  }

  root.IshaStay = {
    emptyGuest: emptyGuest,
    defaultWatcher: defaultWatcher,
    defaultPreferences: defaultPreferences,
    clampInterval: clampInterval,
    checkoutHourFor: checkoutHourFor,
    checkoutLabelFor: checkoutLabelFor,
    checkInLabel: checkInLabel,
    isoToDmy: isoToDmy,
    addDays: addDays,
    looseDmy: looseDmy,
    parseCalendarPayload: parseCalendarPayload,
    countsForSearch: countsForSearch,
    findOpening: findOpening,
    pickOffer: pickOffer,
    ishaDateTime: ishaDateTime,
    countNights: countNights,
    catalogEntries: catalogEntries,
    orderedCatalog: orderedCatalog,
    entryByKey: entryByKey,
    occupancyHint: occupancyHint,
    fitsAdults: fitsAdults,
    normalizeGuest: normalizeGuest,
    normalizePreferences: normalizePreferences,
    validatePreferences: validatePreferences,
    prefsFromWatchHash: prefsFromWatchHash,
    watchingUrl: watchingUrl,
    nextCartRecord: nextCartRecord,
    pickStayMatch: pickStayMatch,
    stayKey: stayKey,
    shouldNotify: shouldNotify,
    isForbiddenButtonText: isForbiddenButtonText,
    fieldKind: fieldKind,
    planGuestFills: planGuestFills,
    fillableElements: fillableElements,
    collectFieldMetas: collectFieldMetas,
    scrapeOffers: scrapeOffers,
    resultsReady: resultsReady,
    describeOffer: describeOffer
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
