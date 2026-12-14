import { useEffect, useRef, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { Eye, EyeOff, LogIn, UserPlus, Fingerprint, Gift } from 'lucide-react';
import { biometricSupported, savedLogin, saveLogin, clearLogin, unlockLogin } from '../lib/biometric.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { toast } from '../lib/toast.jsx';
import Logo from '../components/Logo.jsx';
import InfoLinks from './Info.jsx';
import PaidNotice from '../components/PaidNotice.jsx';
import './Login.css';

const DEMO_URL = import.meta.env.VITE_DEMO_URL || '';          // address of the demo app (added in Part 2)

export default function Login() {
  const { user, adopt, notice } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState(false);
  const [pre, setPre] = useState(false);
  const panel = useRef(null);
  const staff = new URLSearchParams(window.location.search).get('staff') === '1';
  const locked = pre && !staff;
  useEffect(() => { (async () => { if (await biometricSupported() && await savedLogin()) setBio(true); })(); }, []);
  useEffect(() => { if (!staff) api('auth', { action: 'prereg.status' }).then((r) => setPre(!!r.enabled)).catch(() => {}); }, [staff]);

  // e.g. "You were signed out because this account was opened on another device."
  useEffect(() => { if (notice) toast(notice, 'error'); }, [notice]);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;

  function viewDemo() {
    if (DEMO_URL) window.location.href = DEMO_URL;
    else toast('The demo is coming soon.', 'info');
  }

  // plays the black-hole animation, then lets the app open (admins skip it)
  async function enter(d) {
    const el = panel.current;
    if (el && d.user.role !== 'admin' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const r = el.getBoundingClientRect();
      window.dispatchEvent(new CustomEvent('fixia:enter', { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2 } }));
      el.classList.add('is-sucked');
      await new Promise((res) => setTimeout(res, 1000));
    }
    adopt(d.token, d.user);
  }

  async function offer(id, pw) {
    try {
      if (!(await biometricSupported())) return;
      const saved = await savedLogin();
      if (saved && saved.username === id) { await saveLogin(id, pw); return; }
      if (window.confirm('Use fingerprint or face unlock to sign in next time?')) await saveLogin(id, pw);
    } catch { /* skip */ }
  }
  async function bioLogin() {
    setBusy(true);
    try { const c = await unlockLogin(); await enter(await api('auth', { action: 'login', identifier: c.username, password: c.password })); }
    catch (err) {
      if (err.status === 401) { await clearLogin(); setBio(false); toast('Your saved details are out of date. Sign in with your password.', 'error'); }
      else if (err.status) toast(err.message, 'error');
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (locked) return viewDemo();
    if (!identifier.trim() || !password) return toast('Enter your email or username and your password.', 'error');
    setBusy(true);
    try { await enter(await api('auth', { action: 'login', identifier, password })); offer(identifier.trim().toLowerCase(), password); }
    catch (err) { toast(err.message, 'error'); setBusy(false); }
  }

  return (
    <div className="login login--classic">
      <div className="bg-shapes" aria-hidden="true"><span /><span /><span /><span /></div>
      <main className="login__main" ref={panel}>
        <div className="lc-logo">
          <Logo width={140} />
          <p className="lc-sub">Find any service near you</p>
        </div>

        {locked && (
          <div className="lc-promo" role="note">
            <span className="lc-promo__icon"><Gift size={26} aria-hidden="true" /></span>
            <span className="lc-promo__text">
              <b>Pre-register now and get a 3-months FREE VIP!</b>
              <small>Reserve your spot before launch. Tap “View Demo” to try the app first.</small>
            </span>
          </div>
        )}

        <form className="lc-form" onSubmit={submit} noValidate>
          {!locked && (
            <>
              <div className="lc-group">
                <label className="lc-label" htmlFor="lc-id">Email or username</label>
                <input id="lc-id" className="lc-input" placeholder="Enter email or username" autoComplete="username" autoCapitalize="none" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
              </div>

              <div className="lc-group">
                <label className="lc-label" htmlFor="lc-pw">Password</label>
                <div className="lc-pw">
                  <input id="lc-pw" className="lc-input" type={show ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" className="lc-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
                    {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div className="lc-forgot"><Link to="/forgot">Forgot password?</Link></div>
            </>
          )}

          <div className="lc-row">
            <button type="submit" className="lc-btn lc-btn--brand" disabled={busy} aria-busy={busy || undefined}>
              {busy ? <span className="spinner" aria-hidden="true" /> : locked ? <><Eye size={18} aria-hidden="true" /> View Demo</> : <><LogIn size={18} aria-hidden="true" /> Sign In</>}
            </button>
            {bio && !locked && <button type="button" className="lc-bio" onClick={bioLogin} disabled={busy} aria-label="Sign in with fingerprint or face" title="Fingerprint / face"><Fingerprint size={24} aria-hidden="true" /></button>}
          </div>

          <div className="lc-divider"><span>{locked ? 'Be one of the first' : 'New to Fixia?'}</span></div>

          <Link to="/signup" className="lc-btn lc-btn--outline">{locked ? <><Gift size={18} aria-hidden="true" /> Pre-register</> : <><UserPlus size={18} aria-hidden="true" /> Create an Account</>}</Link>
        </form>

        <InfoLinks className="lc-footer" />
        <PaidNotice />
      </main>
    </div>
  );
}