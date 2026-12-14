import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LayoutGrid } from 'lucide-react';
import './EnterFx.css';

const SIZE = 56;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const centre = (s, r = 0) => `translate(-50%, -50%) scale(${s}) rotate(${r}deg)`;

/* Sign-in effect: black hole -> Browse icon -> flies to the real Browse button -> bottom bar expands.
   Started by Login.jsx with the event "fixia:enter". */
export default function EnterFx() {
  const qc = useQueryClient();
  const root = useRef(null), scrim = useRef(null), hole = useRef(null), icon = useRef(null), ring = useRef(null);
  const running = useRef(false);

  useEffect(() => {
    async function run({ x, y }) {
      const R = root.current, S = scrim.current, H = hole.current, I = icon.current, G = ring.current;
      const html = document.documentElement;
      const at = (px, py, s = 1, r = 0) => `translate(${px - SIZE / 2}px, ${py - SIZE / 2}px) scale(${s}) rotate(${r}deg)`;
      R.hidden = false;
      html.classList.add('enter-fx');
      try {
        // 1. black hole opens where the login panel is
        S.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, fill: 'forwards' });
        H.style.left = `${x}px`; H.style.top = `${y}px`;
        H.animate([
          { transform: centre(0, 0), opacity: 0 },
          { transform: centre(1, 360), opacity: 1, offset: 0.4 },
          { transform: centre(1, 800), opacity: 1, offset: 0.8 },
          { transform: centre(0.3, 1100), opacity: 1 },
        ], { duration: 1000, easing: 'ease-in', fill: 'forwards' });
        await wait(1000);

        // 2. the hole turns into the Browse icon
        I.style.opacity = 1;
        I.classList.add('is-wait');
        H.animate([{ transform: centre(0.3, 1100), opacity: 1 }, { transform: centre(0, 1400), opacity: 0 }], { duration: 350, fill: 'forwards' });
        await I.animate([
          { transform: at(x, y, 0, -270) },
          { transform: at(x, y, 1.3, 20), offset: 0.6 },
          { transform: at(x, y, 1, 0) },
        ], { duration: 500, easing: 'ease-out', fill: 'forwards' }).finished;

        // 3. wait (icon pulses) until the app is on screen and the home page has loaded
        const t0 = Date.now();
        let target = null;
        while (Date.now() - t0 < 6000) {
          target = document.querySelector('.nav__link--center .nav__icon');
          if (target && Date.now() - t0 > 600 && qc.isFetching({ queryKey: ['home'] }) === 0) break;
          await wait(80);
        }
        if (!target) {
          S.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
          I.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
          await wait(450);
          return;
        }

        // 4. fly down to the real Browse button
        I.classList.remove('is-wait');
        const r = target.getBoundingClientRect();
        const tx = r.left + r.width / 2, ty = r.top + r.height / 2, k = Math.max(0.3, r.width / SIZE);
        S.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, fill: 'forwards' });
        await I.animate([
          { transform: at(x, y, 1, 0) },
          { transform: at(x, y - 50, 1.15, 0), offset: 0.22 },
          { transform: at(tx, ty, k, 360) },
        ], { duration: 850, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished;

        // 5. light up and expand the bottom bar
        html.classList.remove('enter-fx');
        document.querySelector('.nav')?.classList.add('nav-expand');
        G.style.left = `${tx}px`; G.style.top = `${ty}px`;
        G.animate([{ transform: centre(0.3), opacity: 1 }, { transform: centre(3.2), opacity: 0 }], { duration: 750, easing: 'ease-out' });
        await wait(350);
        I.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
        await wait(600);
      } finally {
        R.getAnimations?.({ subtree: true }).forEach((a) => a.cancel());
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