const GENDERS = ["", "Female", "Male", "Other", "Prefer not to say"];
const ID_TYPES = ["", "Aadhaar", "Driving Licence", "Voter ID", "Passport", "OCI card", "Other"];

const RELATIONSHIPS = ["", ...ISHA_SITE.relationships];
const PROGRAMS = ["", ...ISHA_SITE.programs];
const STATES = ["", ...ISHA_SITE.states];

const form = document.querySelector("#prefs");
const roomList = document.querySelector("#room-list");
const guestList = document.querySelector("#guest-list");
const saveStatus = document.querySelector("#save-status");
const alerts = document.querySelector("#form-alerts");
const staySummary = document.querySelector("#stay-summary");

document.querySelector("#checkInTime").append(
  ...ISHA_SITE.checkInTimes.map((slot) => {
    const option = document.createElement("option");
    option.value = slot.value;
    option.textContent = `${slot.label} check-in, ${slot.checkoutLabel} checkout`;
    return option;
  })
);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  save().catch((error) => {
    saveStatus.textContent = error.message || "Could not save.";
  });
});

document.querySelector("#add-guest").addEventListener("click", () => {
  const guests = readGuests();
  if (guests.length >= ISHA_SITE.limits.maxGuests) return;
  guests.push(IshaStay.emptyGuest());
  renderGuests(guests);
});

["checkInDate", "checkOutDate", "checkInTime", "adults", "children", "extendCheckout", "lateCheckoutHour", "windowStart", "windowDays", "stayNights"].forEach((id) => {
  document.getElementById(id).addEventListener("input", refreshStayChrome);
  document.getElementById(id).addEventListener("change", refreshStayChrome);
});

document.querySelectorAll('input[name="searchMode"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    if (document.getElementById("modeWindow").checked) {
      if (!document.getElementById("windowDays").value) document.getElementById("windowDays").value = "15";
      if (!readSelection().length) document.getElementById("anyRoom").checked = true;
    }
    refreshStayChrome();
  });
});

document.getElementById("anyRoom").addEventListener("change", refreshStayChrome);

roomList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const row = button.closest(".room-row");
  if (!row) return;
  if (button.dataset.move === "up" && row.previousElementSibling) {
    row.parentElement.insertBefore(row, row.previousElementSibling);
  }
  if (button.dataset.move === "down" && row.nextElementSibling) {
    row.parentElement.insertBefore(row.nextElementSibling, row);
  }
  refreshMoveButtons();
});

init().catch((error) => {
  alerts.textContent = error.message || "Could not load saved preferences.";
});

async function init() {
  const data = await chrome.storage.local.get("preferences");
  const prefs = IshaStay.normalizePreferences(data.preferences);
  writeForm(prefs);
  window.__ishaOptionsReady = true;
}

function writeForm(prefs) {
  document.getElementById(prefs.searchMode === "window" ? "modeWindow" : "modeExact").checked = true;
  document.querySelector("#checkInDate").value = prefs.checkInDate;
  document.querySelector("#checkOutDate").value = prefs.checkOutDate;
  document.querySelector("#windowStart").value = prefs.windowStart;
  document.querySelector("#windowDays").value = String(prefs.windowDays);
  document.querySelector("#stayNights").value = String(prefs.stayNights);
  document.querySelector("#anyRoom").checked = prefs.anyRoom;
  document.querySelector("#checkInTime").value = prefs.checkInTime;
  document.querySelector("#adults").value = String(prefs.adults);
  document.querySelector("#children").value = String(prefs.children);
  document.querySelector("#extendCheckout").checked = prefs.extendCheckout;
  fillLateChoices(prefs.checkInTime, prefs.lateCheckoutHour);
  document.querySelector("#watchInterval").value = String(prefs.watchIntervalMinutes);
  document.querySelector("#soundEnabled").checked = prefs.soundEnabled;
  renderRooms(prefs);
  renderGuests(prefs.guests);
  refreshStayChrome();
}

function renderRooms(prefs) {
  roomList.replaceChildren();
  const selected = new Set(prefs.selectionOrder);
  for (const entry of IshaStay.orderedCatalog(ISHA_SITE, prefs.selectionOrder)) {
    const row = document.createElement("li");
    row.className = "room-row";
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.dataset.key = entry.key;
    box.checked = selected.has(entry.key);
    label.append(box, document.createTextNode(` ${entry.label}`));
    const movers = document.createElement("div");
    movers.className = "movers";
    movers.append(moveButton("Up", "up"), moveButton("Down", "down"));
    row.append(label, movers);
    roomList.append(row);
  }
  refreshMoveButtons();
}

