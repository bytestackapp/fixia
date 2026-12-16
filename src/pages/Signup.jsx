import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Wrench, Check, ChevronRight, Copy } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { shrink } from '../lib/image.js';
import { toast } from '../lib/toast.jsx';
import Logo from '../components/Logo.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import { Stepper } from '../components/ui/Kit.jsx';
import PlanPicker from '../components/PlanPicker.jsx';
import PlaceFields from '../components/PlaceFields.jsx';
import OtpInput from '../components/ui/OtpInput.jsx';
import Turnstile from '../components/Turnstile.jsx';
import PayPicker, { PayNote } from '../components/PayPicker.jsx';
import { useFees, calcFee, money, MANUAL } from '../lib/fees.js';
import { DocDialog } from './Info.jsx';
import Dialog from '../components/ui/Dialog.jsx';
import { peso, PERIOD } from '../lib/format.js';
import './Login.css';

const refCode = () => localStorage.getItem('fixia.ref') || null;
const NATIVE = !!import.meta.env.VITE_NATIVE;
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
const paidKey = (r) => ({ provider: 'okpro', support: 'support', fail: 'fail' }[r] || 'ok');

/* Keeps sign-up progress in this tab, so a reload or a discarded tab does not lose it. */
const SAVE = 'fixia.signup.';
function usePersist(key, initial) {
  const [v, setV] = useState(() => { try { const x = JSON.parse(sessionStorage.getItem(SAVE + key)); return x ?? initial; } catch { return initial; } });
  useEffect(() => { try { sessionStorage.setItem(SAVE + key, JSON.stringify(v)); } catch { /* storage full: skip */ } }, [key, v]);
  return [v, setV];
}
const forget = () => { try { Object.keys(sessionStorage).filter((k) => k.startsWith(SAVE)).forEach((k) => sessionStorage.removeItem(k)); } catch { /* ignore */ } };
const ID_TYPES = ['PhilSys / National ID', "Driver's License", 'Passport', 'SSS / GSIS ID', 'Postal ID', "Voter's ID", 'PRC ID', 'TIN ID', 'Other Government ID'];
const Page = ({ children, wide }) => <div className="login"><main className="login__main" style={{ alignContent: 'start', maxWidth: wide ? 560 : 460 }}><div className="stack stack--lg" style={{ width: '100%' }}>{children}</div></main></div>;
const Perk = ({ children }) => <div className="perk"><Check size={12} aria-hidden="true" />{children}</div>;

/* true while the admin has pre-registration switched on (null = still checking) */
function usePrereg() {
  const [on, setOn] = useState(null);
  useEffect(() => { api('auth', { action: 'prereg.status' }).then((r) => setOn(!!r.enabled)).catch(() => setOn(false)); }, []);
  return on;
}

/* Shown after a successful pre-registration. The invite link is shown only here. */
function PreregDone({ code }) {
  const link = `${window.location.origin}/signup?ref=${code}`;
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); toast('Link copied.'); }
    catch { toast('Could not copy. Press and hold the link to copy it.', 'error'); }
  }
  return (
    <>
      <div className="logo-wrap"><Logo /></div>
      <div className="state-box">
        <span className="state-icon tone--ok"><Check size={28} aria-hidden="true" /></span>
        <h1>Your VIP spot is reserved</h1>
        <p className="muted">We will email you when Fixia launches and your VIP account is ready.</p>
      </div>
      <div className="banner banner--warn">
        <h3>Save your invite link now</h3>
        <p className="small">Share your invite link with friends. <b>Earn 3 referral points for every provider you invite</b> once their application is approved.</p>
        <p className="small">After launch, you can redeem your referral points for a plan upgrade.</p>
        <p className="small">Your invite link will only be available again on launch day. Copy and save it now. We've also sent a copy to your email.</p>
        <div className="linkbox">
          <code title={link}>{link}</code>
          <button type="button" className="iconbtn iconbtn--sm" aria-label="Copy link" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}</button>
        </div>
      </div>
      <Link className="btn btn--secondary btn--block" to="/login">Back to sign in</Link>
    </>
  );
}

