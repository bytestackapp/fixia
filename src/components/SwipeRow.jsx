import { useEffect, useRef, useState } from 'react';
import { Trash2, FileText } from 'lucide-react';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MIN_ANIM = 1100;   // the "throwing into the bin" animation plays at least this long (ms)

/* Swipe left a long way and release to delete. A short swipe springs back and does nothing.
   onDelete: async function that really deletes (throw an error to cancel and spring back).
   onRemoved: called after the dissolve + slide-up animation has finished. */
export default function SwipeRow({ onDelete, onRemoved, label, children }) {
  const [x, setX] = useState(0), [drag, setDrag] = useState(false);
  const [phase, setPhase] = useState('idle');          // idle | deleting | dissolve | collapse
  const [h, setH] = useState(null);
  const root = useRef(null), st = useRef(null), moved = useRef(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  const width = () => root.current?.offsetWidth || 320;
  const limit = () => Math.max(150, width() * 0.55);   // how far you must pull to delete
  const armed = x <= -limit();

  const down = (e) => { if (phase !== 'idle') return; st.current = { sx: e.clientX }; moved.current = false; };
  const move = (e) => {
    const s = st.current; if (!s) return;
    const dx = e.clientX - s.sx;
    if (!moved.current) {
      if (Math.abs(dx) < 6) return;
      moved.current = true; setDrag(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    setX(Math.max(-width(), Math.min(0, dx)));
  };
  const up = () => {
    if (!st.current) return;
    st.current = null; setDrag(false);
    if (x <= -limit()) run(); else setX(0);
  };

  async function run() {
    setPhase('deleting');
    try { await Promise.all([onDelete(), wait(MIN_ANIM)]); }
    catch { if (live.current) { setPhase('idle'); setX(0); } return; }
    if (!live.current) return;
    setPhase('dissolve'); await wait(380);
    if (!live.current || !root.current) return;
    setH(root.current.offsetHeight); await wait(40);
    if (!live.current) return;
    setPhase('collapse'); setH(0); await wait(340);
    onRemoved?.();
  }

  // a drag must not open the item
  const guard = (e) => { if (moved.current || phase !== 'idle') { e.preventDefault(); e.stopPropagation(); moved.current = false; } };

  const cls = ['swipe', phase === 'dissolve' && 'is-dissolve', phase === 'collapse' && 'is-dissolve is-collapse'].filter(Boolean).join(' ');
  const style = h === null ? undefined : { height: h, marginBottom: phase === 'collapse' ? -10 : 0 };

  return (
    <div ref={root} className={cls} style={style}>
      <div className="swipe__bin" style={{ opacity: x < 0 || phase !== 'idle' ? 1 : 0 }} aria-hidden={phase === 'idle' ? undefined : 'true'}>
        <div className={`swipe__zone${drag ? ' is-drag' : ''}`} style={{ width: Math.abs(x) }}>
          {phase === 'idle'
            ? <span className={`swipe__icon${armed ? ' is-armed' : ''}`} role="img" aria-label={label}><Trash2 size={24} /></span>
            : (
              <span className="swipe__throw" role="status" aria-label="Deleting">
                <FileText className="swipe__file" size={18} style={{ animationDelay: '0s' }} />
                <FileText className="swipe__file" size={18} style={{ animationDelay: '-0.45s' }} />
                <FileText className="swipe__file" size={18} style={{ animationDelay: '-0.9s' }} />
                <FileText className="swipe__file" size={18} style={{ animationDelay: '-1.35s' }} />
                <Trash2 className="swipe__can" size={28} />
              </span>
            )}
        </div>
      </div>
      <div className={`swipe__front${drag ? ' is-drag' : ''}`} style={{ transform: `translateX(${x}px)` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={guard}>
        {children}
      </div>
    </div>
  );
}