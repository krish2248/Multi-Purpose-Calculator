// Pure calculation functions. Every page imports from here; every function is unit tested.
import rules from '../../rules/2027.json';
export { rules };

// ---------------------------------------------------------------- finance
/** Monthly instalment for a loan (reducing balance). */
export function emi(principal: number, annualRatePct: number, months: number): { emi: number; total: number; interest: number } {
  const r = annualRatePct / 12 / 100;
  const e = r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
  return { emi: e, total: e * months, interest: e * months - principal };
}
/** Future value of a monthly SIP, contributions at the start of each month. */
export function sip(monthly: number, annualReturnPct: number, years: number): { value: number; invested: number; gain: number } {
  const i = annualReturnPct / 12 / 100;
  const n = years * 12;
  const value = i === 0 ? monthly * n : monthly * (((1 + i) ** n - 1) / i) * (1 + i);
  return { value, invested: monthly * n, gain: value - monthly * n };
}
/** Fixed deposit with compounding `perYear` times a year (Indian banks: quarterly). */
export function fd(principal: number, annualRatePct: number, years: number, perYear = 4): { maturity: number; interest: number } {
  const m = principal * (1 + annualRatePct / 100 / perYear) ** (perYear * years);
  return { maturity: m, interest: m - principal };
}
export function lumpsum(amount: number, annualReturnPct: number, years: number): { value: number; gain: number } {
  const v = amount * (1 + annualReturnPct / 100) ** years;
  return { value: v, gain: v - amount };
}

// ---------------------------------------------------------------- health
export function bmi(kg: number, cm: number): { bmi: number; category: string } {
  const b = kg / (cm / 100) ** 2;
  const category = b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy weight' : b < 30 ? 'Overweight' : 'Obesity';
  return { bmi: b, category };
}
/** Ideal body weight (kg) by the three classic formulas; height in cm, defined for heights ≥ 152.4 cm (60 in). */
export function idealWeight(cm: number, sex: 'male' | 'female'): { devine: number; robinson: number; miller: number } {
  const over = cm / 2.54 - 60;
  const m = sex === 'male';
  return {
    devine: (m ? 50 : 45.5) + 2.3 * over, // Devine, Drug Intell Clin Pharm 1974
    robinson: (m ? 52 : 49) + (m ? 1.9 : 1.7) * over, // Robinson et al., Am J Hosp Pharm 1983
    miller: (m ? 56.2 : 53.1) + (m ? 1.41 : 1.36) * over, // Miller et al., Am J Hosp Pharm 1983
  };
}

// ---------------------------------------------------------------- travel / car
export function eta(km: number, kmh: number, start: Date): { minutes: number; arrival: Date } {
  const minutes = (km / kmh) * 60;
  return { minutes, arrival: new Date(start.getTime() + minutes * 60_000) };
}
export function fuelCost(km: number, litresPer100: number, pricePerLitre: number): { litres: number; cost: number } {
  const litres = (km * litresPer100) / 100;
  return { litres, cost: litres * pricePerLitre };
}
/** Tyre size change, e.g. 205/55 R16 → 225/45 R17: diameter change and real speed at an indicated speed. */
export function tyreDeviation(oldSize: [number, number, number], newSize: [number, number, number], indicated: number): { oldD: number; newD: number; pct: number; actual: number } {
  const d = ([w, a, r]: [number, number, number]) => r * 25.4 + 2 * w * (a / 100);
  const oldD = d(oldSize);
  const newD = d(newSize);
  return { oldD, newD, pct: (newD / oldD - 1) * 100, actual: indicated * (newD / oldD) };
}

