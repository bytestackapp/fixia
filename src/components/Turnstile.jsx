import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading;
const load = () => (loading ||= new Promise((res, rej) => {
  if (window.turnstile) return res();
  const s = document.createElement('script');
  s.src = SRC; s.async = true; s.onload = res;
  s.onerror = () => { loading = null; rej(new Error('captcha')); };
  document.head.appendChild(s);
}));

/* Cloudflare Turnstile. onToken('') means "not verified (yet)". Call ref.current.reset() after each sign-in attempt. */
export default forwardRef(function Turnstile({ siteKey, onToken }, ref) {
  const box = useRef(null), id = useRef(null);
  useImperativeHandle(ref, () => ({
    reset() { onToken(''); if (id.current != null && window.turnstile) window.turnstile.reset(id.current); },
  }));
  useEffect(() => {
    let dead = false;
    load().then(() => {
      if (dead || !box.current) return;
      id.current = window.turnstile.render(box.current, {
        sitekey: siteKey,
        callback: onToken,
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      });
    }).catch(() => {});
    return () => { dead = true; if (id.current != null && window.turnstile) window.turnstile.remove(id.current); id.current = null; };
  }, [siteKey]);   // eslint-disable-line
  return <div ref={box} style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }} />;
});