import { useState } from 'react';
import { Trash2, Check, Ban, Eraser, BellRing } from 'lucide-react';
import { useAdm, useDo, Load, Head, Table, Menu } from './kit.jsx';
import Dialog, { Confirm } from '../../components/ui/Dialog.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { Status } from '../../components/ui/Kit.jsx';
import { fdate } from '../../lib/format.js';

export default function Suspicious() {
  const q = useAdm('suspicious.list'), fr = useAdm('fraud.list');
  const [v, setV] = useState(null), [mode, setMode] = useState('warn'), [fault, setFault] = useState('customer'), [sus, setSus] = useState(null);
  const warn = useDo('rating.warn', 'Notice sent. Nothing was deleted'), rm = useDo('rating.delete', 'Rating removed and warning point added'), keep = useDo('rating.clear', 'Rating kept. It will not be flagged again');
  const suspend = useDo('fraud.suspend', 'Account suspended'), reset = useDo('fraud.reset', 'Points cleared');
  const openDlg = (r, m) => { setFault(r.stars >= 4 ? 'both' : 'customer'); setMode(m); setV(r); };
  const removing = mode === 'remove';
  return (
    <>
      <Head title="Suspicious ratings" sub="Ratings that match fraud patterns, highest risk first. Keep the real ones. Send a notice first. Remove only if it still looks fake." />
      <Load q={q}>{(d) => <Table stack empty="Nothing suspicious found." rows={d.items} cols={[
        ['Rating', (r) => <><b>{r.provider}</b><br /><span className="muted">{r.stars} star{r.stars === 1 ? '' : 's'} from {r.user}</span></>],
        ['Risk', (r) => <Status kind={r.level === 'high' ? 'danger' : 'warn'}>{r.level}</Status>],
        ['Notice', (r) => (r.warned ? <Status kind="neutral">Warned</Status> : '—')],
        ['Why flagged', (r) => r.reasons.map((x) => <span key={x} style={{ display: 'block' }}>• {x}</span>)],
        ['Date', (r) => fdate(r.date)],
        ['', (r) => <Menu items={[
          { icon: Check, label: 'Keep (looks real)', onClick: () => keep.mutate({ id: r.id }) },
          !r.warned && { icon: BellRing, label: 'Send notice only', onClick: () => openDlg(r, 'warn') },
          { icon: Trash2, label: 'Remove and add point', danger: true, onClick: () => openDlg(r, 'remove') },
        ]} />],
      ]} />}</Load>

      <section className="section"><div className="section-head"><h2>Warning points</h2></div>
        <Load q={fr}>{(d) => <Table empty="No accounts have warning points." rows={d.items} cols={[
          ['Account', (u) => <><b>{u.first_name} {u.last_name}</b><br /><span className="muted">{u.role === 'regular' ? 'customer' : u.role} · {u.email}</span></>],
          ['Points', (u) => <b className="num">{u.fraud_points} / {d.limit}</b>],
          ['Status', (u) => <Status kind={u.status === 'suspended' ? 'danger' : 'ok'}>{u.status}</Status>],
          ['', (u) => <Menu items={[
            u.fraud_points >= d.limit && u.status !== 'suspended' && { icon: Ban, label: 'Suspend', danger: true, onClick: () => setSus(u) },
            { icon: Eraser, label: 'Clear points', onClick: () => reset.mutate({ id: u.id }) },
          ]} />],
        ]} />}</Load>
      </section>

      <Dialog open={!!v} onClose={() => setV(null)} title={removing ? 'Remove this rating?' : 'Send a notice?'}>
        {v && <div className="stack">
          <p className="muted small">{removing
            ? "The provider's average is recalculated. If the customer is at fault, the booking linked to this rating is deleted too. This cannot be undone. Whoever you choose below gets a warning and 1 point."
            : 'Sends a friendly notice that we noticed unusual rating activity. Nothing is deleted and no warning point is given. The rating stays in this list marked Warned.'}</p>
          <Field as="select" label={removing ? 'Who is at fault?' : 'Who should get the notice?'} value={fault} onChange={(e) => setFault(e.target.value)}>
            <option value="customer">Customer only (fake or abusive rating)</option>
            <option value="provider">Provider only (provider rated themselves)</option>
            <option value="both">Both (they worked together)</option>
          </Field>
          <div className="dlg__actions">
            {removing
              ? <Button variant="danger" loading={rm.isPending} onClick={() => rm.mutate({ id: v.id, fault }, { onSuccess: () => setV(null) })}>Remove and add point</Button>
              : <Button loading={warn.isPending} onClick={() => warn.mutate({ id: v.id, fault }, { onSuccess: () => setV(null) })}>Send notice</Button>}
            <Button variant="quiet" onClick={() => setV(null)}>Cancel</Button>
          </div>
        </div>}
      </Dialog>

      <Confirm open={!!sus} title={`Suspend ${sus?.first_name} ${sus?.last_name}?`} confirmLabel="Suspend" danger busy={suspend.isPending} onClose={() => setSus(null)} onConfirm={() => suspend.mutate({ id: sus.id }, { onSuccess: () => setSus(null) })}>They are signed out immediately and an email is sent. You can lift the suspension later from Providers or Customers.</Confirm>
    </>
  );
}