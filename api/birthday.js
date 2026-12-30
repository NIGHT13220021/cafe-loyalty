// Runs once a day (vercel.json cron, about 9 AM IST)
import { db, sendTemplate } from './_lib/wa.js';

export default async function handler(req, res) {
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`)
    return res.status(401).json({ error: 'unauthorized' });
  const client = db();
  const { data, error } = await client.rpc('birthdays_today');
  if (error) return res.status(500).json({ error: error.message });
  let sent = 0;
  for (const p of data) {
    const r = await sendTemplate(p.phone, 'birthday_wish', [p.name, p.cafe]);
    if (!r.ok) continue;
    await client.from('customers').update({ last_wished: p.year }).eq('id', p.id);
    sent++;
  }
  res.json({ found: data.length, sent });
}
