// Daily ping so the free Supabase project never pauses for inactivity.
// Triggered by the Vercel cron in vercel.json (also safe to open by hand).
const SB_URL = 'https://ahccfpviprtqxcpklkwf.supabase.co';
const SB_KEY = 'sb_publishable_5NI48TN3v7JZb5R0ZaQ0ow_Cp-iUF8U'; // publishable: read-only under RLS

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const r = await fetch(`${SB_URL}/rest/v1/intl_stock?select=id&limit=1`, { headers: { apikey: SB_KEY } });
    const ok = r.ok;
    res.status(ok ? 200 : 502).json({ ok, supabase: r.status, at: new Date().toISOString() });
  } catch (e) {
    res.status(502).json({ ok: false, error: e.message, at: new Date().toISOString() });
  }
}
