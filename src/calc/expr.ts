// Safe arithmetic: tokenizer + shunting-yard → RPN evaluation. Replaces eval().
// Supports + − × ÷ ^ %, parentheses, unary minus, decimals, sqrt(), and constants pi, e.
export class ExprError extends Error {}
type Tok = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'lp' } | { t: 'rp' } | { t: 'fn'; v: string };
const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, neg: 2.5, '^': 3 }; // -2^2 = -(2^2)
const RIGHT = new Set(['^', 'neg']);
const FNS: Record<string, (x: number) => number> = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, abs: Math.abs };

function tokenize(src: string): Tok[] {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if (s[j] === 'e' && /[+-]?\d/.test(s.slice(j + 1, j + 3))) {
        j++;
        if (s[j] === '+' || s[j] === '-') j++;
        while (j < s.length && /\d/.test(s[j])) j++;
      }
      const v = Number(s.slice(i, j));
      if (!Number.isFinite(v)) throw new ExprError(`Bad number “${s.slice(i, j)}”`);
      out.push({ t: 'num', v });
      i = j;
    } else if (/[a-z]/i.test(c)) {
      let j = i;
      while (j < s.length && /[a-z]/i.test(s[j])) j++;
      const w = s.slice(i, j).toLowerCase();
      if (w === 'pi') out.push({ t: 'num', v: Math.PI });
      else if (w === 'e') out.push({ t: 'num', v: Math.E });
      else if (w in FNS) out.push({ t: 'fn', v: w });
      else throw new ExprError(`Unknown name “${w}”`);
      i = j;
    } else if ('+-*/^%'.includes(c)) {
      const prev = out[out.length - 1];
      const unary = c === '-' && (!prev || prev.t === 'op' || prev.t === 'lp' || prev.t === 'fn');
      if (c === '+' && (!prev || prev.t === 'op' || prev.t === 'lp')) { i++; continue; }
      out.push({ t: 'op', v: unary ? 'neg' : c });
      i++;
    } else if (c === '(') { out.push({ t: 'lp' }); i++; }
    else if (c === ')') { out.push({ t: 'rp' }); i++; }
    else throw new ExprError(`Unexpected “${c}”`);
  }
  return out;
}

export function evaluate(src: string): number {
  const toks = tokenize(src);
  if (!toks.length) throw new ExprError('Empty expression');
  const out: Tok[] = [];
  const ops: Tok[] = [];
  for (const tk of toks) {
    if (tk.t === 'num') out.push(tk);
    else if (tk.t === 'fn') ops.push(tk);
    else if (tk.t === 'op') {
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (top.t === 'fn' || (top.t === 'op' && (PREC[top.v] > PREC[tk.v] || (PREC[top.v] === PREC[tk.v] && !RIGHT.has(tk.v))))) out.push(ops.pop()!);
        else break;
      }
      ops.push(tk);
    } else if (tk.t === 'lp') ops.push(tk);
    else {
      while (ops.length && ops[ops.length - 1].t !== 'lp') out.push(ops.pop()!);
      if (!ops.length) throw new ExprError('Unbalanced parentheses');
      ops.pop();
      if (ops.length && ops[ops.length - 1].t === 'fn') out.push(ops.pop()!);
    }
  }
  while (ops.length) {
    const o = ops.pop()!;
    if (o.t === 'lp') throw new ExprError('Unbalanced parentheses');
    out.push(o);
  }
  const st: number[] = [];
  for (const tk of out) {
    if (tk.t === 'num') st.push(tk.v);
    else if (tk.t === 'fn') {
      if (!st.length) throw new ExprError('Missing value');
      st.push(FNS[tk.v](st.pop()!));
    } else if (tk.t === 'op') {
      if (tk.v === 'neg') {
        if (!st.length) throw new ExprError('Missing value');
        st.push(-st.pop()!);
        continue;
      }
      const b = st.pop();
      const a = st.pop();
      if (a === undefined || b === undefined) throw new ExprError('Missing value');
      st.push(tk.v === '+' ? a + b : tk.v === '-' ? a - b : tk.v === '*' ? a * b : tk.v === '/' ? a / b : tk.v === '%' ? a % b : a ** b);
    }
  }
  if (st.length !== 1 || !Number.isFinite(st[0])) throw new ExprError(st.length !== 1 ? 'Incomplete expression' : 'Result is not a finite number');
  return st[0];
}
