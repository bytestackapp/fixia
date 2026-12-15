import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading;
const load = () => (loading ||= new Promise((res, rej) => {
  if (window.turnstile) return res();
  const s = document.createElement('script');
  s.src = SRC; s.async = true; s.onload = res;
  s.onerror = () => { loading = null; rej(new Error('captcha')); };
  document.head.appendChild(s);
}));

/* Cloudflare Turnstile. onToken('') means "not verified (yet)". Call ref.current.reset() after each attempt.
   flexible (default): stretches to the form width. flexible={false}: fixed size, centred. */
export default forwardRef(function Turnstile({ siteKey, onToken, flexible = true }, ref) {
  const box = useRef(null), id = useRef(null);
  const [shown, setShown] = useState(false);
  useImperativeHandle(ref, () => ({
    reset() { setShown(false); onToken(''); if (id.current != null && window.turnstile) window.turnstile.reset(id.current); },
  }));
  useEffect(() => {
    let dead = false;
    load().then(() => {
      if (dead || !box.current) return;
      id.current = window.turnstile.render(box.current, {
        sitekey: siteKey,
        ...(flexible ? { size: 'flexible' } : {}),
        callback: (t) => { setShown(true); onToken(t); },
        'before-interactive-callback': () => setShown(true),
        'expired-callback': () => onToken(''),
        'error-callback': () => { setShown(false); onToken(''); },
      });
    }).catch(() => {});
    return () => { dead = true; if (id.current != null && window.turnstile) window.turnstile.remove(id.current); id.current = null; };
  }, [siteKey]);   // eslint-disable-line
  if (!flexible) return <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}><div ref={box} /></div>;
  return <div ref={box} className={`ts-flex${shown ? ' is-shown' : ''}`} style={{ display: 'block', width: '100%', minWidth: 0, minHeight: 65, marginBottom: '1rem' }} />;
});