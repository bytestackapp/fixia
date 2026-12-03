import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { useAdm, useDo, Load, Head, Table, Menu, Prompt } from './kit.jsx';
import { Confirm } from '../../components/ui/Dialog.jsx';
import { Tabs, Status } from '../../components/ui/Kit.jsx';
import { fdate, peso } from '../../lib/format.js';

export default function Boosts() {
  const [tab, setTab] = useState('pending'); const q = useAdm('boosts.list', { history: tab === 'history' });
  const [ok, setOk] = useState(null), [no, setNo] = useState(null);
  const approve = useDo('boost.approve', 'Boost approved'), reject = useDo('boost.reject', 'Boost rejected');
  return (
    <>
      <Head title="Featured boosts" sub="Check the payment reference in GCash, Maya or your bank before approving." />
      <Tabs items={[['pending', 'Pending'], ['history', 'History']]} value={tab} onChange={setTab} />
      <Load q={q}>{(d) => (
        <Table empty="Nothing here." rows={d.items} cols={[
          ['Provider', (r) => <b>{r.provider_name}</b>],
          ['Payment', (r) => <><span style={{ textTransform: 'capitalize' }}>{r.method || '—'}</span> · <b className="num">{peso(r.amount)}</b></>],
          ['Reference', (r) => <span style={{ wordBreak: 'break-all' }}>{r.reference || '—'}</span>],
          [tab === 'history' ? 'Result' : 'Submitted', (r) => tab === 'history' ? <><Status kind={r.status === 'approved' ? 'ok' : 'danger'}>{r.status}</Status><br /><span className="muted">{fdate(r.reviewed_at)}</span></> : fdate(r.created_at)],
          ...(tab === 'pending' ? [['', (r) => <Menu items={[
            { icon: Check, label: 'Approve', onClick: () => setOk(r) },
            { icon: X, label: 'Reject', danger: true, onClick: () => setNo(r) },
          ]} />]] : []),
        ]} />
      )}</Load>
      <Confirm open={!!ok} title="Approve this boost?" confirmLabel="Approve" busy={approve.isPending} onClose={() => setOk(null)} onConfirm={() => approve.mutate({ id: ok.id }, { onSuccess: () => setOk(null) })}>The provider is featured again right away, and is notified.</Confirm>
      <Prompt open={!!no} title="Reject this boost" label="Reason (optional, sent to the provider)" danger confirmLabel="Reject" busy={reject.isPending} onClose={() => setNo(null)} onSubmit={(v) => reject.mutate({ id: no.id, reason: v }, { onSuccess: () => setNo(null) })} />
    </>
  );
}