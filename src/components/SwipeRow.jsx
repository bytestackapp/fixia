import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

const W = 88;   // width of the delete area

/* Swipe the card to the left to show a delete button. Tap the card to close it again. */
export default function SwipeRow({ onDelete, label, children }) {
  const [x, setX] = useState(0), [drag, setDrag] = useState(false);
  const st = useRef(null), moved = useRef(false);

  const down = (e) => { st.current = { sx: e.clientX, base: x }; moved.current = false; };
  const move = (e) => {
    const s = st.current; if (!s) return;
    const dx = e.clientX - s.sx;
    if (!moved.current) {
      if (Math.abs(dx) < 6) return;
      moved.current = true; setDrag(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    setX(Math.max(-W - 24, Math.min(0, s.base + dx)));
  };
  const up = () => {
    if (!st.current) return;
    st.current = null; setDrag(false);
    setX((v) => (v < -W / 2 ? -W : 0));
  };
  // a drag, or a tap while the delete area is open, must not open the item
  const guard = (e) => {
    if (moved.current || x < 0) {
      e.preventDefault(); e.stopPropagation();
      moved.current = false;
      if (x < 0) setX(0);
    }
  };

  return (
    <div className={`swipe${x < 0 ? ' is-pulled' : ''}`}>
      <button type="button" className="swipe__action" style={{ opacity: x < 0 ? 1 : 0 }} aria-label={label} onFocus={() => setX(-W)} onClick={() => { setX(0); onDelete(); }}>
        <Trash2 size={22} aria-hidden="true" />
      </button>
      <div className={`swipe__front${drag ? ' is-drag' : ''}`} style={{ transform: `translateX(${x}px)` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={guard}>
        {children}
      </div>
    </div>
  );
}