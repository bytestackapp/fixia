import { useState } from 'react';
import { CreditCard, Landmark, Info } from 'lucide-react';
import { PROVIDERS, MANUAL } from '../lib/fees.js';

// image file names in public/images (the image supplies its own padding)
const LOGO = { paypal: 'paypal', gcash: 'gcash', maya: 'maya', qrph: 'qrph', card: 'cards', grab: 'grabpay', bank: 'bpi' };

function Opt({ id, logo, name, on, onPick }) {
  const [bad, setBad] = useState(false);
  return (
    <label className={`plan pm${on ? ' is-on' : ''}`}>
      <input className="sr-only" type="radio" name="pm" checked={on} onChange={() => onPick(id)} />
      {bad ? <span className="pm__fallback">{name}</span> : <img className="pm__logo" src={`/images/${LOGO[logo]}.png`} alt="" onError={() => setBad(true)} />}
      {!bad && <span className="pm__name">{name}</span>}
    </label>
  );
}

export default function PayPicker({ fees, method, onPick, manual = true }) {
  return (
    <>
      <section className="sec pay-panel">
        <h2 className="sec__title"><CreditCard size={15} aria-hidden="true" /> Pay online</h2>
        <p className="small muted">With processing fee, instant activation.</p>
        <fieldset className="plans plans--methods">
          <legend className="sr-only">Pay online</legend>
          {fees.map((f) => <Opt key={f.key} id={f.key} logo={f.provider} name={PROVIDERS[f.provider]} on={method === f.key} onPick={onPick} />)}
        </fieldset>
      </section>
      {manual && (
        <section className="sec pay-panel">
          <h2 className="sec__title"><Landmark size={15} aria-hidden="true" /> Pay manually</h2>
          <p className="small muted">Without processing fee, requires admin review.</p>
          <fieldset className="plans plans--methods">
            <legend className="sr-only">Pay manually</legend>
            {MANUAL.map(([k, n]) => <Opt key={k} id={k} logo={k} name={n} on={method === k} onPick={onPick} />)}
          </fieldset>
        </section>
      )}
    </>
  );
}

export function PayNote({ children }) {
  return (
    <section className="sec pay-panel">
      <h2 className="sec__title"><Info size={15} aria-hidden="true" /> Note</h2>
      <p className="small muted pay-note__text">{children}</p>
    </section>
  );
}