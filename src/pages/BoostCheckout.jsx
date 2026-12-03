import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { call } from '../lib/api.js';
import { useProfile } from '../lib/queries.js';
import { toast } from '../lib/toast.jsx';
import { peso } from '../lib/format.js';
import { useFees, calcFee, money } from '../lib/fees.js';
import Button from '../components/ui/Button.jsx';
import PayPicker from '../components/PayPicker.jsx';
import { ErrorState } from '../components/States.jsx';

export default function BoostCheckout() {
  const cancelled = useSearchParams()[0].get('cancelled');
  const { data, error, refetch } = useProfile();
  const fees = useFees().data?.items;
  const [method, setMethod] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (cancelled) toast('Payment was cancelled. You have not been charged.', 'info'); }, [cancelled]);
  if (error) return <ErrorState error={error} retry={refetch} />;
  if (!data) return <div className="skeleton" style={{ height: 200 }} />;

  const f = data.provider?.featured;
  const price = f?.boostPrice || 0;
  if (!f || !f.canRenew || price <= 0) {
    return (
      <>
        <header className="page-head"><h1>Feature my shop</h1></header>
        <div className="stack" style={{ maxWidth: 560 }}>
          <p className="muted">Paid boost is not available for your account right now. You can feature your shop again after your appearances are used up.</p>
          <div><Link className="btn btn--secondary" to="/profile?tab=plan">Back to my plan</Link></div>
        </div>
      </>
    );
  }

  const row = fees?.find((x) => x.key === method);
  const { fee, vat, total } = calcFee(price, row);
  const vatPct = row ? row.vat : 12;

  async function go() {
    if (!method) return toast('Choose how you want to pay.', 'error');
    setBusy(true);
    try {
      const r = await call('boost.checkout', { method });
      localStorage.setItem('fixia.pay', JSON.stringify({ method, pkg: 'featured-boost', ref: r.ref || null }));
      window.location.href = r.url;
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  }

  return (
    <>
      <header className="page-head"><h1>Feature my shop</h1></header>
      <div className="stack stack--lg" style={{ maxWidth: 560 }}>
        <div className="sec sec--tint" style={{ marginBottom: 0 }}>
          <dl className="defs" style={{ marginTop: 0 }}>
            <dt>Item</dt><dd>Featured boost ({f.quota} appearances)</dd>
            <dt>Price</dt><dd className="num">{peso(price)}</dd>
            <dt>Processing fee</dt><dd className="num">{money(fee)}</dd>
            <dt>VAT on fee ({vatPct}%)</dt><dd className="num">{money(vat)}</dd>
            <dt>Total</dt><dd className="num"><b>{money(total)}</b></dd>
          </dl>
        </div>
        {fees ? <PayPicker fees={fees} method={method} onPick={setMethod} manual={false} /> : <div className="skeleton" style={{ height: 120 }} />}
        <p className="small muted">Online payments include a processing fee and VAT. These charges are required by the payment provider and are not collected by Fixia. Your shop is featured again as soon as the payment is confirmed.</p>
        <div className="cluster"><Button onClick={go} loading={busy} disabled={!method}>Pay now</Button><Link className="btn btn--quiet" to="/profile?tab=plan">Not now</Link></div>
      </div>
    </>
  );
}