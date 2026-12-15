import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { toast } from '../lib/toast.jsx';
import Logo from '../components/Logo.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Turnstile from '../components/Turnstile.jsx';
import './Login.css';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

export default function Forgot() {
  const [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const [captcha, setCaptcha] = useState('');
  const cap = useRef(null);
  async function submit(e) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter the email you signed up with.', 'error');
    if (SITE_KEY && !captcha) return toast('Please wait for the security check to finish.', 'info');
    setBusy(true);
    try { await api('auth', { action: 'reset.request', email, captcha }); setSent(true); toast('If that email is registered, a reset link is on its way.'); } catch (err) { toast(err.message, 'error'); }
    cap.current?.reset();
    setBusy(false);
  }
  return (
    <div className="login"><main className="login__main">
      <div className="logo-wrap"><Logo /></div>
      <form className="login__form" onSubmit={submit} noValidate>
        <h1>Reset password</h1>
        {sent ? (
          <div className="state-box"><span className="state-icon tone--ok"><MailCheck size={28} aria-hidden="true" /></span><p className="muted">Check your inbox. The link works for 15 minutes.</p></div>
        ) : (
          <>
            <p className="muted" style={{ textAlign: 'center' }}>Enter your registered email and we'll send a reset link.</p>
            <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {SITE_KEY && <Turnstile ref={cap} siteKey={SITE_KEY} onToken={setCaptcha} />}
            <Button type="submit" block loading={busy}>Send reset link</Button>
          </>
        )}
        <div className="login__links"><Link to="/login">Back to sign in</Link></div>
      </form>
    </main></div>
  );
}