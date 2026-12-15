# bisquebytes-demo

Clickable simulation of Bisque & Bytes for demo.bisquebytes.pro: website, till, app, payments and wholesaler catalogues share one state.

Static files, no build step. Everything lives in memory: nothing is stored, sent or paid, and a reload starts over.

- `data.js`: products, offers, seats, deposit. No purchase prices, supplier names or customer data.
- `demo.js`: views, actions and the guided tour (German and English side by side).
- `demo.css`: design. Raise `?v=` in `index.html` when a file changes.

Preview: `python3 -m http.server 8766 --bind 127.0.0.1`

## Photos on the start page
`img/d-*.jpg` (one set per language) are photos with our own demo screens placed on them. Till: own photo of a Sunmi V3 Mix. The others are CC0: phone and notebook from StockSnap (X61BLU7P3E, YYJBMNVN6Q), laptop and card terminal from Wikimedia Commons ("Laptop and coffee on a desk.jpg", "Card Payment (176811287).jpeg").