// ---------------------------------------------------------------- Germany: income tax
/** Annual income tax for a single person (§32a EStG, rules year), rounded down to whole euros. */
export function incomeTax(zvE: number, t = rules.incomeTax): number {
  const x = Math.floor(Math.max(0, zvE));
  let tax: number;
  if (x <= t.grundfreibetrag) tax = 0;
  else if (x <= t.zone2End) {
    const y = (x - t.grundfreibetrag) / 10000;
    tax = (t.zone2[0] * y + t.zone2[1]) * y;
  } else if (x <= t.zone3End) {
    const z = (x - t.zone2End) / 10000;
    tax = (t.zone3[0] * z + t.zone3[1]) * z + t.zone3[2];
  } else if (x <= t.zone4End) tax = t.zone4[0] * x - t.zone4[1];
  else tax = t.zone5[0] * x - t.zone5[1];
  return Math.floor(tax);
}

export function soli(annualTax: number, s = rules.soli): number {
  if (annualTax <= s.freigrenzeTax) return 0;
  return Math.min(s.rate * annualTax, s.milderung * (annualTax - s.freigrenzeTax));
}

export type JobType = 'werkstudent' | 'minijob' | 'regular';
export interface NetPayInput {
  grossMonthly: number;
  type: JobType;
  churchRate: number; // 0, 0.08 or 0.09
  minijobPensionOptOut?: boolean;
  childlessOver23?: boolean;
}
export interface NetPay {
  gross: number;
  incomeTax: number;
  soli: number;
  church: number;
  pension: number;
  health: number;
  care: number;
  unemployment: number;
  net: number;
  notes: string[];
}

/**
 * Estimated monthly net pay. Annualises the monthly gross (as payroll does for steady pay),
 * deducts the employee lump sums and a simplified Vorsorgepauschale, applies the §32a tariff.
 * An estimate — the official Lohnsteuer tables differ in rounding and in some allowances.
 */
export function netPay(i: NetPayInput): NetPay {
  const s = rules.social;
  const g = Math.max(0, i.grossMonthly);
  const notes: string[] = [];
  let pension = 0, health = 0, care = 0, unemployment = 0, tax = 0, so = 0, church = 0;
  let type = i.type;
  if (type === 'minijob' && g > rules.minijob.monthlyLimit) {
    notes.push(`€${g.toFixed(0)} is above the Minijob limit (€${rules.minijob.monthlyLimit}), so this is treated as a regular job.`);
    type = 'regular';
  }
  if (type === 'minijob') {
    pension = i.minijobPensionOptOut ? 0 : g * s.minijobPensionEmployee;
    notes.push('Minijob: usually no income tax for you (the employer pays a 2 % flat tax). Pension contribution of 3.6 % unless you opted out.');
  } else {
    // Contributions stop at the ceiling (Beitragsbemessungsgrenze).
    const pensionBase = Math.min(g, s.pensionCeilingMonthly);
    const healthBase = Math.min(g, s.healthCeilingMonthly);
    pension = pensionBase * s.pensionEmployee;
    if (type === 'regular') {
      health = healthBase * (s.healthGeneral + s.healthAvgAdditional) / 2;
      care = healthBase * (s.careTotal / 2 + (i.childlessOver23 ? s.careChildlessSurcharge : 0));
      unemployment = pensionBase * s.unemploymentEmployee;
      if (g > rules.minijob.monthlyLimit && g <= rules.minijob.midijobUpper) notes.push('Between the Minijob limit and €2,000 your social contributions are reduced (Übergangsbereich) — not modelled here, so real contributions are a little lower.');
    } else notes.push('Werkstudent (≤ 20 h/week in the semester): only pension insurance; health, care and unemployment insurance are not deducted. Your student health insurance is paid separately.');
    const annualGross = g * 12;
    const vorsorge = (pension + health + care + unemployment) * 12;
    const zvE = annualGross - rules.incomeTax.arbeitnehmerPauschbetrag - rules.incomeTax.sonderausgabenPauschbetrag - vorsorge;
    const annualTax = incomeTax(zvE);
    tax = annualTax / 12;
    so = soli(annualTax) / 12;
    church = tax * i.churchRate;
    if (annualTax === 0) notes.push('Below the tax-free allowance for the year: no income tax. If tax was withheld in some months, you get it back by filing a tax return.');
  }
  const net = g - pension - health - care - unemployment - tax - so - church;
  return { gross: g, incomeTax: tax, soli: so, church, pension, health, care, unemployment, net, notes };
}

