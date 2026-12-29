// Every calculator described once: the page, the form, the maths and the explanation.
import * as c from './calc';
import { evaluate } from './expr';
import { parseNumber } from './number';

/** showIf: only show the field when another field has one of these values. */
export type Field = { showIf?: { field: string; in: string[] } } & (
  | { name: string; label: string; type: 'number'; value: number; step?: number; min?: number; suffix?: string }
  | { name: string; label: string; type: 'select'; value: string; options: [string, string][] }
  | { name: string; label: string; type: 'checkbox'; value: boolean }
  | { name: string; label: string; type: 'rows'; columns: Column[]; value: Record<string, string | number>[] }
  | { name: string; label: string; type: 'date' | 'time'; value: string }
);
export type Column = { name: string; label: string; type: 'text' | 'number' | 'date' | 'select'; options?: [string, string][] };

export interface Result {
  headline: string;
  sub?: string;
  rows?: [string, string][];
  bars?: { label: string; value: number; tone?: 'good' | 'bad' | 'neutral' }[];
  notes?: string[];
}
export type Values = Record<string, unknown>;

export interface Calc {
  id: string;
  group: 'germany' | 'general';
  question: string;
  short: string;
  description: string;
  fields: Field[];
  compute: (v: Values) => Result;
  explain: string;
  formula?: string;
  sources?: { label: string; url: string }[];
  rulesBased?: boolean;
  /** Blocks of rules/2027.json this page uses; their 'provisional' notes are shown on the page. */
  uses?: ('incomeTax' | 'social' | 'minijob' | 'blockedAccount' | 'rundfunkbeitrag' | 'deutschlandticket')[];
  faq: [string, string][];
  currency?: boolean;
}

const R = c.rules;
const n = (v: unknown) => parseNumber(v) ?? 0;
const money = (x: number, cur = 'EUR') => new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-IE', { style: 'currency', currency: cur, maximumFractionDigits: 2, trailingZeroDisplay: 'stripIfInteger' }).format(x);
const curField: Field = { name: 'cur', label: 'Currency', type: 'select', value: 'EUR', options: [['EUR', '€ EUR'], ['INR', '₹ INR']] };

