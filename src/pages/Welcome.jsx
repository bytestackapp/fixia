import { useRef, useState } from 'react';
import { LogIn, LogOut, Gift, LayoutGrid } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import Logo from '../components/Logo.jsx';
import Avatar from '../components/Avatar.jsx';
import InfoLinks from './Info.jsx';
import './Login.css';

/* Shown once each time the app is opened by someone who is already signed in.
   Enter plays the same forge + bounce animation as the sign-in (EnterFx), while the home page loads behind it. */
export default function Welcome({ onEnter }) {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);

  async function enter(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const el = panel.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onEnter(); return; }

    window.scrollTo(0, 0);
    const r = el.getBoundingClientRect();
    let finish, landedNow;
    const outcome = new Promise((res) => { finish = res; });
    const landed = new Promise((res) => { landedNow = res; });
    window.dispatchEvent(new CustomEvent('fixia:enter', { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2, outcome, landed, onShattered: () => {}, measure: () => null } }));

    const glow = '0 6px 16px rgba(242, 98, 43, .35), 0 0 40px rgba(242, 98, 43, .6)';
    el.style.zIndex = '10002';
    el.style.overflow = 'hidden';
    [...el.children].forEach((c) => {
      if (!c.classList.contains('lc-forge-icon')) c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
    });
    const start = { width: `${r.width}px`, height: `${r.height}px`, borderRadius: '20px', backgroundColor: '#ffffff', padding: '36px 28px', boxShadow: '0 20px 40px rgba(0, 0, 0, .15), 0 0 0 rgba(242, 98, 43, 0)', transform: 'translateY(0px)' };
    const shrunk = { width: '56px', height: '56px', borderRadius: '18px', backgroundColor: '#F2622B', padding: '0px', boxShadow: glow };
    const forge = el.animate([
      { ...start, offset: 0 },
      { ...start, offset: 0.25, easing: 'cubic-bezier(.45, 0, .2, 1)' },
      { transform: 'translateY(-56px)', offset: 0.55, easing: 'cubic-bezier(.6, 0, .8, .4)' },
      { ...shrunk, offset: 0.8 },
      { ...shrunk, transform: 'translateY(0px)', offset: 1 },
    ], { duration: 1300, fill: 'forwards' });
    el.querySelector('.lc-forge-icon')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 800, fill: 'both' });
    await forge.finished;

    const lb = el.getBoundingClientRect();
    el.style.visibility = 'hidden';
    landedNow({ x: lb.left + lb.width / 2, y: lb.top + lb.height / 2 });
    finish('ok');
    onEnter();          // the app mounts behind the animation and starts loading the home page
  }

  async function switchAccount() {
    if (busy) return;
    setBusy(true);
    await logout();     // signs out, then the app sends the person to the login page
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', marginBottom: '2rem', textAlign: 'left' }}>
          <Avatar name={user.firstName} url={user.avatarUrl} size={80} />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ textAlign: 'left', lineHeight: 1.2 }}><span style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600 }}>Welcome back!</span>{user.firstName}</h1>
            <p className="lc-sub" style={{ marginTop: 4, fontSize: '0.9rem', color: 'var(--brand)', fontWeight: 600 }}>@{user.username}</p>
          </div>
        </div>

        <form className="lc-form" onSubmit={enter} noValidate>
          <div className="lc-row">
            <button type="submit" className="lc-btn lc-btn--brand" disabled={busy}><LogIn size={18} aria-hidden="true" /> Enter</button>
          </div>

          <div className="lc-divider"><span>Want to switch account?</span></div>

          <button type="button" className="lc-btn lc-btn--outline" onClick={switchAccount} disabled={busy}><LogOut size={18} aria-hidden="true" /> Go to login page</button>
        </form>

        <InfoLinks className="lc-footer" />
      </main>
    </div>
  );
}