function moveButton(text, direction) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.move = direction;
  button.textContent = text;
  return button;
}

function refreshMoveButtons() {
  const rows = [...roomList.children];
  rows.forEach((row, index) => {
    row.querySelector('[data-move="up"]').disabled = index === 0;
    row.querySelector('[data-move="down"]').disabled = index === rows.length - 1;
  });
}

function renderGuests(guests) {
  guestList.replaceChildren();
  guests.forEach((guest, index) => {
    const card = document.createElement("article");
    card.className = "guest";
    card.dataset.index = String(index);
    const head = document.createElement("div");
    head.className = "guest-head";
    const title = document.createElement("strong");
    title.textContent = index === 0 ? "Primary guest" : `Guest ${index + 1}`;
    head.append(title);
    if (guests.length > 1) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ghost";
      remove.textContent = "Remove";
      remove.addEventListener("click", () => {
        const next = readGuests();
        next.splice(index, 1);
        renderGuests(next);
      });
      head.append(remove);
    }
    const grid = document.createElement("div");
    grid.className = "guest-grid";
    grid.append(
      field(index, "firstName", "First name", guest.firstName, "text", "given-name"),
      field(index, "lastName", "Last name", guest.lastName, "text", "family-name"),
      field(index, "birthDate", "Date of birth", guest.birthDate, "date", "bday"),
      field(index, "age", "Age", guest.age, "number", "off"),
      selectField(index, "gender", "Gender", guest.gender, GENDERS),
      field(index, "phone", "Phone", guest.phone, "tel", "tel"),
      field(index, "email", "Email", guest.email, "email", "email"),
      selectField(index, "idType", "ID type", guest.idType, ID_TYPES),
      field(index, "idNumber", "ID number", guest.idNumber, "text", "off"),
      selectField(index, "program", "Isha program attended", guest.program, PROGRAMS),
      selectField(index, "relationship", "Relationship to primary guest", guest.relationship, RELATIONSHIPS),
      field(index, "address", "Address (primary guest)", guest.address, "text", "street-address"),
      field(index, "city", "City (primary guest)", guest.city, "text", "address-level2"),
      selectField(index, "state", "State (primary guest)", guest.state, STATES),
      field(index, "pincode", "PIN code (primary guest)", guest.pincode, "text", "postal-code")
    );
    card.append(head, grid);
    guestList.append(card);
  });
}

function field(index, name, labelText, value, type, autocomplete) {
  const label = document.createElement("label");
  label.textContent = labelText;
  const input = document.createElement("input");
  input.id = `guest-${index}-${name}`;
  input.dataset.name = name;
  input.type = type;
  input.value = value || "";
  input.autocomplete = autocomplete;
  if (name === "birthDate") {
    input.min = "1900-01-01";
    input.max = new Date().toISOString().slice(0, 10);
  }
  if (name === "age") {
    input.min = "0";
    input.max = "120";
    input.inputMode = "numeric";
  }
  if (name === "idNumber") input.spellcheck = false;
  label.append(input);
  return label;
}

function selectField(index, name, labelText, value, choices) {
  const label = document.createElement("label");
  label.textContent = labelText;
  const select = document.createElement("select");
  select.id = `guest-${index}-${name}`;
  select.dataset.name = name;
  for (const choice of choices) {
    const option = document.createElement("option");
    option.value = choice;
    option.textContent = choice || "Not set";
    select.append(option);
  }
  select.value = choices.includes(value) ? value : "";
  label.append(select);
  return label;
}

function readGuests() {
  return [...guestList.querySelectorAll(".guest")].map((card) => {
    const guest = IshaStay.emptyGuest();
    card.querySelectorAll("[data-name]").forEach((input) => {
      guest[input.dataset.name] = input.value;
    });
    return guest;
  });
}

function readSelection() {
  return [...roomList.querySelectorAll("input[type=checkbox]:checked")].map((box) => box.dataset.key);
}