export const CALCS: Calc[] = [
  // ---------------------------------------------------------------- Germany student pack
  {
    id: 'werkstudent-net-pay', group: 'germany', short: 'Werkstudent / Minijob net pay', rulesBased: true,
    question: 'How much will I take home as a Werkstudent or Minijobber in Germany?',
    uses: ['incomeTax', 'social', 'minijob'],
    description: 'Estimate your monthly net pay from your gross wage as a Werkstudent, Minijobber or regular employee in Germany (tax class I), with every deduction shown.',
    fields: [
      { name: 'gross', label: 'Gross pay per month', type: 'number', value: 1100, step: 10, min: 0, suffix: '€' },
      { name: 'type', label: 'Job type', type: 'select', value: 'werkstudent', options: [['werkstudent', 'Werkstudent (≤ 20 h/week)'], ['minijob', `Minijob (≤ €${R.minijob.monthlyLimit})`], ['regular', 'Regular job']] },
      { name: 'church', showIf: { field: 'type', in: ['werkstudent', 'regular'] }, label: 'Church tax', type: 'select', value: '0', options: [['0', 'None'], ['0.08', '8 % (Bavaria, Baden-Württemberg)'], ['0.09', '9 % (other states)']] },
      { name: 'optout', showIf: { field: 'type', in: ['minijob'] }, label: 'Opted out of pension insurance', type: 'checkbox', value: true },
      { name: 'childless', showIf: { field: 'type', in: ['regular'] }, label: 'Aged 23 or older without children', type: 'checkbox', value: true },
    ],
    compute: (v) => {
      const r = c.netPay({ grossMonthly: n(v.gross), type: v.type as c.JobType, churchRate: n(v.church), minijobPensionOptOut: !!v.optout, childlessOver23: !!v.childless });
      const rows: [string, string][] = [['Gross', money(r.gross)], ['Income tax', `− ${money(r.incomeTax)}`], ['Solidarity surcharge', `− ${money(r.soli)}`], ['Church tax', `− ${money(r.church)}`], ['Pension insurance', `− ${money(r.pension)}`], ['Health insurance', `− ${money(r.health)}`], ['Care insurance', `− ${money(r.care)}`], ['Unemployment insurance', `− ${money(r.unemployment)}`], ['Net', money(r.net)]];
      return {
        headline: `${money(r.net)} net per month`,
        sub: `${((r.net / Math.max(1, r.gross)) * 100).toFixed(0)} % of your gross pay`,
        rows: rows.filter(([, x], i) => i === 0 || i === rows.length - 1 || x !== `− ${money(0)}`),
        bars: [{ label: 'Net', value: r.net, tone: 'good' }, { label: 'Tax', value: r.incomeTax + r.soli + r.church, tone: 'bad' }, { label: 'Social insurance', value: r.pension + r.health + r.care + r.unemployment, tone: 'neutral' }],
        notes: n(v.church) > 0 && v.type !== 'minijob' && r.incomeTax === 0 ? [...r.notes, 'Church tax is a share of your income tax. You pay no income tax at this wage, so church tax is zero too.'] : r.notes,
      };
    },
    explain: 'Payroll treats steady monthly pay as if you earned it all year: 12 × your gross, minus the employee allowance (€1,230), the special-expenses allowance (€36) and your social insurance, taxed with the §32a tariff and divided back by 12. Werkstudenten pay only pension insurance (9.3 %). In a Minijob you normally pay no income tax and 3.6 % pension insurance unless you opted out.',
    formula: 'monthly tax ≈ tariff(12 × gross − 1,230 − 36 − 12 × your social contributions) ÷ 12',
    sources: [{ label: '§32a EStG (income tax tariff)', url: R.incomeTax.source }, { label: 'Deutsche Rentenversicherung: Werkstudenten', url: R.werkstudent.source }, { label: 'Minijob-Zentrale', url: R.minijob.source }],
    faq: [
      ['Do Werkstudenten pay income tax?', 'Only if their yearly income is above the tax-free allowance. Tax withheld in busy months is usually refunded when you file a tax return.'],
      ['Why is health insurance not deducted for Werkstudenten?', 'If you work no more than 20 hours a week during the semester you stay in student health insurance, which you pay yourself — your employer deducts only pension insurance.'],
      ['Is this exactly my payslip?', 'It is an estimate. The official Lohnsteuer tables round differently and some allowances (like the full Vorsorgepauschale) are simplified.'],
    ],
  },
  {
    id: 'work-days-non-eu', group: 'germany', short: 'Work-day counter (non-EU)', rulesBased: true,
    question: 'How many days can I still work this year as a non-EU student in Germany?',
    description: `Non-EU students may work ${R.nonEuWorkDays.fullDays} full days or ${R.nonEuWorkDays.halfDays} half days a year. Log your days and see what's left.`,
    fields: [{ name: 'days', label: 'Days worked', type: 'rows', columns: [{ name: 'date', label: 'Date', type: 'date' }, { name: 'kind', label: 'Full or half day', type: 'select', options: [['full', 'Full day'], ['half', 'Half day']] }], value: [{ date: `${new Date().getFullYear()}-01-15`, kind: 'full' }] }],
    compute: (v) => {
      const entries = ((v.days as Record<string, string>[]) ?? []).filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date)).map((e) => ({ date: e.date, kind: (String(e.kind).toLowerCase().startsWith('h') ? 'half' : 'full') as 'full' | 'half' }));
      const year = new Date().getFullYear();
      const r = c.workDays(entries, year);
      return {
        headline: r.over ? 'You are over the limit' : `${r.remainingFull} full days left in ${year}`,
        sub: `or ${r.remainingHalf} half days (≤ 4 hours)`,
        rows: [['Used (full-day equivalents)', String(r.usedFullEquivalent)], ['Yearly limit', `${R.nonEuWorkDays.fullDays} full / ${R.nonEuWorkDays.halfDays} half days`]],
        bars: [{ label: 'Used', value: r.usedFullEquivalent, tone: 'bad' }, { label: 'Left', value: r.remainingFull, tone: 'good' }],
        notes: ['Jobs as a student assistant at your own university (HiWi) don’t count towards this limit, but tell the immigration office about them.', 'A half day is up to 4 hours. Mandatory internships that are part of your study plan don’t count.'],
      };
    },
    explain: 'The limit is counted per calendar year. Two half days equal one full day. Days are saved in the share link only, so bookmark it.',
    sources: [{ label: 'Make it in Germany: working while studying', url: R.nonEuWorkDays.source }],
    faq: [['How many days can international students work in Germany?', `Since 2024: ${R.nonEuWorkDays.fullDays} full or ${R.nonEuWorkDays.halfDays} half days per year for students from outside the EU.`], ['Do university jobs count?', 'Student assistant jobs at your own university are generally exempt, but must be reported to the immigration office.']],
  },
  {
    id: 'blocked-account', group: 'germany', short: 'Blocked account planner', rulesBased: true,
    question: 'How long will my blocked account (Sperrkonto) money last?',
    uses: ['blockedAccount'],
    description: `Plan your German blocked account: enter your deposit and what you spend a month, and see how long the money lasts and what is left after each month.`,
    fields: [
      { name: 'deposit', label: 'Deposit', type: 'number', value: R.blockedAccount.yearly, step: 100, suffix: '€' },
      { name: 'costs', label: 'What you spend a month', type: 'number', value: 850, step: 10, suffix: '€' },
      { name: 'income', label: 'Income from a job a month', type: 'number', value: 0, step: 10, suffix: '€' },
      { name: 'payout', label: 'Payout from the account a month', type: 'number', value: R.blockedAccount.monthly, step: 1, suffix: '€' },
    ],
    compute: (v) => {
      const [deposit, payout, costs] = [n(v.deposit), n(v.payout), n(v.costs)];
      if (deposit <= 0 || payout <= 0) return { headline: 'Enter your deposit and the monthly payout' };
      const r = c.blockedAccount(deposit, payout, costs, n(v.income));
      const short = r.balance < 0;
      const lasts = Math.floor(r.lasts * 10) / 10;
      const months = [1, 3, 6, 9, 12].filter((m) => m <= Math.max(r.months, 1));
      return {
        headline: r.lasts === Infinity ? 'Your income covers everything' : short ? `${money(-r.balance)} short every month` : `Your money lasts ${lasts.toLocaleString('en-GB')} months`,
        sub: r.lasts === Infinity
          ? `You keep the full payout of ${money(payout)} a month.`
          : short
            ? `You need ${money(r.need)} a month, but the account pays out ${money(payout)}. That is ${money(-r.balance * 12)} missing in a year.`
            : `You need ${money(r.need)} of the ${money(payout)} payout, so ${money(r.balance)} a month is left over.`,
        bars: [{ label: 'Payout a month', value: payout, tone: 'neutral' }, { label: 'You need', value: r.need, tone: short ? 'bad' : 'good' }],
        rows: [
          ['You spend in a year', money(costs * 12)],
          ['The account pays out for', `${r.months} months`],
          ...months.map((m): [string, string] => {
            const x = r.left(m);
            return [`After ${m} month${m > 1 ? 's' : ''}`, `${money(x.inAccount)} in the account, ${x.inPocket < 0 ? `${money(-x.inPocket)} missing` : `${money(x.inPocket)} saved`}`];
          }),
        ],
        notes: [`The visa requirement for ${R.asOf.slice(0, 4)} is ${money(R.blockedAccount.yearly)} per year (${money(R.blockedAccount.monthly)} a month). Check the current amount with the German mission in your country.`],
      };
    },
    explain: 'The bank releases a fixed amount each month, even if you spend less. If you need less than the payout, the rest builds up and your deposit lasts longer. If you need more, the account cannot pay you faster, so you have to cover the difference yourself.',
    formula: 'months = deposit ÷ (spending − income), as long as that is not more than the payout',
    sources: [{ label: 'Federal Foreign Office: proof of financial resources', url: R.blockedAccount.source }],
    faq: [['How much money do I need in a blocked account?', `For ${R.asOf.slice(0, 4)}: ${money(R.blockedAccount.yearly)} per year, released as ${money(R.blockedAccount.monthly)} a month.`]],
  },
  {
    id: 'rundfunkbeitrag-split', group: 'germany', short: 'Rundfunkbeitrag WG split', rulesBased: true,
    question: 'How do we split the Rundfunkbeitrag in our flat share?',
    uses: ['rundfunkbeitrag'],
    description: `One flat pays one broadcasting fee (€${R.rundfunkbeitrag.monthly}/month). Split it fairly between flatmates.`,
    fields: [{ name: 'people', label: 'People in the flat', type: 'number', value: 3, min: 1, step: 1 }, { name: 'fee', label: 'Fee per month', type: 'number', value: R.rundfunkbeitrag.monthly, step: 0.01, suffix: '€' }],
    compute: (v) => {
      const r = c.rundfunk(n(v.people), n(v.fee));
      return { headline: `${money(r.perPersonMonth)} each per month`, sub: `${money(r.perPersonYear)} each per year`, rows: [['Flat pays', `${money(r.household)}/month`], ['Billed every 3 months', money(r.household * 3)]], notes: ['Only one person registers and pays; the others are named as co-residents so they aren’t billed separately.', 'BAföG recipients who don’t live with their parents can apply for an exemption — then the flat still pays once, via someone else.'] };
    },
    explain: 'The fee is per household, not per person: split it by the number of adults.',
    sources: [{ label: 'rundfunkbeitrag.de', url: R.rundfunkbeitrag.source }],
    faq: [['Do I pay the Rundfunkbeitrag in a WG?', 'The flat pays once. One person registers; flatmates split the cost among themselves.']],
  },
  {
    id: 'deutschlandticket', group: 'germany', short: 'Deutschlandticket vs single tickets', rulesBased: true,
    question: 'Is the Deutschlandticket worth it for me?',
    uses: ['deutschlandticket'],
    description: `Compare the €${R.deutschlandticket.monthly.toFixed(2)}/month Deutschlandticket with paying for single tickets.`,
    fields: [{ name: 'trips', label: 'Trips per month', type: 'number', value: 30, step: 1, min: 0 }, { name: 'fare', label: 'Single fare', type: 'number', value: 3.5, step: 0.1, suffix: '€' }, { name: 'price', label: 'Deutschlandticket price', type: 'number', value: R.deutschlandticket.monthly, step: 0.1, suffix: '€' }],
    compute: (v) => {
      const r = c.dticket(n(v.trips), n(v.fare), n(v.price));
      return { headline: r.saving > 0 ? `You save ${money(r.saving)} a month` : `Single tickets are ${money(-r.saving)} cheaper`, sub: `Break-even: ${r.breakEvenTrips} trips a month`, bars: [{ label: 'Single tickets', value: r.singleTotal, tone: r.saving > 0 ? 'bad' : 'good' }, { label: 'Deutschlandticket', value: r.ticket, tone: r.saving > 0 ? 'good' : 'bad' }], notes: ['Many universities offer the Deutschlandticket as a discounted Semesterticket upgrade — check your student union first.'] };
    },
    explain: 'Break-even trips = ticket price ÷ single fare, rounded up.',
    sources: [{ label: 'Bundesregierung: Deutschlandticket', url: R.deutschlandticket.source }],
    faq: [['How many trips make the Deutschlandticket worth it?', `At €3.50 a trip, ${Math.ceil(R.deutschlandticket.monthly / 3.5)} trips a month.`]],
  },
  {
    id: 'rent-split', group: 'germany', short: 'Rent split by room size',
    question: 'How do we split rent fairly when the rooms are different sizes?',
    description: 'Split rent and utilities in a shared flat: shared space equally, private rooms by size.',
    fields: [
      { name: 'total', label: 'Rent + utilities (Warmmiete)', type: 'number', value: 1500, step: 10, suffix: '€' },
      { name: 'common', label: 'Shared space (kitchen, bath, hall)', type: 'number', value: 35, step: 1, suffix: 'm²' },
      { name: 'rooms', label: 'Rooms', type: 'rows', columns: [{ name: 'name', label: 'Name', type: 'text' }, { name: 'm2', label: 'm²', type: 'number' }], value: [{ name: 'Anna', m2: 14 }, { name: 'Ravi', m2: 18 }, { name: 'Lea', m2: 11 }] },
    ],
    compute: (v) => {
      const rooms = ((v.rooms as Record<string, unknown>[]) ?? []).filter((r) => n(r.m2) > 0).map((r) => ({ name: String(r.name || 'Room'), m2: n(r.m2) }));
      if (!rooms.length) return { headline: 'Add at least one room' };
      const r = c.rentSplit(n(v.total), n(v.common), rooms);
      return { headline: r.map((x) => `${x.name} ${money(x.share)}`).join(' · '), rows: r.map((x, i) => [`${x.name} (${rooms[i].m2} m²)`, money(x.share)]), bars: r.map((x) => ({ label: x.name, value: x.share })) };
    },
    explain: 'Each person gets an equal slice of the shared space plus their own room; the rent is divided in proportion to those areas.',
    formula: 'share = total × (room + shared ÷ people) ÷ (all rooms + shared)',
    faq: [['What is the fairest way to split rent?', 'Splitting by area — shared space equally, private rooms by size — is the most common fair method. Agree on it in writing before moving in.']],
  },
  {
    id: 'eur-inr-transfer', group: 'germany', short: 'EUR → INR transfer cost',
    question: 'Which way of sending money from Germany to India gives me the most rupees?',
    description: 'Compare money-transfer providers by what actually arrives: fixed fee plus exchange-rate margin. Enter today’s numbers from each provider.',
    fields: [
      { name: 'amount', label: 'Amount to send', type: 'number', value: 1000, step: 10, suffix: '€' },
      { name: 'rate', label: 'Mid-market rate today (₹ per €)', type: 'number', value: 90, step: 0.01 },
      { name: 'providers', label: 'Providers (fee in €, margin in % below mid-market)', type: 'rows', columns: [{ name: 'name', label: 'Provider', type: 'text' }, { name: 'fee', label: 'Fee €', type: 'number' }, { name: 'margin', label: 'Margin %', type: 'number' }], value: [{ name: 'Example A — edit me', fee: 3, margin: 0.5 }, { name: 'Example B — edit me', fee: 0, margin: 2.5 }] },
    ],
    compute: (v) => {
      const ps = ((v.providers as Record<string, unknown>[]) ?? []).map((p) => ({ name: String(p.name || 'Provider'), feeEur: n(p.fee), marginPct: n(p.margin) }));
      if (!ps.length || !n(v.rate)) return { headline: 'Enter the mid-market rate and at least one provider' };
      const r = c.transfer(n(v.amount), n(v.rate), ps);
      return { headline: `${r[0].name}: ${money(r[0].received, 'INR')} arrives`, sub: `${money(r[0].received - r[r.length - 1].received, 'INR')} more than the worst option`, rows: r.map((x) => [x.name, `${money(x.received, 'INR')} · costs ${money(x.costEur)}`]), notes: ['Check each provider’s quote on the same day — rates move. No rates are fetched automatically.'] };
    },
    explain: 'What arrives = (amount − fee) × mid-market rate × (1 − margin). A "no fee" offer with a 2–3 % margin is often the most expensive.',
    faq: [['Why do zero-fee transfers cost money?', 'The cost hides in the exchange rate: they pay you less than the mid-market rate.']],
  },
  {
    id: 'grade-converter', group: 'germany', short: 'Indian % / CGPA → German grade',
    question: 'What is my Indian percentage or CGPA in the German grading system?',
    description: 'Convert Indian marks (percentage or CGPA) to the German 1.0–4.0 scale with the modified Bavarian formula used by most universities and uni-assist.',
    fields: [
      { name: 'yours', label: 'Your result', type: 'number', value: 78, step: 0.01 },
      { name: 'best', label: 'Best possible (Nmax)', type: 'number', value: 100, step: 0.01 },
      { name: 'pass', label: 'Minimum pass (Nmin)', type: 'number', value: 40, step: 0.01 },
    ],
    compute: (v) => {
      const r = c.germanGrade(n(v.yours), n(v.best), n(v.pass));
      return { headline: r.failed ? 'Below the pass mark' : `German grade ${r.grade.toFixed(1)}`, sub: `exact value ${r.raw.toFixed(3)} (truncated, not rounded)`, rows: [['1.0–1.5', 'sehr gut (very good)'], ['1.6–2.5', 'gut (good)'], ['2.6–3.5', 'befriedigend (satisfactory)'], ['3.6–4.0', 'ausreichend (sufficient)']], notes: ['For CGPA on a 10-point scale use best 10 and your university’s pass mark (often 4 or 5). Some universities use the best grade actually achieved in your batch as Nmax — check their rules.'] };
    },
    explain: 'The modified Bavarian formula maps your best-possible mark to 1.0 and the minimum pass mark to 4.0, linearly in between.',
    formula: 'German grade = 1 + 3 × (Nmax − your result) ÷ (Nmax − Nmin)',
    sources: [{ label: 'KMK: Umrechnung ausländischer Noten (modified Bavarian formula)', url: 'https://anabin.kmk.org/' }],
    faq: [['What is 75 % in the German grading system?', 'With Nmax 100 and Nmin 40: 1 + 3 × 25 ÷ 60 = 2.25, truncated to 2.2.'], ['Does uni-assist use this formula?', 'Most German universities and uni-assist use the modified Bavarian formula; the Nmax and Nmin they use can differ.']],
  },
  // ---------------------------------------------------------------- General
  {
    id: 'calculator', group: 'general', short: 'Calculator',
    question: 'Calculator', description: 'A simple, safe calculator with memory, square root and percent — keyboard friendly.',
    fields: [{ name: 'expr', label: 'Expression', type: 'select', value: '', options: [] }],
    compute: (v) => {
      try {
        const x = evaluate(String(v.expr ?? ''));
        return { headline: String(+x.toPrecision(12)) };
      } catch (e) {
        return { headline: '—', notes: [(e as Error).message] };
      }
    },
    explain: 'Supports + − × ÷ ^ %, parentheses, sqrt, sin, cos, tan, ln, log, pi and e. Expressions are parsed, not eval()-ed.',
    faq: [],
  },
  {
    id: 'emi', group: 'general', short: 'Loan EMI', currency: true,
    question: 'What will my monthly loan instalment (EMI) be?',
    description: 'Monthly instalment, total interest and total cost of a loan — home, education or car.',
    fields: [curField, { name: 'p', label: 'Loan amount', type: 'number', value: 500000, step: 1000 }, { name: 'r', label: 'Interest rate (% per year)', type: 'number', value: 9, step: 0.05 }, { name: 'y', label: 'Tenure (years)', type: 'number', value: 5, step: 0.5 }],
    compute: (v) => {
      const r = c.emi(n(v.p), n(v.r), Math.round(n(v.y) * 12));
      const cur = String(v.cur);
      return { headline: `${money(r.emi, cur)} a month`, rows: [['Total interest', money(r.interest, cur)], ['Total paid', money(r.total, cur)]], bars: [{ label: 'Principal', value: n(v.p), tone: 'good' }, { label: 'Interest', value: r.interest, tone: 'bad' }] };
    },
    explain: 'Standard reducing-balance formula used by banks.',
    formula: 'EMI = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1), r = monthly rate, n = months',
    faq: [['What is EMI?', 'Equated monthly instalment: the fixed amount you pay each month until the loan and interest are repaid.']],
  },
  {
    id: 'sip', group: 'general', short: 'SIP returns', currency: true,
    question: 'How much will my monthly SIP grow to?',
    description: 'Future value of a monthly systematic investment plan at an assumed annual return.',
    fields: [curField, { name: 'm', label: 'Monthly investment', type: 'number', value: 5000, step: 100 }, { name: 'r', label: 'Expected return (% per year)', type: 'number', value: 12, step: 0.5 }, { name: 'y', label: 'Years', type: 'number', value: 10, step: 1 }],
    compute: (v) => {
      const r = c.sip(n(v.m), n(v.r), n(v.y));
      const cur = String(v.cur);
      return { headline: money(r.value, cur), rows: [['You invest', money(r.invested, cur)], ['Estimated gain', money(r.gain, cur)]], bars: [{ label: 'Invested', value: r.invested, tone: 'neutral' }, { label: 'Gain', value: r.gain, tone: 'good' }], notes: ['Returns are not guaranteed; real markets don’t grow at a fixed rate.'] };
    },
    explain: 'Each monthly contribution compounds monthly until the end.',
    formula: 'FV = P × ((1 + i)ⁿ − 1) ÷ i × (1 + i)',
    faq: [],
  },
  {
    id: 'fixed-deposit', group: 'general', short: 'Fixed deposit', currency: true,
    question: 'What will my fixed deposit be worth at maturity?',
    description: 'Maturity amount of a fixed deposit with quarterly compounding (as most Indian banks use).',
    fields: [curField, { name: 'p', label: 'Deposit', type: 'number', value: 100000, step: 1000 }, { name: 'r', label: 'Interest rate (% per year)', type: 'number', value: 7, step: 0.05 }, { name: 'y', label: 'Years', type: 'number', value: 3, step: 0.5 }],
    compute: (v) => {
      const r = c.fd(n(v.p), n(v.r), n(v.y));
      const cur = String(v.cur);
      return { headline: money(r.maturity, cur), rows: [['Interest earned', money(r.interest, cur)]] };
    },
    explain: 'Compound interest credited four times a year.',
    formula: 'A = P × (1 + r ÷ 4)^(4t)',
    faq: [],
  },
  {
    id: 'lumpsum', group: 'general', short: 'Lump-sum investment', currency: true,
    question: 'What will a one-time investment grow to?',
    description: 'Future value of a single investment at a fixed annual return.',
    fields: [curField, { name: 'p', label: 'Amount', type: 'number', value: 100000, step: 1000 }, { name: 'r', label: 'Return (% per year)', type: 'number', value: 10, step: 0.5 }, { name: 'y', label: 'Years', type: 'number', value: 10, step: 1 }],
    compute: (v) => {
      const r = c.lumpsum(n(v.p), n(v.r), n(v.y));
      return { headline: money(r.value, String(v.cur)), rows: [['Gain', money(r.gain, String(v.cur))]] };
    },
    explain: 'Yearly compounding.',
    formula: 'FV = P × (1 + r)ᵗ',
    faq: [],
  },
  {
    id: 'bmi', group: 'general', short: 'BMI',
    question: 'What is my BMI?',
    description: 'Body-mass index from weight and height, with the WHO adult category.',
    fields: [{ name: 'kg', label: 'Weight', type: 'number', value: 70, step: 0.1, suffix: 'kg' }, { name: 'cm', label: 'Height', type: 'number', value: 175, step: 0.5, suffix: 'cm' }],
    compute: (v) => {
      const r = c.bmi(n(v.kg), n(v.cm));
      return { headline: `BMI ${r.bmi.toFixed(1)}`, sub: r.category, notes: ['BMI doesn’t account for muscle, age or body shape. It’s a screening number, not a diagnosis.'] };
    },
    explain: 'Weight in kilograms divided by height in metres squared. WHO adult categories: under 18.5 underweight, 18.5–24.9 healthy, 25–29.9 overweight, 30+ obesity.',
    formula: 'BMI = kg ÷ m²',
    faq: [],
  },
  {
    id: 'ideal-weight', group: 'general', short: 'Ideal body weight',
    question: 'What is my ideal body weight?',
    description: 'Ideal body weight by the Devine, Robinson and Miller formulas — the ones used to dose medicines, not fitness targets.',
    fields: [{ name: 'cm', label: 'Height', type: 'number', value: 175, step: 0.5, suffix: 'cm' }, { name: 'sex', label: 'Sex', type: 'select', value: 'male', options: [['male', 'Male'], ['female', 'Female']] }],
    compute: (v) => {
      const r = c.idealWeight(n(v.cm), v.sex as 'male' | 'female');
      const notes = n(v.cm) < 152.4 ? ['These formulas are defined for heights of 152.4 cm (5 ft) and above.'] : [];
      return { headline: `${r.devine.toFixed(1)} kg (Devine)`, rows: [['Devine (1974)', `${r.devine.toFixed(1)} kg`], ['Robinson (1983)', `${r.robinson.toFixed(1)} kg`], ['Miller (1983)', `${r.miller.toFixed(1)} kg`]], notes: [...notes, 'The old version of this page labelled “height − 100 − 10 %” as Devine; that is the Broca index, not Devine.'] };
    },
    explain: 'Each formula starts from a base weight at 5 ft (152.4 cm) and adds a fixed amount per inch above it.',
    formula: 'Devine: 50 kg (men) / 45.5 kg (women) + 2.3 kg per inch over 5 ft',
    sources: [{ label: 'Devine BJ. Gentamicin therapy. Drug Intell Clin Pharm 1974;8:650–655', url: 'https://doi.org/10.1177/106002807400801104' }, { label: 'Robinson JD et al. Am J Hosp Pharm 1983;40:1016–1019', url: 'https://doi.org/10.1093/ajhp/40.6.1016' }, { label: 'Miller DR et al. Am J Hosp Pharm 1983;40:1622', url: 'https://doi.org/10.1093/ajhp/40.10.1622' }],
    faq: [],
  },
  {
    id: 'trip-eta', group: 'general', short: 'Trip arrival time',
    question: 'When will I arrive?',
    description: 'Travel time and arrival clock time from distance and average speed.',
    fields: [{ name: 'km', label: 'Distance', type: 'number', value: 300, step: 1, suffix: 'km' }, { name: 'kmh', label: 'Average speed', type: 'number', value: 90, step: 1, suffix: 'km/h' }, { name: 'start', label: 'Start time', type: 'time', value: '09:00' }],
    compute: (v) => {
      const [h, m] = String(v.start || '09:00').split(':').map(Number);
      const start = new Date(2026, 0, 1, h, m);
      const r = c.eta(n(v.km), Math.max(1, n(v.kmh)), start);
      return { headline: `Arrive ${r.arrival.toTimeString().slice(0, 5)}`, sub: `${Math.floor(r.minutes / 60)} h ${Math.round(r.minutes % 60)} min on the road` };
    },
    explain: 'Time = distance ÷ speed. Add breaks yourself — 15 minutes every two hours is a good rule.',
    faq: [],
  },
  {
    id: 'fuel-cost', group: 'general', short: 'Fuel cost', currency: true,
    question: 'How much will the fuel for this trip cost?',
    description: 'Fuel needed and its cost from distance, consumption and fuel price.',
    fields: [curField, { name: 'km', label: 'Distance', type: 'number', value: 350, step: 1, suffix: 'km' }, { name: 'l', label: 'Consumption', type: 'number', value: 6.5, step: 0.1, suffix: 'l/100 km' }, { name: 'price', label: 'Fuel price per litre', type: 'number', value: 1.8, step: 0.01 }, { name: 'people', label: 'Split between', type: 'number', value: 1, step: 1, min: 1 }],
    compute: (v) => {
      const r = c.fuelCost(n(v.km), n(v.l), n(v.price));
      const cur = String(v.cur);
      return { headline: money(r.cost, cur), sub: n(v.people) > 1 ? `${money(r.cost / n(v.people), cur)} each` : undefined, rows: [['Fuel needed', `${r.litres.toFixed(1)} l`]] };
    },
    explain: 'litres = km × consumption ÷ 100; cost = litres × price.',
    faq: [],
  },
  {
    id: 'tyre-size', group: 'general', short: 'Tyre size & speedometer',
    question: 'How does a new tyre size change my speedometer?',
    description: 'Compare two tyre sizes: diameter change and your real speed at an indicated speed.',
    fields: [{ name: 'w1', label: 'Old width (mm)', type: 'number', value: 205, step: 5 }, { name: 'a1', label: 'Old aspect (%)', type: 'number', value: 55, step: 5 }, { name: 'r1', label: 'Old rim (in)', type: 'number', value: 16, step: 1 }, { name: 'w2', label: 'New width (mm)', type: 'number', value: 225, step: 5 }, { name: 'a2', label: 'New aspect (%)', type: 'number', value: 45, step: 5 }, { name: 'r2', label: 'New rim (in)', type: 'number', value: 17, step: 1 }, { name: 'speed', label: 'Speedometer shows', type: 'number', value: 100, step: 1, suffix: 'km/h' }],
    compute: (v) => {
      const r = c.tyreDeviation([n(v.w1), n(v.a1), n(v.r1)], [n(v.w2), n(v.a2), n(v.r2)], n(v.speed));
      return { headline: `${r.pct >= 0 ? '+' : ''}${r.pct.toFixed(2)} % diameter`, sub: `At ${n(v.speed)} km/h shown you really drive ${r.actual.toFixed(1)} km/h`, rows: [['Old diameter', `${r.oldD.toFixed(1)} mm`], ['New diameter', `${r.newD.toFixed(1)} mm`]], notes: Math.abs(r.pct) > 3 ? ['More than ±3 % is usually not allowed without approval (in Germany: check your COC / TÜV).'] : [] };
    },
    explain: 'Diameter = rim × 25.4 + 2 × width × aspect ÷ 100.',
    faq: [],
  },
];

export const byId = (id: string) => CALCS.find((x) => x.id === id)!;