// ---------------------------------------------------------------- Germany: student helpers
export function workDays(entries: { date: string; kind: 'full' | 'half' }[], year: number) {
  const inYear = entries.filter((e) => e.date.startsWith(String(year)));
  const halfUnits = inYear.reduce((s, e) => s + (e.kind === 'full' ? 2 : 1), 0);
  const limitHalf = rules.nonEuWorkDays.halfDays;
  return { usedFullEquivalent: halfUnits / 2, remainingFull: Math.max(0, (limitHalf - halfUnits) / 2), remainingHalf: Math.max(0, limitHalf - halfUnits), over: halfUnits > limitHalf };
}

/** The bank pays out a fixed amount each month; what you don't spend stays with you. */
export function blockedAccount(deposit: number, monthlyPayout = rules.blockedAccount.monthly, livingCosts = 0, income = 0) {
  const months = monthlyPayout > 0 ? Math.floor(deposit / monthlyPayout) : 0;
  const need = Math.max(0, livingCosts - income); // what the blocked account has to cover each month
  const balance = monthlyPayout - need; // > 0: you save, < 0: you are short
  const lasts = need === 0 ? Infinity : balance >= 0 ? deposit / need : months;
  const left = (month: number) => {
    const paid = Math.min(deposit, month * monthlyPayout);
    return { inAccount: deposit - paid, inPocket: paid - need * month };
  };
  return { months, leftover: deposit - months * monthlyPayout, need, balance, lasts, left, gapPerMonth: Math.max(0, -balance) };
}

export function rundfunk(flatmates: number, fee = rules.rundfunkbeitrag.monthly) {
  const n = Math.max(1, Math.floor(flatmates));
  return { perPersonMonth: fee / n, perPersonYear: (fee * 12) / n, household: fee };
}

export function dticket(tripsPerMonth: number, singleFare: number, price = rules.deutschlandticket.monthly) {
  const single = tripsPerMonth * singleFare;
  return { singleTotal: single, ticket: price, saving: single - price, breakEvenTrips: singleFare > 0 ? Math.ceil(price / singleFare) : Infinity };
}

/** Split rent: shared space split equally, private rooms by size. */
export function rentSplit(total: number, commonM2: number, rooms: { name: string; m2: number }[]) {
  const n = rooms.length;
  const weights = rooms.map((r) => r.m2 + commonM2 / n);
  const sum = weights.reduce((a, b) => a + b, 0);
  return rooms.map((r, k) => ({ name: r.name, share: sum > 0 ? (total * weights[k]) / sum : total / n }));
}

export function transfer(amountEur: number, midRate: number, providers: { name: string; feeEur: number; marginPct: number }[]) {
  return providers
    .map((p) => {
      const received = Math.max(0, amountEur - p.feeEur) * midRate * (1 - p.marginPct / 100);
      const ideal = amountEur * midRate;
      return { ...p, received, effectiveRate: amountEur > 0 ? received / amountEur : 0, costEur: ideal > 0 ? ((ideal - received) / ideal) * amountEur : 0 };
    })
    .sort((a, b) => b.received - a.received);
}

/** Modified Bavarian formula: 1 + 3 × (best − yours) / (best − pass), truncated to one decimal, kept in 1.0–4.0. */
export function germanGrade(yours: number, best: number, pass: number): { grade: number; raw: number; failed: boolean } {
  const raw = 1 + (3 * (best - yours)) / (best - pass);
  if (yours < pass) return { grade: 5, raw, failed: true };
  const g = Math.min(4, Math.max(1, Math.floor(raw * 10 + 1e-9) / 10));
  return { grade: g, raw, failed: false };
}
