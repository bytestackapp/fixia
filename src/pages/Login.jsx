import { useEffect, useRef, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { Eye, EyeOff, LogIn, UserPlus, Fingerprint, Gift, LayoutGrid } from 'lucide-react';
import { biometricSupported, savedLogin, saveLogin, clearLogin, unlockLogin } from '../lib/biometric.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { toast } from '../lib/toast.jsx';
import Logo from '../components/Logo.jsx';
import InfoLinks from './Info.jsx';
import PaidNotice from '../components/PaidNotice.jsx';
import Turnstile from '../components/Turnstile.jsx';
import './Login.css';

const DEMO_URL = import.meta.env.VITE_DEMO_URL || '';          // address of the demo app (added in Part 2)
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

export default function Login() {
  const { user, adopt, notice } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState(false);
  const [pre, setPre] = useState(false);
  const panel = useRef(null);
  const [captcha, setCaptcha] = useState('');
  const cap = useRef(null);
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

  // puts the sign-in panel back after a failed sign-in
  function restore(el) {
    el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    el.removeAttribute('style');
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
  }

  // lays the panel out again (still invisible) and tells the animation where the Sign In button is
  function measureButton(el) {
    el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    el.removeAttribute('style');
    el.style.visibility = 'hidden';
    const b = el.querySelector('.lc-btn--brand')?.getBoundingClientRect();
    return b ? { x: b.left, y: b.top, w: b.width, h: b.height } : null;
  }

  // Forges the panel into the Browse icon while the sign-in request runs.
  // Success: the icon keeps bouncing, then drops onto the Browse button. Wrong details: the icon falls, shatters, the form returns and an error is thrown.
  async function enter(getLogin) {
    const el = panel.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const d = await getLogin();
      adopt(d.token, d.user);
      return;
    }
    // close the phone keyboard first, so the panel is measured in its real position
    const active = document.activeElement;
    if (active && active !== document.body && active.blur) {
      active.blur();
      await new Promise((res) => setTimeout(res, 400));
    }
    window.scrollTo(0, 0);
    const r = el.getBoundingClientRect();
    let finish, shattered, landedNow;
    const outcome = new Promise((res) => { finish = res; });
    const gone = new Promise((res) => { shattered = res; });
    const landed = new Promise((res) => { landedNow = res; });
    window.dispatchEvent(new CustomEvent('fixia:enter', { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2, outcome, landed, onShattered: shattered, measure: () => measureButton(el) } }));

    // the sign-in request starts right away, in parallel with the animation
    const login = getLogin().then((d) => ({ d }), (e) => ({ e }));

    const glow = '0 6px 16px rgba(242, 98, 43, .35), 0 0 40px rgba(242, 98, 43, .6)';
    el.style.zIndex = '10002';
    el.style.overflow = 'hidden';
    [...el.children].forEach((c) => {
      if (!c.classList.contains('lc-forge-icon')) c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
    });
    const start = { width: `${r.width}px`, height: `${r.height}px`, borderRadius: '20px', backgroundColor: '#ffffff', padding: '36px 28px', boxShadow: '0 20px 40px rgba(0, 0, 0, .15), 0 0 0 rgba(242, 98, 43, 0)', transform: 'translateY(0px)' };
    const shrunk = { width: '56px', height: '56px', borderRadius: '18px', backgroundColor: '#F2622B', padding: '0px', boxShadow: glow };
    // the shrink runs from 25% to 80% of the time. The lift peaks at 55% and the fall runs from 55% to 100%,
    // so the fall starts while the panel is still shrinking and the panel lands as the finished icon.
    const forge = el.animate([
      { ...start, offset: 0 },
      { ...start, offset: 0.25, easing: 'cubic-bezier(.45, 0, .2, 1)' },
      { transform: 'translateY(-56px)', offset: 0.55, easing: 'cubic-bezier(.6, 0, .8, .4)' },
      { ...shrunk, offset: 0.8 },
      { ...shrunk, transform: 'translateY(0px)', offset: 1 },
    ], { duration: 1300, fill: 'forwards' });
    el.querySelector('.lc-forge-icon')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 800, fill: 'both' });
    await forge.finished;

    // from here the flying icon (EnterFx) takes over, so the panel hides
    const lb = el.getBoundingClientRect();
    el.style.visibility = 'hidden';
    landedNow({ x: lb.left + lb.width / 2, y: lb.top + lb.height / 2 });
    const res = await login;

    if (res.e) {                       // wrong details: icon falls and shatters, then the form comes back
      finish('fail');
      await gone;
      restore(el);
      throw res.e;
    }
    finish(res.d.user.role === 'admin' ? 'admin' : 'ok');
    adopt(res.d.token, res.d.user);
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
    if (SITE_KEY && !captcha) return toast('Please wait for the security check to finish.', 'info');
    setBusy(true);
    try {
      const c = await unlockLogin();
      await enter(() => api('auth', { action: 'login', identifier: c.username, password: c.password, captcha }));
    } catch (err) {
      if (err.status === 401) { await clearLogin(); setBio(false); toast('Your saved details are out of date. Sign in with your password.', 'error'); }
      else if (err.status !== undefined) toast(err.message, 'error');
      cap.current?.reset();
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (locked) return viewDemo();
    if (!identifier.trim() || !password) return toast('Enter your email or username and your password.', 'error');
    if (SITE_KEY && !captcha) return toast('Please wait for the security check to finish.', 'info');
    setBusy(true);
    try {
      await enter(() => api('auth', { action: 'login', identifier, password, captcha }));
      offer(identifier.trim().toLowerCase(), password);
    } catch (err) { toast(err.message, 'error'); cap.current?.reset(); setBusy(false); }
  }

  return (
    <div className="login login--classic">
      <div className="bg-shapes" aria-hidden="true"><span /><span /><span /><span /></div>
      <main className="login__main" ref={panel}>
        <span className="lc-forge-icon" aria-hidden="true"><LayoutGrid size={28} strokeWidth={1.75} /></span>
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
			  {SITE_KEY && <Turnstile ref={cap} siteKey={SITE_KEY} onToken={setCaptcha} />}
            </>
          )}

          <div className="lc-row">
            <button type="submit" className="lc-btn lc-btn--brand" disabled={busy}>
              {locked ? <><Eye size={18} aria-hidden="true" /> View Demo</> : <><LogIn size={18} aria-hidden="true" /> Sign In</>}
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