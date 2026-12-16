import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/* Native <dialog>: the browser handles focus trapping, Esc to close, and screen-reader roles.
   It is drawn on <body> and only reacts to its own close and click events, so a pop-up opened
   on top of another one closes alone and leaves the one underneath open.
   On phones, a slide-up sheet can be dragged down to close. noSwipe turns that off. */
export default function Dialog({ open, onClose, title, label, children, wide, card, head, noSwipe }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => { const d = ref.current; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);

  // swipe down to close (phones only, bottom sheets only)
  useEffect(() => {
    const d = ref.current;
    if (!open || card || noSwipe || !d) return;
    let sy = 0, dy = 0, t0 = 0, on = false;
    const phone = () => window.matchMedia('(max-width: 899px)').matches;
    const scrolled = (el) => {
      for (; el && el !== d; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && el.scrollTop > 0) return true;
      return d.scrollTop > 0;
    };
    const snap = () => { d.style.transition = 'transform .2s ease'; d.style.transform = ''; };
    const start = (e) => {
      if (!phone() || e.touches.length !== 1) return;
      if (e.target.closest?.('input, textarea, select, .crop')) return;
      if (scrolled(e.target)) return;
      sy = e.touches[0].clientY; dy = 0; t0 = Date.now(); on = true;
      d.style.transition = 'none';
    };
    const move = (e) => {
      if (!on) return;
      if (scrolled(e.target)) { on = false; snap(); return; }
      dy = e.touches[0].clientY - sy;
      if (dy <= 0) { dy = 0; d.style.transform = ''; return; }
      if (e.cancelable) e.preventDefault();
      d.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (!on) return;
      on = false;
      const fast = dy / Math.max(1, Date.now() - t0) > 0.5;
      if (dy > 110 || (fast && dy > 40)) {
        d.style.transition = 'transform .2s ease';
        d.style.transform = 'translateY(100%)';
        setTimeout(() => {
          closeRef.current();
          setTimeout(() => { d.style.transition = ''; d.style.transform = ''; }, 80);
        }, 200);
      } else snap();
    };
    const cancel = () => { if (on) { on = false; snap(); } };
    d.addEventListener('touchstart', start, { passive: true });
    d.addEventListener('touchmove', move, { passive: false });
    d.addEventListener('touchend', end);
    d.addEventListener('touchcancel', cancel);
    return () => {
      d.removeEventListener('touchstart', start);
      d.removeEventListener('touchmove', move);
      d.removeEventListener('touchend', end);
      d.removeEventListener('touchcancel', cancel);
      d.style.transition = ''; d.style.transform = '';
    };
  }, [open, card, noSwipe]);

  return createPortal(
    <dialog
      ref={ref}
      className={`dlg${wide ? ' dlg--wide' : ''}${card ? ' dlg--card' : ''}`}
      aria-label={label || title}
      onClose={(e) => { e.stopPropagation(); if (e.target === ref.current) onClose(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === ref.current) onClose(); }}
    >
      {open && (
        <div className="dlg__body">
          {head || (title && <h2>{title}</h2>)}
          {children}
        </div>
      )}
    </dialog>,
    document.body
  );
}

export function Confirm({ open, title, children, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {children && <p>{children}</p>}
      <div className="dlg__actions">
        <button className={`btn btn--${danger ? 'danger' : 'primary'}`} disabled={busy} aria-busy={busy || undefined} onClick={onConfirm}>{busy && <span className="spinner" aria-hidden="true" />}{confirmLabel}</button>
        <button className="btn btn--quiet" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}