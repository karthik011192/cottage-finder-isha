# Privacy policy

*Cottage Finder for Isha Yoga Center (Unofficial). Last updated 19 December 2026.*

This extension is not affiliated with, endorsed by, or connected to Isha Foundation.

## What it stores

What you type into its preferences: stay dates or a date window, cottage choices, number of adults and children, and guest details (first and last name, date of birth, age, gender, phone, email, ID type and ID number, relationship to the primary guest, Isha program attended, and address). It also keeps the result of its last availability check.

All of this is saved with Chrome's `storage.local`, on your own computer. It is not synced, and it is never sent to the developer or to any other server.

## Where your details go

Only into the booking form on cottage.isha.in, and only when you click **Fill form**. Nowhere else.

## Network requests

The extension talks only to `cottage.isha.in`, the public booking site:

- While watching, it uses a cottage.isha.in tab to run the same availability search the page runs when you press its search button, at most once every 5 minutes (10 by default).
- In date-window mode it asks the page's own availability calendar (`/booking/fetch_calendar_data`) for the dates you chose.

These requests carry only dates. None of your guest details are sent. There are no analytics, tracking, ads or remote code.

## What it never does

Sign in, read or fill password, OTP, card, UPI or bank fields, open the payment site, or press Pay or confirm a booking.

## Permissions and why

| Permission | Why |
| --- | --- |
| Access to `cottage.isha.in` | Read availability on the booking page and fill your details when you click Fill form. No other site |
| `storage` | Save your preferences and guest details on your computer |
| `alarms` | Run the availability check on the schedule you pick |
| `notifications` | Tell you when a chosen cottage becomes available |
| `offscreen` | Play a short chime with the notification (extensions can't play audio from the background otherwise) |

## Removing your data

Clear the guests in preferences, or remove the extension. Chrome deletes everything it stored.

## Contact

Open an issue at https://github.com/karthik011192/cottage-finder-isha/issues
