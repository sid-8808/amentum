// GET /api/press -> news articles that mention Amentum Sports (newest first, max 6).
// Cached 6 h at Vercel's edge; the home page hides the section when the list is empty.
import { PRESS_FEEDS, parsePress } from './_lib/press.js';

const UA = { 'user-agent': 'Mozilla/5.0 (compatible; AmentumSportsPress/1.0; +https://amentums.com)' };
async function get(url, ms = 12000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: UA, signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return await r.text();
  } finally { clearTimeout(t); }
}

export default async function handler(req, res) {
  const feeds = await Promise.allSettled(PRESS_FEEDS.map(u => get(u)));
  const ok = feeds.filter(f => f.status === 'fulfilled').map(f => f.value);
  if (!ok.length) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, articles: [], errors: feeds.map(f => String(f.reason && f.reason.message || f.reason)) });
  }
  res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
  res.status(200).json({ ok: true, fetchedAt: new Date().toISOString(), articles: parsePress(ok) });
}
