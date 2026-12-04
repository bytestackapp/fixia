import { useState } from 'react';
import { Link } from 'react-router-dom';
import { House, Car, Motorbike, Trees, Zap, Sparkles, GraduationCap, HeartPulse, Laptop, HardHat, SprayCan, PawPrint, PartyPopper, ChevronRight } from 'lucide-react';
import { CATEGORIES } from '../lib/categories.js';
import Dialog from '../components/ui/Dialog.jsx';

const ICONS = { home: House, auto: Car, motor: Motorbike, garden: Trees, elec: Zap, beauty: Sparkles, edu: GraduationCap, health: HeartPulse, tech: Laptop, build: HardHat, clean: SprayCan, pet: PawPrint, event: PartyPopper };

export default function Browse() {
  const [open, setOpen] = useState('');
  const cat = CATEGORIES.find((c) => c.key === open);
  const close = () => setOpen('');

  return (
    <>
      <header className="page-head">
        <h1>Browse</h1>
        <p>Pick a category, then the exact service you need.</p>
      </header>
      <div className="cat-grid">
        {CATEGORIES.map((c) => {
          const Icon = ICONS[c.key] || House;
          return (
            <button key={c.key} type="button" data-cat={c.key} className="cat-card" onClick={() => setOpen(c.key)}>
              <span className="cat-icon-wrap"><Icon size={22} aria-hidden="true" /></span>
              <span className="cat-name">{c.label}</span>
              <span className="cat-count">{c.subs.length} services</span>
            </button>
          );
        })}
      </div>

      {/* sub-list: slide-up sheet on phones, pop-up on desktop */}
      <Dialog open={!!cat} onClose={close} title={cat?.label}>
        {cat && (
          <ul className="sub-list">
            <li><Link className="sub-card sub-card--all" to={`/search?cat=${cat.key}`} onClick={close}>All {cat.label.toLowerCase()}<ChevronRight size={16} aria-hidden="true" /></Link></li>
            {cat.subs.map((s) => <li key={s}><Link className="sub-card" to={`/search?cat=${cat.key}&sub=${encodeURIComponent(s)}`} onClick={close}>{s}<ChevronRight size={16} aria-hidden="true" /></Link></li>)}
          </ul>
        )}
      </Dialog>
    </>
  );
}