function readForm() {
  return {
    searchMode: document.getElementById("modeWindow").checked ? "window" : "exact",
    checkInDate: document.querySelector("#checkInDate").value,
    checkOutDate: document.querySelector("#checkOutDate").value,
    windowStart: document.querySelector("#windowStart").value,
    windowDays: document.querySelector("#windowDays").value,
    stayNights: document.querySelector("#stayNights").value,
    anyRoom: document.querySelector("#anyRoom").checked,
    checkInTime: document.querySelector("#checkInTime").value,
    extendCheckout: document.querySelector("#extendCheckout").checked,
    lateCheckoutHour: document.querySelector("#lateCheckoutHour").value,
    adults: document.querySelector("#adults").value,
    children: document.querySelector("#children").value,
    selectionOrder: readSelection(),
    guests: readGuests(),
    watchIntervalMinutes: document.querySelector("#watchInterval").value,
    soundEnabled: document.querySelector("#soundEnabled").checked
  };
}

function fillLateChoices(slot, selected) {
  const late = document.querySelector("#lateCheckoutHour");
  const choices = ISHA_SITE.lateCheckoutChoices[slot] || [];
  late.replaceChildren();
  for (const choice of choices) {
    const option = document.createElement("option");
    option.value = choice.value;
    option.textContent = choice.label;
    late.append(option);
  }
  if (selected && [...late.options].some((option) => option.value === selected)) late.value = selected;
  return choices;
}

function refreshStayChrome() {
  const slot = document.querySelector("#checkInTime").value;
  const late = document.querySelector("#lateCheckoutHour");
  const choices = fillLateChoices(slot, late.value);
  const extend = document.querySelector("#extendCheckout");
  const blocked = choices.length === 0;
  extend.disabled = blocked;
  if (blocked) extend.checked = false;
  late.disabled = blocked || !extend.checked;
  const prefs = IshaStay.normalizePreferences(readForm());
  const windowMode = prefs.searchMode === "window";
  document.getElementById("exact-dates").hidden = windowMode;
  document.getElementById("window-dates").hidden = !windowMode;
  document.getElementById("window-help").hidden = !windowMode;
  const checkout = IshaStay.checkoutLabelFor(prefs.checkInTime);
  if (windowMode) {
    const end = prefs.windowStart ? IshaStay.addDays(prefs.windowStart, prefs.windowDays - 1) : "";
    const who = prefs.anyRoom ? `Any cottage for ${prefs.adults} adult${prefs.adults === 1 ? "" : "s"}` : "Chosen cottages only";
    staySummary.textContent = end
      ? `${prefs.windowDays} days, ${prefs.windowStart} through ${end}. ${prefs.stayNights} night${prefs.stayNights === 1 ? "" : "s"}. ${who}. Standard checkout is ${checkout}.`
      : `${prefs.windowDays}-day window. ${prefs.stayNights} night${prefs.stayNights === 1 ? "" : "s"}. ${who}.`;
  } else {
    const nights = IshaStay.countNights(prefs);
    staySummary.textContent = Number.isFinite(nights)
      ? `${nights} night${nights === 1 ? "" : "s"} on the booking site's count. Standard checkout is ${checkout}.`
      : "";
  }
  document.getElementById("room-help").textContent = prefs.anyRoom
    ? "Any open cottage that fits all the adults is accepted. Tick cottages you want tried first, including smaller ones you would combine."
    : "Tick the cottages you will take, then move the best choice to the top. The watcher uses this order. Rate plans are the ones listed on the booking page on 8 Dec 2026.";
  showValidation(IshaStay.validatePreferences(prefs));
}

function showValidation(validation) {
  alerts.replaceChildren();
  for (const error of validation.errors) alerts.append(note(error, "error"));
  for (const warning of validation.warnings) alerts.append(note(warning, "warn"));
}

function note(text, kind) {
  const line = document.createElement("p");
  line.className = kind;
  line.textContent = text;
  return line;
}

async function save() {
  const validation = IshaStay.validatePreferences(readForm());
  await chrome.storage.local.set({ preferences: validation.preferences });
  writeForm(validation.preferences);
  showValidation(validation);
  const when = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  saveStatus.textContent = validation.ok ? `Saved at ${when}.` : `Saved at ${when}. ${validation.errors[0]}`;
  chrome.runtime.sendMessage({ type: "preferences-updated" });
}
