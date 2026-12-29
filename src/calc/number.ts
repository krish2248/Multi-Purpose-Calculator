// Reads a number the way people type it: 1500, 1,500, 1.500, 1,50,000, 850,50, "€ 1.234,56".
/** `whole` = the field holds whole amounts (euros, km), so "1.500" means fifteen hundred, not one and a half. */
export function parseNumber(text: unknown, whole = false): number | null {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  let s = String(text ?? '').replace(/[\s\u00a0'’€₹$%]/g, '').replace(/−/g, '-');
  if (!s) return null;
  const dots = s.split('.').length - 1;
  const commas = s.split(',').length - 1;
  if (dots && commas) {
    const decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    s = s.replaceAll(decimal === '.' ? ',' : '.', '').replace(',', '.');
  } else if (commas) {
    const thousands = commas > 1 || (/^-?[1-9]\d{0,2},\d{3}$/.test(s));
    s = thousands ? s.replaceAll(',', '') : s.replace(',', '.');
  } else if (dots) {
    const thousands = dots > 1 || (whole && /^-?[1-9]\d{0,2}\.\d{3}$/.test(s));
    if (thousands) s = s.replaceAll('.', '');
  }
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}
