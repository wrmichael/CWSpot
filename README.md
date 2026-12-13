# CWSpot — DX spots in Morse

A static spot feed where each item plays in CW. Callsign, frequency and mode
stay hidden until you key the spot (or tap **Show**); comments are plain text.
Replay any item, or turn on **Play new spots** and arriving spots key
themselves one at a time.

- **Club themes:** pick your favorite CW club in the header — Flying Pigs
  (default), SKCC, Long Island CW Club, CW Innovations (CWI), NAQCC, FISTS,
  QRP ARCI, or Generic CW. Each theme has its own palette (light + dark),
  title and badge; the choice is remembered. Club names are text only —
  no club logos, and CWSpot isn't affiliated with any of them.
- **Club-only filter:** Flying Pigs uses the built-in roster. Other clubs
  ship no roster (none is invented): paste member callsigns into
  **My club callsigns** and the “<club> only” filter enables, matching your
  list plus spots whose comment mentions the club (e.g. “SKCC”). Lists are
  stored per club in your browser only. With an empty list the filter stays
  disabled, with a hint.
- Filters: band chips, mode chips, search, club-only toggle
- Speed 5–40 WPM, pitch, volume/mute, stop; light/dark per theme
- Data: HamQTH DX cluster + Reverse Beacon Network APIs, fetched by the
  browser every 60 s (credited in the footer)
- **No server storage.** Settings and callsign lists live in `localStorage`
  on the visitor's machine. Works from GitHub Pages or any static host.

FP numbers display negative (FP -4286) per club convention. The embedded
roster (`assets/roster.js`) holds callsign, FP number, first name and state
for living members plus W8PIG, generated from the club roster export.

## Run locally
`python3 -m http.server` in this folder, then open the page.
Tests: `node tests/run-tests.js`.

Graphics by Tess K3TEA FP#-5173 · Flying Pigs QRP Club W8PIG
