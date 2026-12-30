// Cafe owner sends one offer to all consented customers
import { db, sendTemplate } from './_lib/wa.js';

const BATCH = 200;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const client = db();
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const { data: auth } = await client.auth.getUser(token);
  if (!auth?.user) return res.status(401).json({ error: 'Please log in again' });

  // template variables cannot contain new lines or tabs
  const offer = String(req.body?.offer || '').replace(/\s+/g, ' ').trim();
  if (!offer || offer.length > 300) return res.status(400).json({ error: 'Offer must be 1 to 300 characters' });

  const { data: cafe } = await client.from('cafes').select('id,name').eq('owner_id', auth.user.id).limit(1).maybeSingle();
  if (!cafe) return res.status(403).json({ error: 'No cafe for this account' });

  const { data: list, error } = await client.rpc('claim_offer_batch', { p_cafe: cafe.id, p_limit: BATCH });
  if (error) return res.status(500).json({ error: error.message });

  let sent = 0;
  let problem = '';
  for (let i = 0; i < list.length; i += 10) {
    const results = await Promise.all(list.slice(i, i + 10).map(async (c) => {
      const r = await sendTemplate(c.phone, 'cafe_offer', [c.name, offer, cafe.name]);
      // failed ones can be retried
      if (!r.ok) await client.from('customers').update({ last_offer_at: null }).eq('id', c.id);
      return r;
    }));
    sent += results.filter((r) => r.ok).length;
    problem = results.find((r) => !r.ok)?.error || problem;
    if (results.every((r) => !r.ok)) {
      // setup is broken: release the rest and stop
      const rest = list.slice(i + 10).map((c) => c.id);
      if (rest.length) await client.from('customers').update({ last_offer_at: null }).in('id', rest);
      break;
    }
  }
  res.json({ found: list.length, sent, error: problem, more: list.length === BATCH });
}