export function SignupChoice() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const prereg = usePrereg();
  const [pick, setPick] = useState(null);          // 'customer' | 'provider' | null
  const [code, setCode] = useState('');
  useEffect(() => { const r = sp.get('ref'); if (r) localStorage.setItem('fixia.ref', r); }, [sp]);

  function choose(kind) {
    setCode(localStorage.getItem('fixia.ref') || sp.get('ref') || '');   // pre-filled when opened from an invite link
    setPick(kind);
  }
  function next() {
    const c = code.trim().toUpperCase();
    if (c) localStorage.setItem('fixia.ref', c); else localStorage.removeItem('fixia.ref');
    const to = pick; setPick(null); nav(`/signup/${to}`);
  }
  function skip() {
    localStorage.removeItem('fixia.ref');
    const to = pick; setPick(null); nav(`/signup/${to}`);
  }
  const card = { width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer' };

  return (
    <Page>
      <div className="logo-wrap"><Logo /><p className="logo-sub">Choose the account type that fits you</p></div>
      <button type="button" className="type-card" style={card} onClick={() => choose('customer')}>
        <span className="type-card__icon type-card__icon--a"><Search size={24} aria-hidden="true" /></span>
        <span className="type-card__body">
          <span className="type-card__title">Find Services</span>
          <span className="type-card__desc">Discover trusted professionals and service providers near you.</span>
          <span className="perks"><Perk>Free and easy sign-up</Perk><Perk>Browse verified providers near you</Perk><Perk>Read ratings and real customer reviews</Perk></span>
        </span>
        <ChevronRight size={18} className="type-card__arrow" aria-hidden="true" />
      </button>
      <button type="button" className="type-card" style={card} onClick={() => choose('provider')}>
        <span className="type-card__icon type-card__icon--b"><Wrench size={24} aria-hidden="true" /></span>
        <span className="type-card__body">
          <span className="type-card__title">Offer Services</span>
          <span className="type-card__desc">Promote your skills or business and connect with customers in your area.</span>
          <span className="perks"><Perk>Create your service listing in minutes</Perk><Perk>Get discovered by nearby clients</Perk><Perk>Build trust through ratings and reviews</Perk></span>
        </span>
        <ChevronRight size={18} className="type-card__arrow" aria-hidden="true" />
      </button>
      <p className="small muted" style={{ textAlign: 'center' }}>Already have an account? <Link to="/login">Sign in</Link></p>

      <Dialog open={!!pick} onClose={() => setPick(null)} title="Have an invite code?">
        <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); next(); }}>
          <p className="muted small">If a friend invited you, enter their invite code. Otherwise, you can skip this step.</p>
          <Field label="Invite code" placeholder="Enter invite code" autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
          <div className="vf-actions">
            <Button type="submit">Next</Button>
            <Button type="button" variant="secondary" onClick={skip}>Skip</Button>
          </div>
          <p className="small muted" style={{ textAlign: 'center' }}>Already have an account? <Link to="/login">Sign in</Link></p>
        </form>
      </Dialog>
    </Page>
  );
}

