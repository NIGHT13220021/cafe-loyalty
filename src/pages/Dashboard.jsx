import { useCallback, useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { supabase } from '../supabase';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(5);
const wa = (c, text) => `https://wa.me/91${c.phone}?text=${encodeURIComponent(text)}`;

export default function Dashboard() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <main className="box">Loading...</main>;
  return session ? <Home /> : <Login />;
}

export function Login({ title = 'Cafe owner login' }) {
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await supabase.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
    if (error) setError(error.message);
  }
  return (
    <main className="box">
      <h1>{title}</h1>
      <form onSubmit={submit}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        {error && <p className="error">{error}</p>}
        <button>Sign in</button>
      </form>
    </main>
  );
}

function Home() {
  const [cafe, setCafe] = useState(undefined);
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [offer, setOffer] = useState('Buy 1 get 1 coffee this weekend!');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);

  async function sendAll() {
    if (!window.confirm('Send this offer on WhatsApp to all customers who agreed?')) return;
    setSending(true);
    setStatus('Sending...');
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch('/api/send-offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
        body: JSON.stringify({ offer }),
      });
      const out = await r.json();
      if (!r.ok) setStatus(out.error);
      else setStatus(`Sent ${out.sent} of ${out.found}.${out.error ? ' Problem: ' + out.error : ''}${out.more ? ' Press again for the rest.' : ''}`);
    } catch {
      setStatus('Could not reach the server.');
    }
    setSending(false);
  }

  const load = useCallback(async () => {
    const { data: c, error: e1 } = await supabase.from('cafes').select('*').limit(1).maybeSingle();
    if (e1) return setError(e1.message);
    setCafe(c);
    if (!c) return;
    // Supabase returns max 1000 rows per request: add paging when you cross that
    const { data, error: e2 } = await supabase.from('customers').select('*').eq('cafe_id', c.id).order('created_at', { ascending: false });
    if (e2) return setError(e2.message);
    setList(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(fn, id) {
    const { error } = await supabase.rpc(fn, { p_customer: id });
    setError(error ? error.message : '');
    load();
  }

  if (cafe === undefined) return <main className="box">{error || 'Loading...'}</main>;
  if (!cafe)
    return (
      <main className="box">
        <p>No cafe is linked to this account. Please contact support.</p>
        <button onClick={() => supabase.auth.signOut()}>Log out</button>
      </main>
    );

  const url = `${window.location.origin}/r/${cafe.slug}`;
  const birthdays = list.filter((c) => c.consent && c.birthday?.slice(5) === today());
  const shown = list.filter((c) => (c.name + c.phone).toLowerCase().includes(q.toLowerCase()));

  const download = () => {
    const a = document.createElement('a');
    a.href = document.getElementById('qr').toDataURL('image/png');
    a.download = `${cafe.slug}-qr.png`;
    a.click();
  };

  return (
    <main className="wide">
      <header>
        <h1>{cafe.name}</h1>
        <button className="ghost" onClick={() => supabase.auth.signOut()}>Log out</button>
      </header>
      {error && <p className="error">{error}</p>}

      <section className="card center">
        <QRCodeCanvas id="qr" value={url} size={220} marginSize={2} />
        <p>{url}</p>
        <button onClick={download}>Download QR</button>
      </section>

      <section className="card">
        <h2>Birthdays today ({birthdays.length})</h2>
        {birthdays.map((c) => (
          <div className="row" key={c.id}>
            <span>{c.name}</span>
            <a className="btn" target="_blank" rel="noreferrer" href={wa(c, `Happy birthday ${c.name}! Enjoy a free coffee at ${cafe.name} this week.`)}>WhatsApp wish</a>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Customers ({list.length})</h2>
        <label>Offer message<input value={offer} maxLength={300} onChange={(e) => setOffer(e.target.value)} /></label>
        <button disabled={sending} onClick={sendAll}>Send offer to all on WhatsApp</button>
        <p aria-live="polite">{status}</p>
        <input placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        {shown.map((c) => (
          <div className="row" key={c.id}>
            <span>
              <b>{c.name}</b><br />
              {c.phone} · {c.stamps}/{cafe.stamps_needed} stamps · {c.free_coffees} free
            </span>
            <span className="actions">
              <button onClick={() => act('add_stamp', c.id)}>+1 stamp</button>
              {c.free_coffees > 0 && <button onClick={() => act('redeem_coffee', c.id)}>Redeem</button>}
              {c.consent && <a className="btn ghost" target="_blank" rel="noreferrer" href={wa(c, `Hi ${c.name}, ${offer} - ${cafe.name}. Reply STOP to opt out.`)}>Send offer</a>}
            </span>
          </div>
        ))}
      </section>
    </main>
  );
}