import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import { call } from '../lib/api.js';
import { useProfile } from '../lib/queries.js';
import { toast } from '../lib/toast.jsx';
import { peso } from '../lib/format.js';
import { useFees, calcFee, money, MANUAL } from '../lib/fees.js';
import Button from '../components/ui/Button.jsx';
import Field from '../components/ui/Field.jsx';
import Dialog from '../components/ui/Dialog.jsx';
import PayPicker, { PayNote } from '../components/PayPicker.jsx';
import { ErrorState } from '../components/States.jsx';

export default function BoostCheckout() {
  const nav = useNavigate(); const qc = useQueryClient();
  const cancelled = useSearchParams()[0].get('cancelled');
  const { data, error, refetch } = useProfile();
  const fees = useFees().data?.items;
  const [method, setMethod] = useState(''), [busy, setBusy] = useState(false);
  const [qr, setQr] = useState(false), [ref, setRef] = useState(''), [amt, setAmt] = useState('');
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
          <p className="muted">{f?.boostPending ? 'Your payment is being reviewed. We will message you once it is approved.' : 'Paid boost is not available for your account right now. You can feature your shop again after your appearances are used up.'}</p>
          <div><Link className="btn btn--secondary" to="/profile?tab=plan">Back to my plan</Link></div>
        </div>
      </>
    );
  }

  const manual = MANUAL.find((m) => m[0] === method);
  const row = fees?.find((x) => x.key === method);
  const { fee, vat, total } = calcFee(price, manual ? null : row);
  const vatPct = row ? row.vat : 12;

  async function go() {
    if (!method) return toast('Choose how you want to pay.', 'error');
    if (manual) { setAmt(String(price)); return setQr(true); }
    setBusy(true);
    try {
      const r = await call('boost.checkout', { method });
      localStorage.setItem('fixia.pay', JSON.stringify({ method, pkg: 'featured-boost', ref: r.ref || null }));
      window.location.href = r.url;
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  }
  async function sendManual() {
    setBusy(true);
    try {
      await call('boost.manual', { method, reference: ref, amount: amt });
      await qc.invalidateQueries({ queryKey: ['profile'] });
      toast('Payment sent. We will check it and message you.');
      nav('/profile?tab=plan', { replace: true });
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  }

  return (
    <>
      <header className="page-head"><h1>Feature my shop</h1></header>
      <div className="stack stack--lg" style={{ maxWidth: 560 }}>
        <div className="sec sec--tint" style={{ marginBottom: 0 }}>
          <h2 className="sec__title"><Receipt size={15} aria-hidden="true" /> Order summary</h2>
          <p className="small muted">Review below boost details.</p>
          <dl className="defs" style={{ marginTop: 8, paddingLeft: 12 }}>
            <dt>Item</dt><dd>Featured boost ({f.boostQuota} appearance{f.boostQuota === 1 ? '' : 's'})</dd>
            <dt>Price</dt><dd className="num">{peso(price)}</dd>
            <dt>Processing fee</dt><dd className="num">{money(fee)}</dd>
            <dt>VAT on fee ({vatPct}%)</dt><dd className="num">{money(vat)}</dd>
            <dt>Total</dt><dd className="num"><b>{money(total)}</b></dd>
          </dl>
        </div>
        {fees ? <PayPicker fees={fees} method={method} onPick={setMethod} /> : <div className="skeleton" style={{ height: 120 }} />}
        <PayNote>
          {manual
            ? 'Manual payments have no processing fee. Your shop is featured again once our team approves your payment.'
            : 'Online payments include a processing fee and VAT. These charges are required by the payment provider and are not collected by Fixia. Your shop is featured again as soon as the payment is confirmed.'}
        </PayNote>
        <div className="cluster"><Button onClick={go} loading={busy && !qr} disabled={!method}>Pay now</Button><Link className="btn btn--quiet" to="/profile?tab=plan">Not now</Link></div>
      </div>

      <Dialog open={qr} onClose={() => setQr(false)} title={`${manual?.[1] || ''} payment`}>
        <p className="muted small">Scan the code and send exactly <b>{peso(price)}</b>. Then enter the reference number from your receipt.</p>
        <img src={`/images/${method}-qr.png`} alt={`${manual?.[1]} QR code`} width="180" height="180" style={{ objectFit: 'contain', border: '1px solid var(--line)', borderRadius: 10, justifySelf: 'center' }} onError={(e) => (e.currentTarget.style.display = 'none')} />
        <Field label="Reference number" value={ref} onChange={(e) => setRef(e.target.value)} />
        <Field label="Amount sent (₱)" type="number" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} />
        <div className="dlg__actions"><Button loading={busy} onClick={sendManual}>Submit payment</Button><Button variant="quiet" onClick={() => setQr(false)}>Cancel</Button></div>
      </Dialog>
    </>
  );
}