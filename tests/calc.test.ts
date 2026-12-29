import { describe, it, expect } from 'vitest';
import { evaluate, ExprError } from '../src/calc/expr';
import * as c from '../src/calc/calc';
import { parseNumber } from '../src/calc/number';
import { CALCS, byId, type Values } from '../src/calc/registry';

describe('expression parser (replaces eval)', () => {
  it.each([
    ['1+2*3', 7], ['(1+2)*3', 9], ['2^3^2', 512], ['-2^2', -4], ['10/4', 2.5], ['7%3', 1], ['sqrt(16)+1', 5], ['2×3−4÷2', 4], ['1.5e3/3', 500], ['--3', 3], ['pi', Math.PI], ['+5', 5],
  ])('%s = %s', (e, v) => expect(evaluate(e as string)).toBeCloseTo(v as number, 10));
  it.each(['', '1+', '(2', '2)', 'alert(1)', '1/0', 'x', '1..2'])('rejects %s', (e) => expect(() => evaluate(e)).toThrow(ExprError));
});

describe('finance', () => {
  it('EMI: 10 lakh at 8.5% for 20 years ≈ 8,678', () => expect(c.emi(1_000_000, 8.5, 240).emi).toBeCloseTo(8678.23, 1));
  it('EMI at 0% splits evenly', () => expect(c.emi(1200, 0, 12).emi).toBe(100));
  it('SIP 5,000/month, 12%, 10 years ≈ 11.6 lakh', () => expect(c.sip(5000, 12, 10).value).toBeCloseTo(1161695, -1));
  it('FD 1 lakh, 7%, 5 years, quarterly ≈ 1,41,478', () => expect(c.fd(100000, 7, 5).maturity).toBeCloseTo(141478, -1));
  it('lumpsum doubles at ~7.2% in 10 years', () => expect(c.lumpsum(100, 7.2, 10).value).toBeCloseTo(200.4, 0));
});

describe('health', () => {
  it('BMI 70 kg / 175 cm = 22.9 healthy', () => {
    const r = c.bmi(70, 175);
    expect(r.bmi).toBeCloseTo(22.86, 2);
    expect(r.category).toBe('Healthy weight');
  });
  it('Devine at 5 ft 10 in (177.8 cm), male = 73 kg', () => expect(c.idealWeight(177.8, 'male').devine).toBeCloseTo(73, 5));
  it('Robinson and Miller at 60 in equal their base values', () => {
    const r = c.idealWeight(152.4, 'female');
    expect(r.robinson).toBeCloseTo(49, 5);
    expect(r.miller).toBeCloseTo(53.1, 5);
  });
});

describe('travel', () => {
  it('tyre 205/55 R16 → 225/45 R17: 631.9 → 634.3 mm, +0.38% (100 shown = 100.4 real)', () => {
    const r = c.tyreDeviation([205, 55, 16], [225, 45, 17], 100);
    expect(r.oldD).toBeCloseTo(631.9, 1);
    expect(r.newD).toBeCloseTo(634.3, 1);
    expect(r.pct).toBeCloseTo(0.38, 2);
  });
  it('fuel 350 km at 6 l/100 km and €1.80 = €37.80', () => expect(c.fuelCost(350, 6, 1.8).cost).toBeCloseTo(37.8, 6));
});

