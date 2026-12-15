# bisquebytes-demo

Clickable simulation of Bisque & Bytes for demo.bisquebytes.pro: website, till, app, payments and wholesaler catalogues share one state.

Static files, no build step. Everything lives in memory: nothing is stored, sent or paid, and a reload starts over.

- `data.js`: products, offers, seats, deposit. No purchase prices, supplier names or customer data.
- `demo.js`: views, actions and the guided tour (German and English side by side).
- `demo.css`: design. Raise `?v=` in `index.html` when a file changes.

Preview: `python3 -m http.server 8766 --bind 127.0.0.1`
