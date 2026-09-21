# Booking widget

A widget is a booking block you embed on your own website: the guest picks dates and a room and books directly, no calls or back-and-forth needed.

## 1. List of widgets

The "Widgets" section lists every widget you've created and its status, and below it a "Testing" block lets you expand any widget and try it with your account's real data right inside the admin panel.

![List of widgets](/help/widget/list-en.jpg)

There are two widget types:

- **Booking** — a date/guest search form that leads into a step-by-step booking flow for a specific unit.
- **Catalog** — a showcase of your units (a card slider with photos) the guest can browse before booking the one they like.

## 2. Configuring a widget

Open a widget for editing — the form is split into tabs:

![Widget settings](/help/widget/form-en.jpg)

- **General** — the widget's language, scope (all hotels/units or only selected ones), search button text, layout (horizontal/vertical).
- **Appearance** — background, border, text, and button colors, with a live preview of how the widget will look.
- **Domains** — the list of domains the widget is allowed to appear on (no restriction by default).
- **Embed** — the widget key and ready-made embed code (`<div>` + `<script>`) for your site, plus the same live form for testing right in the admin panel.

## 3. Installing it on your site

Copy the code from the "Embed" tab and paste it into your website's HTML wherever the widget should appear. If needed, the widget key can be regenerated — but that breaks any code already embedded on your site with the old key, and it will need to be replaced with the new one.

## 4. Booking button — no separate widget needed

If your site already has its own "Book now" buttons (say, one per room) and setting up a separate widget for each one isn't practical, use the "Booking button" tab next to the widgets list. This isn't a third widget type — these entries don't count against your tariff's widget limit and don't show up in the main list.

![Booking button](/help/widget/button-en.jpg)

It works in two steps:

1. Add a key ("Add key" — a name and, optionally, allowed domains) and embed its script on your site once — usually in `<head>`, though any spot on the page works.
2. For each room, pick the unit under "Button for a specific unit" and copy the ready-made `<button data-innos-book-unit="...">...</button>` code — use it instead of your own button, or just add the `data-innos-book-unit` attribute to a button you already have.

The `<button>` tag in the example isn't a requirement — the `data-innos-book-unit` attribute works on any clickable element (a link, a card, an image), not just a `<button>`.

After that you can add as many buttons for as many units as you like anywhere on the site — no need to re-embed the script, since it already tracks clicks across the whole page, including buttons added later (e.g. by a site builder). Clicking one opens the exact same booking flow as the widget — the guest picks dates and completes the booking right on top of your page.

## What's next

The guest pays right at booking time through the widget — see the "Payments" article.
