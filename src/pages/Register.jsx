import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../supabase';

export default function Register() {
  const { slug } = useParams();
  const [cafe, setCafe] = useState(undefined);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.rpc('cafe_info', { p_slug: slug }).then(({ data }) => setCafe(data?.[0] || null));
  }, [slug]);

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true);
    setError('');
    const { data, error } = await supabase.rpc('register_customer', {
      p_slug: slug,
      p_name: f.get('name'),
      p_phone: f.get('phone'),
      p_email: f.get('email'),
      p_birthday: f.get('birthday') || null,
      p_consent: f.get('consent') === 'on',
    });
    setBusy(false);
    if (error) return setError('Could not register. Please check your details.');
    if (data === 'new' && f.get('consent') === 'on') {
      fetch('/api/welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, phone: f.get('phone') }),
      }).catch(() => {});
    }
    setDone(data);
  }

  if (cafe === undefined) return <main className="box">Loading...</main>;
  if (!cafe) return <main className="box">Cafe not found.</main>;
  if (done)
    return (
      <main className="box center">
        <h1>{done === 'new' ? 'You are in!' : 'Welcome back!'}</h1>
        <p>Show your mobile number at the counter on every visit.</p>
        <p>Every {cafe.stamps_needed} visits = 1 free coffee ☕</p>
      </main>
    );

  return (
    <main className="box">
      <h1>{cafe.name}</h1>
      <p>Join our rewards: {cafe.stamps_needed} visits = 1 free coffee.</p>
      <form onSubmit={submit}>
        <input name="name" placeholder="Your name" required maxLength={60} />
        <input name="phone" placeholder="Mobile number (10 digits)" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} />
        <input name="email" type="email" placeholder="Email (optional)" maxLength={120} />
        <label>Birthday (optional)<input name="birthday" type="date" /></label>
        <label className="check"><input name="consent" type="checkbox" /> Send me offers and birthday wishes on WhatsApp (reply STOP to stop)</label>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait...' : 'Join'}</button>
      </form>
    </main>
  );
}
