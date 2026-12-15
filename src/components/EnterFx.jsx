import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LayoutGrid } from 'lucide-react';
import './EnterFx.css';

const SIZE = 56;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const centre = (s, r = 0) => `translate(-50%, -50%) scale(${s}) rotate(${r}deg)`;

/* Sign-in effect: login panel is forged into the Browse icon (done in Login.jsx) -> icon spin-bounces like a
   loader while the sign-in runs -> success: the last bounce drops onto the real Browse button and the bottom bar expands
   -> wrong details: the icon falls halfway, shatters, and the form comes back (Login.jsx).
   Started by Login.jsx with the event "fixia:enter". */
export default function EnterFx() {
  const qc = useQueryClient();
  const root = useRef(null), scrim = useRef(null), hole = useRef(null), icon = useRef(null), ring = useRef(null);
  const running = useRef(false);

  useEffect(() => {
    async function run({ x, y, outcome, landed, onShattered, measure }) {
      const R = root.current, S = scrim.current, I = icon.current, G = ring.current;
      const html = document.documentElement;
      const at = (px, py, s = 1, r = 0) => `translate(${px - SIZE / 2}px, ${py - SIZE / 2}px) scale(${s}) rotate(${r}deg)`;
      const UP = 'cubic-bezier(.2, .7, .4, 1)';     // rising: fast, then slows at the top
      const DOWN = 'cubic-bezier(.6, 0, .8, .4)';   // falling: slow, then speeds up (gravity)
      const shards = [];
      let state = null, okAt = 0;                   // state: null (still signing in) | 'ok' | 'admin' | 'fail'
      outcome?.then((v) => { state = v; if (v === 'ok') okAt = Date.now(); });
      R.hidden = false;
      html.classList.add('enter-fx');
      try {
        // 1. the screen darkens while the login panel is forged. The icon waits right behind the panel.
        S.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, fill: 'forwards' });
        I.animate([{ transform: at(x, y, 1, 0) }], { duration: 1, fill: 'forwards' });   // parked where the panel will land, still invisible
        const pos = await Promise.race([landed, wait(3000)]);   // the panel shrinks and lands (Login.jsx); the icon appears at that exact moment
        if (pos && typeof pos.x === 'number') { x = pos.x; y = pos.y; }   // use the real landing spot
        I.style.opacity = 1;

        // 2. the icon spin-bounces again and again (like a loader) until the sign-in has an answer
        let target = null;
        while (true) {
          await I.animate([
            { transform: at(x, y, 1, 0), easing: UP },
            { transform: at(x, y - 56, 1.1, 180), offset: 0.45, easing: DOWN },
            { transform: at(x, y, 1, 360) },
          ], { duration: 850, fill: 'forwards' }).finished;
          if (state === 'fail') break;
          if (state === 'admin') {
            S.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
            I.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
            await wait(450);
            return;
          }
          if (state === 'ok') {
            target = document.querySelector('.nav__link--center .nav__icon');
            const ready = target && Date.now() - okAt > 300 && qc.isFetching({ queryKey: ['home'] }) === 0;
            if (ready || Date.now() - okAt > 6000) break;
          }
        }

        // 3a. wrong details: the icon shakes "no", turns into the Sign In button, and the form fades in over it
        if (state === 'fail') {
          S.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 650, fill: 'forwards' });
          const RED = '#D9453B';
          // icon flashes red
          I.firstElementChild.animate([
            { backgroundColor: '#F2622B', boxShadow: '0 6px 16px rgba(242, 98, 43, .35), 0 0 40px rgba(242, 98, 43, .6)' },
            { backgroundColor: RED, boxShadow: '0 6px 16px rgba(217, 69, 59, .35), 0 0 44px rgba(217, 69, 59, .85)' },
          ], { duration: 180, fill: 'forwards' });
          // red ring pulses outward
          G.style.left = `${x}px`; G.style.top = `${y}px`;
          G.animate([
            { transform: centre(0.5), opacity: 1, borderColor: RED, boxShadow: `0 0 24px ${RED}` },
            { transform: centre(2.8), opacity: 0, borderColor: RED, boxShadow: `0 0 24px ${RED}` },
          ], { duration: 650, easing: 'ease-out' });
          // strong shake
          await I.animate([
            { transform: at(x, y, 1, 0) },
            { transform: at(x - 18, y, 1.05, -10), offset: 0.12 },
            { transform: at(x + 18, y, 1.05, 10), offset: 0.3 },
            { transform: at(x - 14, y, 1.05, -7), offset: 0.48 },
            { transform: at(x + 14, y, 1.05, 7), offset: 0.64 },
            { transform: at(x - 7, y, 1, -3), offset: 0.8 },
            { transform: at(x, y, 1, 0) },
          ], { duration: 650, easing: 'ease-in-out', fill: 'forwards' }).finished;
          const b = measure?.();      // where the Sign In button will be
          if (b) {
            const morph = { duration: 380, easing: 'cubic-bezier(.6, 0, .2, 1)', fill: 'forwards' };
            const span = I.firstElementChild;
            span.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
            span.animate([
              { borderRadius: '18px', backgroundColor: '#D9453B', boxShadow: '0 6px 16px rgba(217, 69, 59, .35)' },
              { borderRadius: '8px', backgroundColor: '#FF5A1F', boxShadow: '0 4px 14px rgba(255, 90, 31, .35)' },
            ], morph);
            await I.animate([
              { width: `${SIZE}px`, height: `${SIZE}px`, transform: at(x, y, 1, 0) },
              { width: `${b.w}px`, height: `${b.h}px`, transform: `translate(${b.x}px, ${b.y}px)` },
            ], morph).finished;
          }
          onShattered?.();            // the form fades in over the button (Login.jsx)
          I.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
          await wait(450);
          return;
        }

        // 3b. the last bounce: up, then it drops onto the real Browse button
        const r = target.getBoundingClientRect();
        const tx = r.left + r.width / 2, ty = r.top + r.height / 2, k = Math.max(0.3, r.width / SIZE);
        S.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, delay: 250, fill: 'forwards' });
        await I.animate([
          { transform: at(x, y, 1, 0), easing: UP },
          { transform: at((x + tx) / 2, Math.min(y, ty) - 90, 1.15, 180), offset: 0.45, easing: DOWN },
          { transform: at(tx, ty, k, 360) },
        ], { duration: 950, fill: 'forwards' }).finished;

        // 4. light up and expand the bottom bar
        html.classList.remove('enter-fx');
        document.querySelector('.nav')?.classList.add('nav-expand');
        G.style.left = `${tx}px`; G.style.top = `${ty}px`;
        G.animate([{ transform: centre(0.3), opacity: 1 }, { transform: centre(3.2), opacity: 0 }], { duration: 750, easing: 'ease-out' });
        await wait(350);
        I.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
        await wait(600);
      } finally {
        onShattered?.();            // safety: never leave the login form hidden
        R.getAnimations?.({ subtree: true }).forEach((a) => a.cancel());
        shards.forEach((s) => s.remove());
        R.hidden = true;
        I.style.opacity = 0;
        I.classList.remove('is-wait');
        html.classList.remove('enter-fx');
        document.querySelector('.nav')?.classList.remove('nav-expand');
      }
    }

    const on = (e) => {
      if (running.current) return;
      running.current = true;
      run(e.detail).finally(() => { running.current = false; });
    };
    window.addEventListener('fixia:enter', on);
    return () => window.removeEventListener('fixia:enter', on);
  }, [qc]);

  return (
    <div className="fx" ref={root} hidden aria-hidden="true">
      <div className="fx__scrim" ref={scrim} />
      <div className="fx__hole" ref={hole} />
      <div className="fx__ring" ref={ring} />
      <div className="fx__icon" ref={icon}><span><LayoutGrid size={28} strokeWidth={1.75} /></span></div>
    </div>
  );
}