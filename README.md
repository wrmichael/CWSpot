# CWSpot — DX spots in Morse

A static spot feed where each item plays in CW. Callsign, frequency and mode
stay hidden until you key the spot (or tap **Show**); comments are plain text.
Replay any item, or turn on **Play new spots** and arriving spots key
themselves one at a time.

- Filters: band chips, mode chips, search, **All / Flying Pigs only**
- Speed 5–40 WPM, pitch, volume/mute, stop; light/dark theme
- Data: HamQTH DX cluster + Reverse Beacon Network APIs, fetched by the
  browser every 60 s (credited in the footer)
- **No server storage.** Settings live in `localStorage` on the visitor's
  machine. Works from GitHub Pages or any static host.

FP numbers display negative (FP -4286) per club convention. The embedded
roster (`assets/roster.js`) holds callsign, FP number, first name and state
for living members plus W8PIG, generated from the club roster export.

## Run locally
`python3 -m http.server` in this folder, then open the page.
Tests: `node tests/run-tests.js`.

Graphics by Tess K3TEA FP#-5173 · Flying Pigs QRP Club W8PIG
