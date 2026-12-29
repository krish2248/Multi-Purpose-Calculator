# Calculators for international students in Germany

![Blocked account planner](docs/screenshot.png)

**Live:** https://krish2248.github.io/Multi-Purpose-Calculator/

Fast, sourced calculators for the questions international students in Germany google every semester — plus everyday finance, health and travel calculators.

| You type | You get |
|---|---|
| Blocked account, 850 € a month spent | How many months the money lasts, month by month |
| Werkstudent wage and hours | Net pay with every deduction |
| Two work days, one half day | Days left of your 140 |
| Indian CGPA | German grade |

Numbers can be typed the way you write them: `1,50,000`, `1.500`, `850,50` and `€850` all work.

| Net pay | Phone |
|---|---|
| ![Net pay](docs/netpay.png) | <img src="docs/phone.png" width="240" alt="Blocked account on a phone"> |

## Calculators
**Germany student pack:** Werkstudent / Minijob net pay (with every deduction), work-day counter for non-EU students (140 full / 280 half days), blocked-account planner, Rundfunkbeitrag split, Deutschlandticket vs single tickets, rent split by room size, EUR → INR transfer cost comparison (you enter today's quotes; nothing is scraped), Indian % / CGPA → German grade (modified Bavarian formula).

**Everyday:** calculator (memory, √, powers, %), loan EMI, SIP, fixed deposit, lump sum (€ or ₹), BMI, ideal body weight (Devine, Robinson, Miller — with citations), trip arrival time, fuel cost, tyre size & speedometer.

Every page shows the formula and the rule it uses, links the official source, carries a "rules as of" date, has an FAQ with `FAQPage` structured data, and a share link that restores your inputs.

## Rules
All German rates and thresholds live in [`rules/2027.json`](rules/2027.json) with a source URL each, the date they were last `checked`, and a `provisional` note (shown on the page) where a value may still change. **Check every value against the source before relying on it** — tax and social-insurance rules change every January.

## Run
```bash
npm install
npm run dev
npm test       # 107 tests: expression parser (no eval), finance, health, tyres, §32a tariff continuity/monotonicity, net pay, student helpers, grade formula
npm run build
```
Not tax or legal advice. MIT licence.