/* shared first steps: details → email code */
function useAccountSteps(role) {
  const [d, setD] = usePersist(`${role}.d`, { firstName: '', lastName: '', email: '', phone: '', username: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({}), [busy, setBusy] = useState(false);
  const [code, setCode] = usePersist(`${role}.code`, ''), [proof, setProof] = usePersist(`${role}.proof`, '');
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  function validate() {
    const e = {};
    if (!d.firstName.trim()) e.firstName = 'Enter your first name.';
    if (!d.lastName.trim()) e.lastName = 'Enter your last name.';
    if (!/^\S+@\S+\.\S+$/.test(d.email)) e.email = 'Enter a valid email address.';
    if (!/^(09\d{9}|\+639\d{9})$/.test(d.phone)) e.phone = 'Enter your mobile number like 09XXXXXXXXX.';
    if (!/^[a-zA-Z0-9._]{3,30}$/.test(d.username)) e.username = 'Username: 3–30 letters, numbers, dot or underscore.';
    if (d.password.length < 8) e.password = 'Password needs at least 8 characters.';
    if (d.confirm !== d.password) e.confirm = 'The two passwords do not match.';
    setErrors(e);
    const first = Object.values(e)[0];
    if (first) toast(first, 'error');
    return !first;
  }
  const [captcha, setCaptcha] = useState('');
  const cap = useRef(null);
  async function checkDetails() {
    if (SITE_KEY && !captcha) throw new Error('Please wait for the security check to finish.');
    try {
      const r = await api('auth', { action: 'signup.check', ...d, captcha });
      setD((x) => ({ ...x, pass: r.pass }));
      return r.pass;
    } finally { cap.current?.reset(); }
  }
  async function sendCode(pass = d.pass) { return (await api('auth', { action: 'otp.send', email: d.email, pass })).required; }
  async function verify() { setProof((await api('auth', { action: 'otp.verify', email: d.email, code })).proof); }
  return { d, set, errors, busy, setBusy, code, setCode, proof, validate, checkDetails, sendCode, verify, role, cap, setCaptcha };
}

function DetailsForm({ s, onNext }) {
  const { d, set, errors } = s;
  return (
    <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); onNext(); }}>
      <div className="two"><Field label="First name" autoComplete="given-name" value={d.firstName} onChange={set('firstName')} error={errors.firstName} /><Field label="Last name" autoComplete="family-name" value={d.lastName} onChange={set('lastName')} error={errors.lastName} /></div>
      <Field label="Email" type="email" autoComplete="email" value={d.email} onChange={set('email')} error={errors.email} />
      <Field label="Mobile number" type="tel" autoComplete="tel" placeholder="09XXXXXXXXX" value={d.phone} onChange={set('phone')} error={errors.phone} />
      <Field label="Username" autoComplete="username" autoCapitalize="none" value={d.username} onChange={set('username')} error={errors.username} />
      <Field label="Password" type="password" autoComplete="new-password" value={d.password} onChange={set('password')} error={errors.password} />
      <Field label="Repeat password" type="password" autoComplete="new-password" value={d.confirm} onChange={set('confirm')} error={errors.confirm} />
      {SITE_KEY && <Turnstile ref={s.cap} siteKey={SITE_KEY} onToken={s.setCaptcha} />}
      <Button type="submit" block loading={s.busy}>Continue</Button>
    </form>
  );
}
function VerifyForm({ s, onBack, onNext }) {
  const [wait, setWait] = useState(60);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  async function submit(e) { e.preventDefault(); if (s.code.length !== 6) return toast('Enter the 6-digit code.', 'error'); s.setBusy(true); try { await s.verify(); onNext(); } catch (err) { toast(err.message, 'error'); } s.setBusy(false); }
  async function resend() {
    if (wait > 0) return;
    try { await s.sendCode(); s.setCode(''); setWait(60); toast('Code resent. Check your email.'); }
    catch (err) { toast(err.message, 'error'); }
  }
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <p className="muted">We sent a 6-digit code to <b>{s.d.email}</b>.</p>
      <div className="field"><span className="field__label">Verification code</span><OtpInput value={s.code} onChange={s.setCode} /></div>
      <div className="vf-resend"><button type="button" onClick={resend} disabled={wait > 0}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button></div>
      <div className="vf-actions"><Button type="submit" loading={s.busy}>Verify</Button><Button type="button" variant="secondary" onClick={onBack}>Back</Button></div>
    </form>
  );
}
function usePlans(type) {
  const [plans, setPlans] = useState(null);
  useEffect(() => { api('auth', { action: 'packages.public', type }).then((r) => setPlans(r.items)).catch((e) => toast(e.message, 'error')); }, [type]);
  return { plans };
}

/* ── payment choices ── */
const isManual = (k) => MANUAL.some((m) => m[0] === k);

