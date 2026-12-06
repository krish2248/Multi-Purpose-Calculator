import { CALCS } from '../calc/registry';
export function GET() {
  const base = 'https://krish2248.github.io/Multi-Purpose-Calculator';
  const urls = ['/', '/calculator/', ...CALCS.filter((c) => c.id !== 'calculator').map((c) => `/c/${c.id}/`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('')}</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
}
