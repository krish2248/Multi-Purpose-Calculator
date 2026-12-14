# CONTEXT — Calculators for international students in Germany (repo: Multi-Purpose-Calculator)

## What this is
Static calculator site; the Germany student pack is the main value. Live: https://krish2248.github.io/Multi-Purpose-Calculator/

## History
- 2025-04: single-page vanilla JS with a dropdown of calculators (normal, BMI, EMI, car loan, tyre deviation, ETA, ideal weight, SIP, FD, lumpsum, fuel cost), all in ₹; empty README.
- Dec 2026 audit (brief 11) confirmed: script threw on load (looked up `theme-toggle` / `light-mode-toggle` that didn't exist, so later code such as memory buttons never wired up); the basic calculator used `eval()` on input; "ideal weight" labelled Devine but computed height − 100 − 10 % (Broca).
- 2026-12-06 rebuild: Astro static site, one route per calculator generated from `src/calc/registry.ts`; pure functions in `src/calc/calc.ts` (43 tests); safe shunting-yard parser in `src/calc/expr.ts`; German rules in `rules/2026.json`.
- 2026-12-14: themes changed at Krish's request. Removed Neon, Paper and Terminal; added Dark (2048-Dark palette: #0d0d0d bg, white text, jade #4caf70 accent) as the default. Offered: Dark, Light. Kit got `mountHubBar({ hideHubThemes })`; a saved theme no longer offered falls back to Dark (also in the first-paint script in `Base.astro`).

## Needs Krish
- **Verify every number in `rules/2026.json`** against the linked sources and set `verified: true` (2026 tariff coefficients, Grundfreibetrag 12,348, Minijob 603 / min wage 13.90, average Zusatzbeitrag 2.9 %, Deutschlandticket 63, blocked account 992/month, Rundfunkbeitrag 18.36, soli Freigrenze 20,350).
- Grade converter: add your GTU conversion notes (Nmax/Nmin conventions) to the page copy.
- EUR→INR: providers are user-entered; if you want defaults, add a dated table to rules JSON.
- Affiliates are off (`rules.affiliates.enabled = false`); slots for blocked account, health insurance and money transfer exist in the JSON.
- Later: German UI toggle, Hindi optional.

## Known simplifications (stated on the pages)
- Net pay is an estimate: annualised §32a tariff with simplified Vorsorgepauschale; Midijob transition-zone reductions not modelled.