describe('German income tax (tariff in force)', () => {
  it('zero up to the basic allowance', () => expect(c.incomeTax(c.rules.incomeTax.grundfreibetrag)).toBe(0));
  it('is continuous at every zone boundary', () => {
    const t = c.rules.incomeTax;
    for (const b of [t.zone2End, t.zone3End, t.zone4End]) expect(Math.abs(c.incomeTax(b + 1) - c.incomeTax(b))).toBeLessThanOrEqual(2);
  });
  it('is monotonic', () => {
    let prev = 0;
    for (let x = 0; x < 300000; x += 997) {
      const v = c.incomeTax(x);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
  it('Werkstudent on €1,000/month pays only pension insurance and no income tax', () => {
    const r = c.netPay({ grossMonthly: 1000, type: 'werkstudent', churchRate: 0 });
    expect(r.pension).toBeCloseTo(93, 6);
    expect(r.health).toBe(0);
    expect(r.incomeTax).toBe(0);
    expect(r.net).toBeCloseTo(907, 6);
  });
  it('Minijob over the limit is treated as a regular job', () => {
    const r = c.netPay({ grossMonthly: c.rules.minijob.monthlyLimit + 50, type: 'minijob', churchRate: 0 });
    expect(r.health).toBeGreaterThan(0);
    expect(r.notes[0]).toContain('above the Minijob limit');
  });
  it('social contributions stop at the ceilings', () => {
    const s = c.rules.social;
    const at = c.netPay({ grossMonthly: s.pensionCeilingMonthly, type: 'regular', churchRate: 0 });
    const above = c.netPay({ grossMonthly: s.pensionCeilingMonthly + 3000, type: 'regular', churchRate: 0 });
    expect(above.pension).toBeCloseTo(8850 * 0.093, 6);
    expect(above.unemployment).toBeCloseTo(at.unemployment, 6);
    expect(at.health).toBeCloseTo(6375 * 0.0875, 6);
    expect(above.care).toBeCloseTo(at.care, 6);
  });
  it('soli only above the threshold', () => {
    expect(c.soli(10000)).toBe(0);
    expect(c.soli(100000)).toBeCloseTo(5500, 6);
  });
});

describe('student helpers', () => {
  it('work days: 100 full + 40 half = 120 full-day equivalents, 20 left', () => {
    const e = [...Array(100)].map((_, i) => ({ date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`, kind: 'full' as const })).concat([...Array(40)].map(() => ({ date: '2026-03-01', kind: 'half' as const })));
    const r = c.workDays(e, 2026);
    expect(r.usedFullEquivalent).toBe(120);
    expect(r.remainingFull).toBe(20);
  });
  it('blocked account months', () => expect(c.blockedAccount(11904, 992).months).toBe(12));
  it('blocked account: spending 850 of a 992 payout makes 11,904 last 14 months', () => {
    const r = c.blockedAccount(11904, 992, 850);
    expect(r.lasts).toBeCloseTo(14.005, 2);
    expect(r.left(12)).toEqual({ inAccount: 0, inPocket: 1704 });
  });
  it('blocked account: spending more than the payout leaves a gap, a job closes it', () => {
    expect(c.blockedAccount(11904, 992, 1150).gapPerMonth).toBe(158);
    expect(c.blockedAccount(11904, 992, 1150, 300).gapPerMonth).toBe(0);
  });
  it('Rundfunk split', () => expect(c.rundfunk(3, 18.36).perPersonMonth).toBeCloseTo(6.12, 6));
  it('D-Ticket break-even', () => expect(c.dticket(10, 3.5, 63).breakEvenTrips).toBe(18));
  it('rent split sums to total and favours the bigger room', () => {
    const r = c.rentSplit(1200, 30, [{ name: 'A', m2: 10 }, { name: 'B', m2: 20 }]);
    expect(r[0].share + r[1].share).toBeCloseTo(1200, 6);
    expect(r[1].share).toBeGreaterThan(r[0].share);
  });
  it('transfer: lower fee + margin wins', () => {
    const r = c.transfer(1000, 90, [{ name: 'Bank', feeEur: 15, marginPct: 2 }, { name: 'App', feeEur: 4, marginPct: 0.4 }]);
    expect(r[0].name).toBe('App');
  });
  it('modified Bavarian formula: 75% with best 100, pass 40 → 2.2', () => {
    expect(c.germanGrade(75, 100, 40).grade).toBe(2.2);
    expect(c.germanGrade(100, 100, 40).grade).toBe(1);
    expect(c.germanGrade(30, 100, 40).failed).toBe(true);
  });
});

describe('numbers as people type them', () => {
  it.each([
    ['850', 850], ['1,500', 1500], ['1,50,000', 150000], ['850,50', 850.5], ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['€ 1 200', 1200], ['0,5', 0.5], ['90.125', 90.125], ['0,125', 0.125], ['.5', 0.5],
  ])('%s = %d', (s, x) => expect(parseNumber(s)).toBe(x));
  it('1.500 is fifteen hundred in a euro field, 1.5 in a rate field', () => {
    expect(parseNumber('1.500', true)).toBe(1500);
    expect(parseNumber('1.500')).toBe(1.5);
  });
  it.each(['', 'abc', '12a', '-'])('rejects "%s"', (s) => expect(parseNumber(s)).toBeNull());
});

describe('every input changes its calculator', () => {
  const defaults = (id: string): Values => Object.fromEntries(byId(id).fields.map((f) => [f.name, f.value]));
  for (const calc of CALCS)
    for (const f of calc.fields) {
      if (f.type !== 'number') continue;
      it(`${calc.id}: ${f.name}`, () => {
        const v = defaults(calc.id);
        const before = JSON.stringify(calc.compute(v));
        expect(JSON.stringify(calc.compute({ ...v, [f.name]: Number(f.value) * 2 + 3 }))).not.toBe(before);
      });
    }
});
