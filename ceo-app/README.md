# Plant Pulse — CEO mobile app (Android)

A phone-first app that shows, on one screen, how six plant areas are doing right now:
**Melting, Moulding, Heat Treatment, Quality Inspection, Maintenance, Raw Material Purchase.**

- Home: overall status, a "Needs your attention" list (worst first), and one tile per area.
- Tap an area for its KPIs against target, a 7-day trend, and the latest updates.
- Status uses an icon and a word as well as a colour. Light and dark themes. Works offline with the last saved data.
- It is a Progressive Web App, so it installs on Android like a normal app. No app store needed.

## Install on the CEO's Android phone
1. Host this folder over HTTPS (GitHub Pages, Netlify, or any web server). To try it locally: `python3 -m http.server 8000 --directory ceo-app`.
2. Open the address in Chrome on the phone.
3. Chrome menu (⋮) → **Add to Home screen** / **Install app**.

## The data
`data.json` now holds **real figures** from the PPC Daily Performance Report as on 08.12.26 (emailed by `ppc@datre.com`)
and the PO emails of 5–9 Dec. Nothing is invented. Two things are calculated by hand and labelled as such: month-end
"pace" (copied from the report's own Monthly Rate column) and "days of white iron scrap left" (balance divided by this
month's daily use).

Not in the PPC report, so shown as **No data**: Heat Treatment and Maintenance. Quality shows only the rejection figures
the report carries. A seventh tile, Despatch, was added because it is the largest gap against target.

To refresh: replace `data.json` with the next daily report's figures (same shape), or serve the same JSON from a URL and
paste it in the app under Settings. Statuses (`good|warning|serious|critical|nodata`) are set in the file; the thresholds
used so far are: critical = a bulk material (scrap, ferro alloys) below 50 % of safety stock; serious = a small item out of stock, or despatch pace under half of target; warning = month-end pace under target, rejection above the monthly level, or a stock item within 125 % of safety stock. These are my own rules, not the company's, and are easy to change.
