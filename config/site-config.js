// Selectors, room catalog, and official URLs for the Isha cottage booking site.
// Verified against https://cottage.isha.in/booking on 2026-12-08 unless a field says guessed.
// Update this file when Isha changes the page. The rest of the extension reads it from here.
var ISHA_SITE = {
  researchedOn: "2026-12-08",
  // Public variable SFHotelId on the booking page. Used only as the localStorage cart key the site already uses.
  hotelId: 24603,
  cartStorageKey: "24603orderCart",
  urls: {
    booking: "https://cottage.isha.in/booking",
    home: "https://cottage.isha.in/",
    terms: "https://cottage.isha.in/terms-conditions",
    login: "https://ishalogin.sadhguru.org/",
    payment: "https://payment.sadhguru.org/",
    overseas: "https://visit.isha.in/",
    center: "https://isha.sadhguru.org/en/center/isha-yoga-center-coimbatore"
  },
  hosts: {
    booking: "cottage.isha.in",
    payment: "payment.sadhguru.org",
    overseas: "visit.isha.in",
    login: "ishalogin.sadhguru.org"
  },
  tabQueries: {
    booking: "https://cottage.isha.in/*",
    payment: "https://payment.sadhguru.org/*",
    overseas: "https://visit.isha.in/*"
  },
  // Check-in slots and the checkout time the page locks to each one. Verified in the booking form and booking-cart.js.
  checkInTimes: [
    { value: "8", label: "8 AM", checkoutValue: "6", checkoutLabel: "6 AM" },
    { value: "13", label: "1 PM", checkoutValue: "11", checkoutLabel: "11 AM" },
    { value: "18", label: "6 PM", checkoutValue: "16", checkoutLabel: "4 PM" }
  ],
  // Late checkout options rebuilt by booking-cart.js from the check-in time.
  lateCheckoutChoices: {
    "8": [
      { value: "11", label: "11 AM" },
      { value: "16", label: "4 PM" }
    ],
    "13": [{ value: "16", label: "4 PM" }],
    "18": []
  },
  limits: {
    maxNights: 10,
    maxMonthsAhead: 3,
    minWatchMinutes: 5,
    maxWatchMinutes: 30,
    defaultWatchMinutes: 10,
    maxGuests: 8,
    maxAdults: 8,
    maxChildren: 10,
    minWindowDays: 1,
    maxWindowDays: 31,
    defaultWindowDays: 15,
    defaultStayNights: 1
  },
  // Same path the booking page uses for its month calendar. One request covers the window.
  calendarPath: "/booking/fetch_calendar_data",
  // Room ids and rate-plan ids copied from the public booking page on 2026-12-08.
  // Rate-plan ids are reused across cottages, so a choice is always room id + rate-plan id.
  rooms: [
    {
      id: "12392",
      name: "Shivapadam 4 Standard",
      plans: [
        { id: "29586", name: "Non-AC upto 2 People" },
        { id: "29580", name: "Non-AC for 3 People" },
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12393",
      name: "Shivapadam 4 Family Cottage",
      plans: [
        { id: "29582", name: "Non-AC upto 4 People" },
        { id: "29583", name: "Non-AC for 5 People" },
        { id: "29584", name: "AC upto 4 People" },
        { id: "29585", name: "AC for 5 People" }
      ]
    },
    {
      id: "12382",
      name: "Shivapadam 3 Standard",
      plans: [
        { id: "29586", name: "Non-AC upto 2 People" },
        { id: "29580", name: "Non-AC for 3 People" },
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12384",
      name: "Brahmaputra Standard",
      plans: [
        { id: "29586", name: "Non-AC upto 2 People" },
        { id: "29580", name: "Non-AC for 3 People" }
      ]
    },
    {
      id: "12381",
      name: "Alayam Standard",
      plans: [
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12380",
      name: "Nadhi Standard",
      plans: [
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12394",
      name: "Nadhi Deluxe",
      plans: [
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12386",
      name: "Nadhi Family Cottage",
      plans: [
        { id: "29584", name: "AC upto 4 People" },
        { id: "29585", name: "AC for 5 People" }
      ]
    },
    {
      id: "12385",
      name: "Nadhi Executive",
      plans: [
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12387",
      name: "Nalanda Deluxe",
      plans: [
        { id: "29416", name: "AC upto 2 People" },
        { id: "29581", name: "AC for 3 People" }
      ]
    },
    {
      id: "12388",
      name: "Nalanda Family Suite",
      plans: [
        { id: "29587", name: "AC upto 3 People" },
        { id: "29588", name: "AC for 4 People" }
      ]
    }
  ],
  selectors: {
    bookingForm: "#bookingForm",
    checkInDate: "#checkinDatePicker",
    checkOutDate: "#checkoutDatePicker",
    checkInTime: "#checkinTimePicker",
    checkOutTime: "#checkoutTimePicker",
    extendCheckout: "#flexSwitchCheckout",
    extendCheckoutRow: ".search-params-dates .form-switch",
    lateCheckout: "#lateCheckoutTimePicker",
    lateCheckoutGroup: ".late-checkout-group",
    checkButton: ".lei-bookwidget .submit-button",
    datesChanged: ".dates-changed-message",
    roomArchive: ".lei-room-archive",
    roomItem: ".lei-room-archive .room-item[data-roomid]",
    roomTitle: "h2",
    mealPlan: ".mealplan",
    mealPlanKey: ".mealplan-meta .key",
    mealPlanPrice: ".mealplan-meta .val",
    addButton: ".addtocart",
    availableButtonClass: "available",
    waitlist: ".waitlist-container",
    combos: ".combos-mealplans",
    cart: ".order-cart",
    cartLine: ".order-cart li[data-room-id]",
    adultSelect: ".adult-select",
    childSelect: ".children-select",
    proceed: ".proceed-checkout-buttons",
    loginForm: "#login_form",
    alertModal: "#dynamic-modal",
    alertModalBody: "#dynamic-modal .modal-body"
  },
  // Guessed on purpose. The post-login guest form is behind Isha SSO and was not visible on 2026-12-08.
  // Matching is by label, name, and autocomplete. Payment fields are refused even if a label is similar.
  // Choices on the checkout page, copied 2026-12-26. Values are what the page expects.
  relationships: ["Father", "Mother", "Wife", "Husband", "Sister", "Brother", "Son", "Daughter", "Other"],
  programs: ["No", "Isha Kriya", "HathaYoga", "Inner Engineering", "Shoonya", "BSP", "Samyama"],
  states: [
    "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
    "Dadra and Nagar Haveli", "Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
    "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal"
  ],
  guestFieldPatterns: {
    email: {
      labels: [/e-?mail/i],
      names: [/email/i],
      types: ["email"],
      autocomplete: ["email"]
    },
    phone: {
      labels: [/phone|mobile|whatsapp/i],
      names: [/phone|mobile|whatsapp/i],
      types: ["tel"],
      autocomplete: ["tel", "tel-national"]
    },
    firstName: {
      labels: [/first\s*name|given\s*name/i],
      names: [/first[_-]?name|fname|given/i],
      types: [],
      autocomplete: ["given-name"]
    },
    lastName: {
      labels: [/last\s*name|surname|family\s*name/i],
      names: [/last[_-]?name|lname|surname/i],
      types: [],
      autocomplete: ["family-name"]
    },
    // Checkout asks for this as a date box named dateOfBirth. Verified 2026-12-26.
    birthDate: {
      labels: [/date\s*of\s*birth|birth\s*date|\bdob\b/i],
      names: [/date[_-]?of[_-]?birth|birth[_-]?date|\bdob\b/i],
      types: [],
      autocomplete: ["bday"]
    },
    age: {
      labels: [/\bage\b/i],
      names: [/\bage\b/i],
      types: [],
      autocomplete: []
    },
    gender: {
      labels: [/gender|\bsex\b/i],
      names: [/gender|\bsex\b/i],
      types: [],
      autocomplete: ["sex"]
    },
    relationship: {
      labels: [],
      names: [/^relationshipWithPrimary(?!-other)/i],
      types: [],
      autocomplete: []
    },
    program: {
      labels: [],
      names: [/^programAttended(?!-other)/i],
      types: [],
      autocomplete: []
    },
    address: {
      labels: [/^address$/i],
      names: [/^address\b/i],
      types: [],
      autocomplete: ["street-address"]
    },
    city: {
      labels: [/^city$/i],
      names: [/^city\b/i],
      types: [],
      autocomplete: ["address-level2"]
    },
    state: {
      labels: [/^state$/i],
      names: [/^state\b/i],
      types: [],
      autocomplete: ["address-level1"]
    },
    pincode: {
      labels: [/^pin\s*code|^zip/i],
      names: [/^pincode\b|^zip/i],
      types: [],
      autocomplete: ["postal-code"]
    },
    idNumber: {
      labels: [/aadhaar|aadhar|id\s*number|passport\s*(no|number)|document\s*number|voter\s*id/i],
      names: [/aadhaar|aadhar|id[_-]?number|passport|document[_-]?no|voter/i],
      types: [],
      autocomplete: []
    },
    idType: {
      labels: [/id\s*type|proof\s*type|document\s*type/i],
      names: [/id[_-]?type|document[_-]?type|proof[_-]?type/i],
      types: [],
      autocomplete: []
    },
    fullName: {
      labels: [/full\s*name|^name$/i],
      names: [/full[_-]?name|guest[_-]?name|^name$/i],
      types: [],
      autocomplete: ["name"]
    }
  },
  guestFieldOrder: [
    "email",
    "phone",
    "firstName",
    "lastName",
    "birthDate",
    "age",
    "gender",
    "relationship",
    "program",
    "address",
    "city",
    "state",
    "pincode",
    "idNumber",
    "idType",
    "fullName"
  ],
  paymentFieldPattern: /card|cvv|cvc|otp|password|upi|expiry|expir|account|ifsc|\bpin\b|netbanking|mm\s*\/\s*yy/i,
  forbiddenButtonPattern: /\b(pay|payment|place order|confirm booking|complete booking|submit booking|book now|proceed to pay|make payment|login|log in|sign in|signup|sign up|register)\b/i,
  messages: {
    overseas:
      "The overseas portal (visit.isha.in) asks you to sign in before it shows cottages. Sign in yourself. This helper does not log in, and it watches the public Indian booking page at cottage.isha.in.",
    noForm:
      "This page has no Isha cottage booking form. Open cottage.isha.in/booking and try again.",
    payment:
      "This is the payment page. Review the amount and pay yourself. This extension does not fill card details or submit payment."
  }
};

globalThis.ISHA_SITE = ISHA_SITE;
