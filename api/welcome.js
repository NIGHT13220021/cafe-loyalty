// Called by the QR page right after a new registration. Sends at most once per customer.
import { db, sendTemplate } from './_lib/wa.js';

const DAILY_LIMIT = 100; // per cafe: protects your bill from fake registrations

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { slug, phone } = req.body || {};
  if (typeof slug !== 'string' || !/^[6-9][0-9]{9}$/.test(phone || '')) return res.status(400).end();
  const client = db();
  const { data: cafe } = await client.from('cafes').select('id,name,stamps_needed').eq('slug', slug).maybeSingle();
  if (!cafe) return res.status(204).end();

  const since = new Date(Date.now() - 86400000).toISOString();
  const { count, error } = await client.from('customers').select('id', { count: 'exact', head: true })
    .eq('cafe_id', cafe.id).gte('welcomed_at', since);
  if (error || count >= DAILY_LIMIT) return res.status(204).end();

  // claim first, so two requests cannot send twice
  const { data: c } = await client.from('customers').update({ welcomed_at: new Date().toISOString() })
    .eq('cafe_id', cafe.id).eq('phone', phone).eq('consent', true).is('welcomed_at', null)
    .gte('created_at', since).select('name').maybeSingle();
  if (c) await sendTemplate(phone, 'welcome_msg', [c.name, cafe.name, String(cafe.stamps_needed)]);
  res.status(204).end();
}
