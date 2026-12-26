// Runs on cottage.isha.in and visit.isha.in.
// Sets dates, reads the page's own availability result, and fills guest fields.
// Never submits login, never clicks pay, and never calls the booking API itself.
(function () {
  primeCartFromHash();

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || (message.type !== "run-check" && message.type !== "fill-form")) return false;
    const job = message.type === "fill-form" ? fillForm(message.preferences) : runCheck(message.preferences, false);
    job
      .then((result) => sendResponse(result))
      .catch((error) => {
        sendResponse({
          ok: false,
          status: "error",
          message: error.message || String(error),
          checkedAt: new Date().toISOString()
        });
      });
    return true;
  });

  function primeCartFromHash() {
    try {
      const partial = IshaStay.prefsFromWatchHash(location.hash);
      if (!partial) return;
      const key = ISHA_SITE.cartStorageKey;
      let existing = null;
      try {
        existing = JSON.parse(localStorage.getItem(key) || "null");
      } catch (error) {
        existing = null;
      }
      localStorage.setItem(key, JSON.stringify(IshaStay.nextCartRecord(existing, partial)));
      history.replaceState(null, "", location.pathname + location.search);
    } catch (error) {
      // A blocked storage write just means the page will load its own default dates.
    }
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function pageHost() {
    return location.hostname;
  }

  function $(selector) {
    return document.querySelector(selector);
  }

  function userIsTyping() {
    const element = document.activeElement;
    if (!element || element === document.body || element === document.documentElement) return false;
    if (element.closest && element.closest("#isha-stay-helper-root")) return false;
    return element.matches("input, textarea, select, [contenteditable='true']");
  }

  function modalText() {
    const modal = $(ISHA_SITE.selectors.alertModal);
    if (!modal || !modal.classList.contains("show")) return "";
    const body = modal.querySelector(".modal-body");
    return body ? body.textContent.replace(/\s+/g, " ").trim() : "";
  }

  async function waitForPicker() {
    const start = Date.now();
    // flatpickr's _flatpickr object lives in the page world and is invisible here.
    // The class it adds to the input is on the shared DOM, and the site's
    // Check Availability handler reads the input's value, not the picker object.
    while (Date.now() - start < 15000) {
      const input = $(ISHA_SITE.selectors.checkInDate);
      const checkout = $(ISHA_SITE.selectors.checkOutDate);
      if (input && checkout && input.classList.contains("flatpickr-input")) return input;
      await delay(100);
    }
    const input = $(ISHA_SITE.selectors.checkInDate);
    if (input) return input;
    throw new Error("The booking date fields did not load. Refresh the cottage page and try again.");
  }

  function setPicker(input, iso) {
    const display = IshaStay.isoToDmy(iso);
    if (!display) throw new Error("A stay date is missing.");
    if (input.value === display) return false;
    input.value = display;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function setControl(element, value) {
    if (!element || String(element.value) === String(value)) return false;
    element.value = String(value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function searchMatches(prefs) {
    const checkIn = $(ISHA_SITE.selectors.checkInDate);
    const checkOut = $(ISHA_SITE.selectors.checkOutDate);
    const time = $(ISHA_SITE.selectors.checkInTime);
    const extend = $(ISHA_SITE.selectors.extendCheckout);
    if (!checkIn || !checkOut || !time || !extend) return false;
    if (checkIn.value !== IshaStay.isoToDmy(prefs.checkInDate)) return false;
    if (checkOut.value !== IshaStay.isoToDmy(prefs.checkOutDate)) return false;
    if (String(time.value) !== String(prefs.checkInTime)) return false;
    const wantExtend = !!prefs.extendCheckout && prefs.checkInTime !== "18";
    if (extend.checked !== wantExtend) return false;
    if (wantExtend) {
      const late = $(ISHA_SITE.selectors.lateCheckout);
      if (!late || String(late.value) !== String(prefs.lateCheckoutHour)) return false;
    }
    return true;
  }

  function applySearch(prefs) {
    const changedIn = setPicker($(ISHA_SITE.selectors.checkInDate), prefs.checkInDate);
    const changedOut = setPicker($(ISHA_SITE.selectors.checkOutDate), prefs.checkOutDate);
    const changedTime = setControl($(ISHA_SITE.selectors.checkInTime), prefs.checkInTime);
    const extend = $(ISHA_SITE.selectors.extendCheckout);
    const wantExtend = !!prefs.extendCheckout && prefs.checkInTime !== "18";
    let changedExtend = false;
    if (extend && extend.checked !== wantExtend) {
      extend.checked = wantExtend;
      extend.dispatchEvent(new Event("change", { bubbles: true }));
      changedExtend = true;
    }
    let changedLate = false;
    if (wantExtend) {
      changedLate = setControl($(ISHA_SITE.selectors.lateCheckout), prefs.lateCheckoutHour);
    }
    return changedIn || changedOut || changedTime || changedExtend || changedLate || !searchMatches(prefs);
  }

  function forbidden(element) {
    if (!element) return true;
    const selectors = ISHA_SITE.selectors;
    if (element.closest(selectors.loginForm)) return true;
    if (element.closest(selectors.proceed)) return true;
    if (element.closest("form[action*='ishalogin'], form[action*='payment']")) return true;
    if (element.matches(selectors.checkButton)) return false;
    const text = (element.innerText || element.value || "").replace(/\s+/g, " ").trim();
    return IshaStay.isForbiddenButtonText(text);
  }

  async function clickSearch() {
    const button = $(ISHA_SITE.selectors.checkButton);
    if (!button || forbidden(button)) {
      throw new Error("The availability button was not found, so nothing was submitted.");
    }
    const started = Date.now();
    while (button.disabled && Date.now() - started < 15000) await delay(100);
    if (button.disabled) throw new Error("The availability button stayed disabled.");
    button.click();
    let sawDisabled = false;
    const clickedAt = Date.now();
    while (Date.now() - clickedAt < 20000) {
      const modal = modalText();
      if (modal) {
        button.disabled = false;
        throw new Error(modal);
      }
      if (button.disabled) sawDisabled = true;
      if (sawDisabled && !button.disabled && IshaStay.resultsReady(document, ISHA_SITE.selectors)) return;
      await delay(150);
    }
    throw new Error("The availability check timed out. Try again in a minute.");
  }

  async function ensureResults(prefs, interactive) {
    if (!$(ISHA_SITE.selectors.bookingForm)) {
      const overseas = pageHost() === ISHA_SITE.hosts.overseas;
      return {
        ok: false,
        status: "error",
        message: overseas ? ISHA_SITE.messages.overseas : ISHA_SITE.messages.noForm
      };
    }
    if (!interactive && userIsTyping()) {
      return {
        ok: true,
        status: "skipped",
        message: "Skipped this check because you are typing on the booking page."
      };
    }
    if (!interactive && document.querySelector(ISHA_SITE.selectors.cartLine)) {
      return {
        ok: true,
        status: "skipped",
        message: "Paused because a room is in your cart. Finish or empty the cart to resume watching."
      };
    }
    await waitForPicker();
    const changed = applySearch(prefs);
    const freshLoad = performance.now() < 25000;
    if (!changed && freshLoad) {
      const waitUntil = Date.now() + 20000;
      while (Date.now() < waitUntil && !IshaStay.resultsReady(document, ISHA_SITE.selectors)) {
        await delay(200);
      }
      if (IshaStay.resultsReady(document, ISHA_SITE.selectors) && searchMatches(prefs)) {
        return { ok: true, refreshed: false };
      }
    }
    if (!interactive && userIsTyping()) {
      return {
        ok: true,
        status: "skipped",
        message: "Skipped this check because you are typing on the booking page."
      };
    }
    await clickSearch();
    return { ok: true, refreshed: true };
  }

  function readOffers(prefs) {
    const offers = IshaStay.scrapeOffers(document, ISHA_SITE.selectors);
    const match = IshaStay.pickOffer(offers, prefs);
    return { offers: offers, match: match };
  }

  async function fetchCalendar(prefs) {
    const end = IshaStay.addDays(prefs.windowStart, prefs.windowDays - 1);
    const response = await fetch(location.origin + ISHA_SITE.calendarPath, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        checkin: IshaStay.looseDmy(prefs.windowStart),
        checkout: IshaStay.looseDmy(end)
      })
    });
    if (!response.ok) throw new Error("The availability calendar did not respond.");
    return response.json();
  }

  async function runWindowCheck(prefs, interactive) {
    if (!$(ISHA_SITE.selectors.bookingForm)) {
      const overseas = pageHost() === ISHA_SITE.hosts.overseas;
      return resultShell(prefs, "error", overseas ? ISHA_SITE.messages.overseas : ISHA_SITE.messages.noForm);
    }
    if (!interactive && userIsTyping()) {
      return resultShell(prefs, "skipped", "Skipped this check because you are typing on the booking page.", { refreshed: false });
    }
    let payload;
    try {
      payload = await fetchCalendar(prefs);
    } catch (error) {
      return resultShell(prefs, "error", error.message || "The availability calendar did not respond.");
    }
    const opening = IshaStay.findOpening(
      IshaStay.countsForSearch(IshaStay.parseCalendarPayload(payload), prefs),
      prefs.windowStart,
      prefs.windowDays,
      prefs.stayNights
    );
    const end = IshaStay.addDays(prefs.windowStart, prefs.windowDays - 1);
    if (!opening) {
      const who = prefs.anyRoom ? `any cottage that fits ${prefs.adults} ${prefs.adults === 1 ? "adult" : "adults"}` : "your chosen cottages";
      const nights = `${prefs.stayNights}-night stay`;
      const message = `No ${nights} is open for ${who} between ${IshaStay.isoToDmy(prefs.windowStart)} and ${IshaStay.isoToDmy(end)}.`;
      return resultShell(prefs, "unavailable", message, { match: null, refreshed: false, checkInDate: "", checkOutDate: "" });
    }
    const dated = Object.assign({}, prefs, {
      checkInDate: opening.checkInDate,
      checkOutDate: opening.checkOutDate
    });
    const ready = await ensureResults(dated, interactive);
    if (ready.status === "skipped" || ready.ok === false) {
      return Object.assign(resultShell(dated, ready.status || "error", ready.message), { refreshed: false });
    }
    const found = readOffers(dated);
    if (!found.match) {
      const message = `The day calendar shows space on ${IshaStay.isoToDmy(opening.checkInDate)}, but nothing is bookable for the ${IshaStay.checkInLabel(prefs.checkInTime)} slot.`;
      return resultShell(dated, "unavailable", message, { match: null, refreshed: !!ready.refreshed });
    }
    const message = `${IshaStay.describeOffer(found.match)} is available ${IshaStay.isoToDmy(opening.checkInDate)} to ${IshaStay.isoToDmy(opening.checkOutDate)}, inside your ${prefs.windowDays}-day window.`;
    showIshaBanner(
      [message, "Review the page and continue yourself. This helper will not sign in or pay."],
      IshaStay.stayKey({ match: found.match, checkInDate: opening.checkInDate, checkOutDate: opening.checkOutDate })
    );
    return resultShell(dated, "available", message, { match: found.match, refreshed: !!ready.refreshed });
  }

  function resultShell(prefs, status, message, extra) {
    return {
      ok: status !== "error",
      status: status,
      message: message,
      checkedAt: new Date().toISOString(),
      checkInDate: prefs.checkInDate,
      checkOutDate: prefs.checkOutDate,
      ...extra
    };
  }

  async function runCheck(preferences, interactive) {
    const prefs = IshaStay.normalizePreferences(preferences);
    if (prefs.searchMode === "window") return runWindowCheck(prefs, interactive);
    const ready = await ensureResults(prefs, interactive);
    if (ready.status === "skipped" || ready.ok === false) return { ...resultShell(prefs, ready.status, ready.message), refreshed: false };
    const found = readOffers(prefs);
    if (found.match) {
      const message = `${IshaStay.describeOffer(found.match)} is available for ${IshaStay.isoToDmy(prefs.checkInDate)} to ${IshaStay.isoToDmy(prefs.checkOutDate)}.`;
      showIshaBanner(
        [message, "Review the page and continue yourself. This helper will not sign in or pay."],
        IshaStay.stayKey({ match: found.match, checkInDate: prefs.checkInDate, checkOutDate: prefs.checkOutDate })
      );
      return resultShell(prefs, "available", message, { match: found.match, refreshed: !!ready.refreshed });
    }
    const labels = prefs.selectionOrder
      .map((key) => IshaStay.entryByKey(ISHA_SITE, key))
      .filter(Boolean)
      .slice(0, 3)
      .map((entry) => entry.label);
    const message = `Not available yet for ${IshaStay.isoToDmy(prefs.checkInDate)} to ${IshaStay.isoToDmy(prefs.checkOutDate)}. Checked ${labels.join("; ") || "your list"}.`;
    return resultShell(prefs, "unavailable", message, { match: null, refreshed: !!ready.refreshed });
  }

  function cartLine(match) {
    return document.querySelector(
      `${ISHA_SITE.selectors.cartLine}[data-room-id="${CSS.escape(match.roomId)}"][data-rateplan-id="${CSS.escape(match.ratePlanId)}"]`
    );
  }

  function closestOption(select, wanted) {
    const options = [...select.options].map((option) => Number(option.value)).filter((value) => !Number.isNaN(value));
    if (!options.length) return "";
    if (options.includes(wanted)) return String(wanted);
    const sorted = options.slice().sort((a, b) => a - b);
    const clamped = Math.min(sorted[sorted.length - 1], Math.max(sorted[0], wanted));
    const nearest = sorted.reduce((best, value) => (Math.abs(value - clamped) < Math.abs(best - clamped) ? value : best));
    return String(nearest);
  }

  async function addMatchToCart(match, prefs) {
    const existing = cartLine(match);
    if (!existing) {
      const room = document.querySelector(
        `${ISHA_SITE.selectors.roomItem}[data-roomid="${CSS.escape(match.roomId)}"]`
      );
      const plan = room && room.querySelector(`${ISHA_SITE.selectors.mealPlan}[data-meal-plan-id="${CSS.escape(match.ratePlanId)}"]`);
      const button = plan && plan.querySelector(`${ISHA_SITE.selectors.addButton}.${ISHA_SITE.selectors.availableButtonClass}`);
      if (!button || forbidden(button)) {
        throw new Error("The room looked available, but its Add button could not be used.");
      }
      button.click();
      const until = Date.now() + 8000;
      while (Date.now() < until && !cartLine(match)) await delay(150);
    }
    const line = cartLine(match);
    if (!line) {
      return { added: false, note: "The room looked available, but the cart did not update. Use the Add button yourself." };
    }
    const adultSelect = line.querySelector(ISHA_SITE.selectors.adultSelect);
    const childSelect = line.querySelector(ISHA_SITE.selectors.childSelect);
    let occupancyNote = "";
    if (adultSelect) {
      const next = closestOption(adultSelect, prefs.adults);
      setControl(adultSelect, next);
      if (next && Number(next) !== prefs.adults) {
        occupancyNote = `This rate plan allows ${next} adults here, so the adult count was set to ${next}.`;
      }
    }
    if (childSelect) setControl(childSelect, closestOption(childSelect, prefs.children));
    line.scrollIntoView({ block: "center", behavior: "smooth" });
    return { added: true, note: occupancyNote };
  }

  function setNativeValue(element, value) {
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
    if (descriptor && descriptor.set) descriptor.set.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function applyGuestFills(prefs) {
    const metas = IshaStay.collectFieldMetas(document);
    const plan = IshaStay.planGuestFills(metas, prefs.guests);
    const controls = IshaStay.fillableElements(document);
    for (const action of plan.actions) {
      const element = controls[Number(action.key)];
      if (!element || forbidden(element)) continue;
      if (action.control === "radio") {
        element.checked = true;
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
        continue;
      }
      if (action.control === "select") {
        setControl(element, action.value);
        continue;
      }
      if (element.tagName === "SELECT") setControl(element, action.value);
      else setNativeValue(element, action.value);
    }
    plan.notes.missing = plan.missing;
    return plan.notes;
  }

  function fillMessage(match, cart, notes) {
    const parts = [];
    if (match && cart.added) parts.push(`Added ${IshaStay.describeOffer(match)} to the cart.`);
    else if (match) parts.push(cart.note);
    else parts.push("None of the chosen cottages are available, so nothing was added.");
    if (cart.note && match && cart.added) parts.push(cart.note);
    if (notes.includes("no-guest-fields")) {
      parts.push("Guest fields are not on this page yet. Sign in yourself when the site asks. The helper will not log in.");
    } else {
      parts.push("Guest details that matched fields on this page were filled. Please review them.");
    }
    if (notes.includes("file")) parts.push("The ID document upload is left for you. This helper does not attach files.");
    if (notes.includes("unplaced-guests")) parts.push("Extra saved guests were not filled because this page has fewer guest blocks.");
    parts.push("Stop here to review. The helper will not press Login, Pay, or confirm the booking.");
    return parts.filter(Boolean).join(" ");
  }

  async function fillForm(preferences) {
    const prefs = IshaStay.normalizePreferences(preferences);
    if (!$(ISHA_SITE.selectors.bookingForm)) {
      const notes = applyGuestFills(prefs);
      const overseas = pageHost() === ISHA_SITE.hosts.overseas;
      if (notes.includes("no-guest-fields")) {
        return resultShell(prefs, "error", overseas ? ISHA_SITE.messages.overseas : ISHA_SITE.messages.noForm);
      }
      const parts = ["Guest details that matched this page were filled."];
      if (notes.missing.length) {
        parts.push(`Not filled because they are not saved in the extension's settings: ${notes.missing.join("; ")}. Add them there, save, then press Fill form again.`);
      }
      if (notes.includes("account-guest")) parts.push("Isha filled one guest from your account who is not in your saved list, so that guest was left alone.");
      if (document.querySelector(".guest-primary") && !document.querySelector(".guest-primary:checked")) {
        parts.push("Next, tick Is Primary Guest for the main guest, then press Fill form again to add the address.");
      }
      parts.push("Purpose of visit and the terms are yours to choose. Review everything, then continue and pay yourself.");
      const message = parts.join(" ");
      showIshaBanner([message]);
      return resultShell(prefs, "unavailable", message, { match: null, refreshed: false, filled: true });
    }
    if (prefs.searchMode === "window") {
      const scan = await runWindowCheck(prefs, true);
      if (scan.status !== "available" || !scan.match) {
        showIshaBanner([scan.message]);
        return scan;
      }
      const dated = Object.assign({}, prefs, { checkInDate: scan.checkInDate, checkOutDate: scan.checkOutDate });
      const cart = await addMatchToCart(scan.match, dated);
      const guestNotes = applyGuestFills(dated);
      const filled = fillMessage(scan.match, cart, guestNotes);
      showIshaBanner([filled]);
      return resultShell(dated, "available", filled, { match: scan.match, refreshed: !!scan.refreshed, filled: true });
    }
    const ready = await ensureResults(prefs, true);
    if (ready.ok === false) return resultShell(prefs, "error", ready.message);
    const found = readOffers(prefs);
    let cart = { added: false, note: "" };
    if (found.match) cart = await addMatchToCart(found.match, prefs);
    const notes = applyGuestFills(prefs);
    const message = fillMessage(found.match, cart, notes);
    showIshaBanner([message]);
    const status = found.match ? "available" : "unavailable";
    return resultShell(prefs, status, message, { match: found.match, refreshed: !!ready.refreshed, filled: true });
  }
})();