/* The Payment step (a page, not a pop-up). onBack goes back to the Plan step. */
function PayStep({ plan, busy, actionLabel, onBack, onPay }) {
  const { data } = useFees(); const fees = data?.items;
  const [method, setMethod] = useState(''), [step, setStep] = useState(0), [ref, setRef] = useState(''), [amt, setAmt] = useState('');
  const price = plan?.price || 0;
  const manual = MANUAL.find((m) => m[0] === method);
  const row = fees?.find((f) => f.key === method);
  const { fee, vat, total } = calcFee(price, manual ? null : row);
  const vatPct = row ? row.vat : 12;
  function pick(k) { setMethod(k); if (isManual(k) && !amt) setAmt(String(price)); }
  function next() {
    if (!method) return toast('Choose how you want to pay.', 'error');
    if (manual) return setStep(1);
    onPay({ method });
  }
  function submit() {
    if (!ref.trim()) return toast('Enter your reference number.', 'error');
    if (!(Number(amt) > 0)) return toast('Enter the amount you sent.', 'error');
    onPay({ method, reference: ref.trim(), amount: amt });
  }
  return (
    <div className="stack">
      {plan && (
        <div className="paycard" style={{ position: 'static' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><span className="paycard__label">Plan:</span><b className="paycard__name">{plan.name}</b></div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><span className="paycard__label">Price:</span><span className="paycard__price num">{peso(plan.price)}<small> / {PERIOD[plan.period] || plan.period}</small></span></div>
          <dl className="paycard__rows">
            <div><dt>Processing fee</dt><dd className="num">{money(fee)}</dd></div>
            <div><dt>VAT on fee ({vatPct}%)</dt><dd className="num">{money(vat)}</dd></div>
            <div className="total"><dt>Total to pay</dt><dd className="num">{money(total)}</dd></div>
          </dl>
        </div>
      )}
      {step === 0 && (
        <>
          {fees ? <PayPicker fees={fees} method={method} onPick={pick} /> : <div className="skeleton" style={{ height: 120 }} />}
          <PayNote>
            {manual
              ? <>Manual payments have no processing fee.<br />Your account will be created. Your plan will activate once our team approves your payment.</>
              : <>Online payments are subject to processing fees and VAT charged by the payment provider. These charges are not collected by Fixia.<br />Your account is created after your payment is confirmed.</>}
          </PayNote>
          <div className="vf-actions"><Button onClick={next} loading={busy} disabled={!method}>Pay now</Button><Button variant="secondary" disabled={busy} onClick={onBack}>Back</Button></div>
        </>
      )}
      {step === 1 && manual && (
        <>
          <p className="muted small">Scan the code and send exactly <b>{peso(price)}</b> using {manual[1]}. Then enter the reference number from your receipt.</p>
          <img src={`/images/${method}-qr.png`} alt={`${manual[1]} QR code`} width="180" height="180" style={{ objectFit: 'contain', border: '1px solid var(--line)', borderRadius: 10, justifySelf: 'center' }} onError={(e) => (e.currentTarget.style.display = 'none')} />
          <Field label="Reference number" value={ref} onChange={(e) => setRef(e.target.value)} />
          <Field label="Amount sent (₱)" type="number" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} />
          <div className="vf-actions"><Button onClick={submit} loading={busy}>{actionLabel}</Button><Button variant="secondary" disabled={busy} onClick={() => setStep(0)}>Back</Button></div>
        </>
      )}
    </div>
  );
}

/* Android app only: the payment page opens in the phone's browser, so the app waits here
   and keeps asking the server until the payment is confirmed. */
function PayWait({ pid, url, onDone, onCancel }) {
  const [busy, setBusy] = useState(false);
  const live = useRef(true), inflight = useRef(false), done = useRef(onDone);
  done.current = onDone;

  async function check(manual) {
    if (!live.current || inflight.current) return;
    inflight.current = true; setBusy(true);
    try {
      const r = await api('auth', { action: 'signup.finish', pid });
      live.current = false; done.current(r.role); return;
    } catch (e) {
      if (e.status === 409) { live.current = false; done.current('support'); return; }
      if (e.status === 404) { live.current = false; done.current('fail'); return; }
      if (manual) toast('Payment not confirmed yet. If you already paid, wait a few seconds and try again.', 'info');
    }
    inflight.current = false; setBusy(false);
  }

  useEffect(() => {
    live.current = true;
    const t = setInterval(() => check(false), 4000);
    const vis = () => { if (document.visibilityState === 'visible') check(false); };
    document.addEventListener('visibilitychange', vis);
    return () => { live.current = false; clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [pid]);   // eslint-disable-line

  return (
    <>
      <div className="logo-wrap"><Logo /></div>
      <div className="state-box">
        <div className="ring" aria-hidden="true" />
        <h1>Waiting for your payment</h1>
        <p className="muted">Finish paying in your browser, then come back to this app. We will continue automatically.</p>
      </div>
      <Button block loading={busy} onClick={() => check(true)}>I have paid, check now</Button>
      <Button block variant="secondary" onClick={() => { window.location.href = url; }}>Open payment page again</Button>
      <Button block variant="quiet" onClick={onCancel}>Cancel</Button>
    </>
  );
}

function ReviewNotice({ open, text, onDone }) {
  return (
    <Dialog open={open} onClose={onDone} title="Payment under review">
      <p>{text}</p>
      <div className="dlg__actions"><Button onClick={onDone}>Continue</Button></div>
    </Dialog>
  );
}

function AgreeNote({ checked, onChange }) {
  const [doc, setDoc] = useState(null);
  const [seen, setSeen] = usePersist('agreeSeen', { terms: false, privacy: false });
  const ready = seen.terms && seen.privacy;
  const open = (k) => { setSeen((s) => ({ ...s, [k]: true })); setDoc(k); };
  const link = (k, t) => <button type="button" className="linkbtn" onClick={() => open(k)}>{t}</button>;
  return (
    <>
      <label className="check check--top" style={{ gap: 5 }}>
        <input
          type="checkbox"
          checked={checked}
          aria-disabled={!ready && !checked ? 'true' : undefined}
          style={!ready && !checked ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
          onChange={(e) => {
            if (!ready && e.target.checked) {
              toast('Please read the Terms of service and Privacy policy first.', 'error');
              return;
            }
            onChange(e.target.checked);
          }}
        />
        <span className="small">I confirm that I have read and agree to the {link('terms', 'Terms of service')} and {link('privacy', 'Privacy policy')}.</span>
      </label>
      <DocDialog doc={doc} onClose={() => setDoc(null)} />
    </>
  );
}

export function SignupCustomer() {
  const { user, adopt } = useAuth(); const nav = useNavigate();
  const s = useAccountSteps('regular'); const [step, setStep] = usePersist('regular.step', 0); const [needsCode, setNeedsCode] = usePersist('regular.needsCode', true);
  const { plans } = usePlans('regular'); const [plan, setPlan] = usePersist('regular.plan', ''); const [agree, setAgree] = usePersist('regular.agree', false);
  const [done, setDone] = useState(null), [waiting, setWaiting] = useState(null);
  const prereg = usePrereg(), [pre, setPre] = useState(null);
  useEffect(() => { if (plans && (!plan || !plans.some((p) => p.id === plan))) setPlan(plans.find((p) => p.price === 0)?.id || plans[0]?.id); }, [plans, plan]);
  if (user) return <Navigate to="/" replace />;
  if (pre) return <Page><PreregDone code={pre.code} /></Page>;
  if (waiting) return <Page><PayWait pid={waiting.pid} url={waiting.url} onDone={(r) => { forget(); nav(`/login?paid=${paidKey(r)}`, { replace: true }); }} onCancel={() => setWaiting(null)} /></Page>;
  const picked = plans?.find((p) => p.id === plan);
  const paid = !prereg && !!picked && picked.price > 0;
  const base = needsCode ? ['Details', 'Verify email', 'Plan'] : ['Details', 'Plan'];
  const steps = prereg ? base : [...base, 'Payment'];
  const muted = paid ? [] : ['Payment'];
  const name = steps[step];

  async function next() {
    if (!s.validate()) return; s.setBusy(true);
    try { const pass = await s.checkDetails(); const req = await s.sendCode(pass); setNeedsCode(req); setStep(1); } catch (e) { toast(e.message, 'error'); setStep(0); }
    s.setBusy(false);
  }
  // pre-registration: nothing is created now. The spot is saved and the invite link is shown.
  async function reserve() {
    s.setBusy(true);
    try {
      const r = await api('auth', { action: 'prereg.submit', role: 'regular', ...s.d, proof: s.proof, referredBy: refCode() });
      localStorage.removeItem('fixia.ref'); forget(); setPre(r);
    } catch (e) { toast(e.message, 'error'); }
    s.setBusy(false);
  }
  // free plan: no payment. manual payment: account starts on Free, upgrade waits for approval.
  async function create(payment) {
    s.setBusy(true);
    try {
      const { token, user: u } = await api('auth', { action: 'register.regular', ...s.d, proof: s.proof, referredBy: refCode(), ...(payment ? { packageId: plan, payment } : {}) });
      localStorage.removeItem('fixia.ref'); forget();
      if (payment) setDone({ token, u });      // he reads the notice first, then enters the app
      else { adopt(token, u); toast('Welcome to Fixia!'); nav('/', { replace: true }); }
    } catch (e) { toast(e.message, 'error'); }
    s.setBusy(false);
  }
  // online payment: nothing is created yet. The server saves the details and opens the payment page.
  async function payOnline(method) {
    s.setBusy(true);
    try {
      const { url, pid } = await api('auth', { action: 'signup.pay', ...s.d, role: 'regular', proof: s.proof, referredBy: refCode(), packageId: plan, method });
      if (NATIVE) { setWaiting({ pid, url }); s.setBusy(false); window.location.href = url; }
      else { forget(); window.location.href = url; }
    } catch (e) { toast(e.message, 'error'); s.setBusy(false); }
  }
  const onPay = (p) => (isManual(p.method) ? create(p) : payOnline(p.method));
  const finish = () => { if (!done) return; adopt(done.token, done.u); nav('/', { replace: true }); };

  return (
    <Page>
      <div className="logo-wrap"><Logo /></div><h1 style={{ textAlign: 'center' }}>{prereg ? 'Reserve your VIP spot' : 'Create your account'}</h1>
      <Stepper steps={steps} current={step} muted={muted} />
      {name === 'Details' && <DetailsForm s={s} onNext={next} />}
      {name === 'Verify email' && <VerifyForm s={s} onBack={() => setStep(0)} onNext={() => setStep(2)} />}
      {name === 'Plan' && (
        <div className="stack">
          <p className="muted">{prereg ? 'Reserve your Fixia VIP spot. Your account is created on launch day.' : 'Start free. You can upgrade any time.'}</p>
          {plans ? <PlanPicker plans={plans} value={plan} onChange={setPlan} /> : <div className="skeleton" style={{ height: 120 }} />}
          <AgreeNote checked={agree} onChange={setAgree} />
          <div className="vf-actions"><Button onClick={paid ? () => setStep(step + 1) : () => (prereg ? reserve() : create())} loading={s.busy} disabled={!plan || !agree}>{paid ? 'Continue' : prereg ? 'Pre-Register' : 'Create account'}</Button>{needsCode && <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>}</div>
        </div>
      )}
      {name === 'Payment' && <PayStep plan={picked} busy={s.busy} actionLabel="Create account" onBack={() => setStep(step - 1)} onPay={onPay} />}
      <ReviewNotice open={!!done} onDone={finish} text="We received your payment details and your account is ready. Our team will check your payment and activate your plan once it is approved. Until then, you can use Fixia on the Free plan." />
      <p className="small muted" style={{ textAlign: 'center' }}>Already registered? <Link to="/login">Sign in</Link></p>
    </Page>
  );
}

export function SignupProvider() {
  const { user, adopt } = useAuth(); const nav = useNavigate();
  const s = useAccountSteps('provider'); const [step, setStep] = usePersist('provider.step', 0); const [needsCode, setNeedsCode] = usePersist('provider.needsCode', true);
  const { plans } = usePlans('provider'); const [plan, setPlan] = usePersist('provider.plan', ''); const [agree, setAgree] = usePersist('provider.agree', false);
  const [biz, setBiz] = usePersist('provider.biz', ''), [street, setStreet] = usePersist('provider.street', ''), [place, setPlace] = useState({});
  const [avatar, setAvatar] = usePersist('provider.avatar', ''), [idType, setIdType] = usePersist('provider.idType', ''), [idFile, setIdFile] = usePersist('provider.idFile', '');
  const [done, setDone] = useState(null), [waiting, setWaiting] = useState(null);
  const prereg = usePrereg(), [pre, setPre] = useState(null);
  useEffect(() => { if (prereg && plans?.length && plan !== plans[0].id) setPlan(plans[0].id); }, [prereg, plans, plan]);
  // the location is not saved, so after a reload go back to the Business step to pick it again
  useEffect(() => { const bizAt = needsCode ? 2 : 1; if (step > bizAt && !place.regionName) setStep(bizAt); }, []);   // eslint-disable-line
  if (user) return <Navigate to="/" replace />;
  if (pre) return <Page><PreregDone code={pre.code} /></Page>;
  if (waiting) return <Page><PayWait pid={waiting.pid} url={waiting.url} onDone={(r) => { forget(); nav(`/login?paid=${paidKey(r)}`, { replace: true }); }} onCancel={() => setWaiting(null)} /></Page>;
  const picked = plans?.find((p) => p.id === plan);
  const paid = !prereg && !!picked && picked.price > 0;
  const all = ['Details', 'Verify email', 'Business', 'Photos & ID', 'Plan'];
  const base = needsCode ? all : all.filter((x) => x !== 'Verify email');
  const steps = prereg ? base : [...base, 'Payment'];
  const muted = paid ? [] : ['Payment'];
  const name = steps[step];
  const bad = (m) => toast(m, 'error');

  async function next() {
    if (!s.validate()) return; s.setBusy(true);
    try { const pass = await s.checkDetails(); const req = await s.sendCode(pass); setNeedsCode(req); setStep(1); } catch (e) { bad(e.message); }
    s.setBusy(false);
  }
  const go = (n) => setStep(n);
  const bizNext = () => { if (!biz.trim()) return bad('Enter your business or shop name.'); if (!place.regionName || !place.cityName) return bad('Choose your region and city.'); go(step + 1); };
  const photoNext = () => { if (!avatar) return bad('Add a profile photo or logo.'); if (!idType) return bad('Choose your ID type.'); if (!idFile) return bad('Upload your government ID.'); go(step + 1); };
  async function pick(setter, opts, e) { try { setter(await shrink(e.target.files[0], opts)); } catch (err) { bad(err.message); } e.target.value = ''; }
  const body = () => ({ ...s.d, proof: s.proof, referredBy: refCode(), bizName: biz, streetAddr: street, ...place, idType, idFile, avatar, packageId: plan });

  // pre-registration: nothing is created now. The spot is saved and the invite link is shown.
  async function reserve() {
    s.setBusy(true);
    try {
      const r = await api('auth', { action: 'prereg.submit', role: 'provider', ...body() });
      localStorage.removeItem('fixia.ref'); forget(); setPre(r);
    } catch (e) { bad(e.message); }
    s.setBusy(false);
  }
  // free plan: no payment. manual payment: application is sent with the payment details for review.
  async function create(payment) {
    s.setBusy(true);
    try {
      const out = await api('auth', { action: 'register.provider', ...body(), ...(payment ? { payment } : {}) });
      localStorage.removeItem('fixia.ref'); forget();
      if (payment) setDone(out);
      else { adopt(out.token, out.user); toast('Application sent. We will review it within 24–48 hours.'); nav('/profile', { replace: true }); }
    } catch (e) { bad(e.message); }
    s.setBusy(false);
  }
  // online payment: nothing is created yet. The server saves the details and opens the payment page.
  async function payOnline(method) {
    s.setBusy(true);
    try {
      const { url, pid } = await api('auth', { action: 'signup.pay', ...body(), role: 'provider', method });
      if (NATIVE) { setWaiting({ pid, url }); s.setBusy(false); window.location.href = url; }
      else { forget(); window.location.href = url; }
    } catch (e) { bad(e.message); s.setBusy(false); }
  }
  const onPay = (p) => (isManual(p.method) ? create(p) : payOnline(p.method));
  const finish = () => { if (!done) return; adopt(done.token, done.user); nav('/profile', { replace: true }); };

  return (
    <Page>
      <div className="logo-wrap"><Logo /></div><h1 style={{ textAlign: 'center' }}>{prereg ? 'Reserve your VIP spot' : 'Offer your services'}</h1>
      <Stepper steps={steps} current={step} muted={muted} />
      {name === 'Details' && <DetailsForm s={s} onNext={next} />}
      {name === 'Verify email' && <VerifyForm s={s} onBack={() => go(0)} onNext={() => go(2)} />}
      {name === 'Business' && (
        <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); bizNext(); }}>
          <Field label="Business or shop name" value={biz} onChange={(e) => setBiz(e.target.value)} />
          <PlaceFields onChange={setPlace} />
          <Field label="Street address (optional)" placeholder="House no., street, purok / sitio" value={street} onChange={(e) => setStreet(e.target.value)} />
          <div className="cluster"><Button type="submit">Continue</Button><Button type="button" variant="secondary" onClick={() => go(step - 1)}>Back</Button></div>
        </form>
      )}
      {name === 'Photos & ID' && (
        <form className="stack stack--lg" noValidate onSubmit={(e) => { e.preventDefault(); photoNext(); }}>
          <div className="stack">
            <b>Profile photo or logo</b><p className="small muted">Shown on your listings and in search. A square image works best.</p>
            <div className="cluster">{avatar && <img src={avatar} alt="Your photo" width="72" height="72" className="avatar" />}<label className="btn btn--secondary">{avatar ? 'Change photo' : 'Choose photo'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(setAvatar, { square: 320 }, e)} /></label></div>
          </div>
          <div className="stack">
            <b>Government-issued ID</b><p className="small muted">Used only by our team to verify you. Never shown to customers, and deleted after verification.</p>
            <Field as="select" label="ID type" value={idType} onChange={(e) => setIdType(e.target.value)}><option value="">Select…</option>{ID_TYPES.map((t) => <option key={t}>{t}</option>)}</Field>
            {idFile && <img src={idFile} alt="Your ID, as uploaded" style={{ maxHeight: 160, objectFit: 'contain', border: '1px solid var(--line)', borderRadius: 10 }} />}
            <div><label className="btn btn--secondary">{idFile ? 'Change ID photo' : 'Upload ID photo'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(setIdFile, { max: 1200 }, e)} /></label></div>
          </div>
          <div className="cluster"><Button type="submit">Continue</Button><Button type="button" variant="secondary" onClick={() => go(step - 1)}>Back</Button></div>
        </form>
      )}
      {name === 'Plan' && (
        <div className="stack">
          <p className="muted">{prereg ? 'Reserve your Fixia VIP spot. Our team will check your ID before launch, then your account is created on launch day.' : 'Choose a plan. Our team reviews every application within 24–48 hours.'}</p>
          {plans ? <PlanPicker plans={plans} value={plan} onChange={setPlan} /> : <div className="skeleton" style={{ height: 120 }} />}
          <AgreeNote checked={agree} onChange={setAgree} />
          <div className="vf-actions"><Button onClick={paid ? () => go(step + 1) : () => (prereg ? reserve() : create())} loading={s.busy} disabled={!plan || !agree}>{paid ? 'Continue' : prereg ? 'Pre-Register' : 'Submit application'}</Button><Button variant="secondary" onClick={() => go(step - 1)}>Back</Button></div>
        </div>
      )}
      {name === 'Payment' && <PayStep plan={picked} busy={s.busy} actionLabel="Submit application" onBack={() => go(step - 1)} onPay={onPay} />}
      <ReviewNotice open={!!done} onDone={finish} text="We received your application and payment details. Our team will check them within 24–48 hours and email you the result." />
      <p className="small muted" style={{ textAlign: 'center' }}>Already registered? <Link to="/login">Sign in</Link></p>
    </Page>
  );
}