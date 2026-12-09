import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, Check, X, Trash2, RotateCcw, Download } from 'lucide-react';
import { useAdm, useDo, Load, Head, Table, Menu, Prompt, Detail } from './kit.jsx';
import Dialog, { Confirm } from '../../components/ui/Dialog.jsx';
import Button from '../../components/ui/Button.jsx';
import { Tabs } from '../../components/ui/Kit.jsx';
import { admin } from '../../lib/api.js';
import { toast } from '../../lib/toast.jsx';
import { fdate } from '../../lib/format.js';

export default function Prereg() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('pending'), [view, setView] = useState(null), [ask, setAsk] = useState(null), [busy, setBusy] = useState(false), [exp, setExp] = useState(false);
  const list = useAdm('prereg.list', { status: tab });
  const approve = useDo('prereg.approve', 'Pre-approved. The ID photo was deleted.'), reject = useDo('prereg.reject', 'Rejected'), drop = useDo('prereg.discard', 'Deleted'), retry = useDo('prereg.retry', 'Moved back to Ready');
  const c = list.data?.counts || {};
  const close = () => setAsk(null);

  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  async function exportXls() {
    setExp(true);
    try {
      const d = await admin('prereg.list', {});
      const head = ['Signed up', 'Status', 'Type', 'First name', 'Last name', 'Email', 'Email domain', 'Phone', 'Username', 'Business name', 'Address', 'ID type', 'Invited by', 'Invited by code', 'Own invite code'];
      const rows = d.items.map((r) => [fdate(r.created_at), r.status, r.role === 'provider' ? 'Provider' : 'Customer', r.first_name, r.last_name, r.email, r.email.split('@')[1] || '', `="${r.phone}"`, r.username, r.data?.bizName || '', [r.data?.streetAddr, r.data?.brgyName, r.data?.cityName, r.data?.provName].filter(Boolean).join(', '), r.data?.idType || '', r.referrer || '', r.referred_by || '', r.referral_code]);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map((x) => x.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = `fixia-preregistrations-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { toast(e.message, 'error'); }
    setExp(false);
  }
  const exportBtn = <Button variant="secondary" loading={exp} onClick={exportXls}><Download size={14} aria-hidden="true" /> Export to Excel</Button>;

  async function launch() {
    close(); setBusy(true);
    let total = 0, bad = [];
    try {
      for (let i = 0; i < 300; i++) {
        const r = await admin('prereg.activate', {});
        total += r.activated; bad = bad.concat(r.failed);
        if (r.remaining <= 0 || (!r.activated && !r.failed.length)) break;
        toast(`Activated ${total}. ${r.remaining} left…`, 'info');
      }
      toast(bad.length ? `Activated ${total}. ${bad.length} failed. First error: ${bad[0]}` : `Done. ${total} accounts activated.`, bad.length ? 'error' : 'ok');
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false); qc.invalidateQueries({ queryKey: ['adm'] });
  }

  return (
    <>
      <Head title="Pre-registrations" sub="Providers: check the ID, then pre-approve (the ID photo is deleted). Customers go straight to Ready. On launch day, activate everyone in Ready." />
      <Tabs items={[['pending', 'To review', c.pending], ['approved', 'Ready', c.approved], ['activated', 'Activated', c.activated], ['failed', 'Failed', c.failed]]} value={tab} onChange={setTab} />
      {tab === 'approved' ? (
        <div className="banner banner--warn" style={{ marginBottom: 'var(--s4)' }}>
          <h3>Launch day</h3>
          <p className="small">Creates the real accounts for everyone in Ready ({c.approved || 0}) and starts their VIP period today. Turn off pre-registration in Settings first.</p>
          <div className="cluster"><Button disabled={!c.approved} loading={busy} onClick={() => setAsk({ k: 'launch' })}>Activate all</Button>{exportBtn}</div>
        </div>
      ) : <div style={{ marginBottom: 'var(--s4)' }}>{exportBtn}</div>}
      <Load q={list}>{(d) => (
        <Table empty="Nothing here." rows={d.items} cols={[
          ['Person', (r) => <><b>{r.first_name} {r.last_name}</b><br /><span className="muted">{r.role === 'provider' ? r.data?.bizName : 'Customer'} · @{r.username}</span></>],
          ['Contact', (r) => <>{r.email}<br />{r.phone}</>],
          ['Invited by', (r) => r.referrer || '—'],
          ['Signed up', (r) => fdate(r.created_at)],
          ['', (r) => <Menu items={[
            { icon: Eye, label: 'Review details', onClick: () => setView(r) },
            r.status === 'pending' && { icon: Check, label: 'Pre-approve', onClick: () => setAsk({ k: 'approve', r }) },
            r.status === 'pending' && { icon: X, label: 'Reject', danger: true, onClick: () => setAsk({ k: 'reject', r }) },
            r.status === 'failed' && { icon: RotateCcw, label: 'Retry', onClick: () => retry.mutate({ id: r.id }) },
            r.status !== 'activated' && r.status !== 'pending' && { icon: Trash2, label: 'Delete', danger: true, onClick: () => setAsk({ k: 'drop', r }) },
          ]} />],
        ]} />
      )}</Load>

      <Dialog open={!!view} onClose={() => setView(null)} title={view?.data?.bizName || `${view?.first_name || ''} ${view?.last_name || ''}`} wide>
        {view && <><Detail rows={[['Owner', `${view.first_name} ${view.last_name}`], ['Email', view.email], ['Phone', view.phone], ['Address', [view.data?.streetAddr, view.data?.brgyName, view.data?.cityName, view.data?.provName].filter(Boolean).join(', ')], ['ID type', view.data?.idType], ['Invited by', view.referrer], ['Error', view.data?.error]]} />
          {view.id_file_url ? <a href={view.id_file_url} target="_blank" rel="noreferrer"><img className="idphoto" src={view.id_file_url} alt="Government ID" /></a> : <p className="muted">No ID on file.</p>}
          <div className="dlg__actions"><button className="btn btn--secondary" onClick={() => setView(null)}>Close</button></div></>}
      </Dialog>

      <Confirm open={ask?.k === 'approve'} title={`Pre-approve ${ask?.r?.data?.bizName}?`} confirmLabel="Pre-approve" busy={approve.isPending} onClose={close} onConfirm={() => approve.mutate({ id: ask.r.id }, { onSuccess: close })}>The ID photo is deleted right away. The account is created on launch day.</Confirm>
      <Prompt open={ask?.k === 'reject'} title={`Reject ${ask?.r?.data?.bizName}?`} label="Reason (sent to the provider)" danger confirmLabel="Reject" busy={reject.isPending} onClose={close} onSubmit={(v) => reject.mutate({ id: ask.r.id, reason: v }, { onSuccess: close })}><p className="muted small">The ID and photo are deleted and the spot is removed.</p></Prompt>
      <Confirm open={ask?.k === 'drop'} title="Delete this pre-registration?" confirmLabel="Delete" danger busy={drop.isPending} onClose={close} onConfirm={() => drop.mutate({ id: ask.r.id }, { onSuccess: close })}>This person loses their reserved spot.</Confirm>
      <Confirm open={ask?.k === 'launch'} title={`Activate ${c.approved || 0} accounts?`} confirmLabel="Activate all" onClose={close} onConfirm={launch}>Real accounts are created, VIP starts today, and everyone gets a welcome email. Keep this page open until it finishes.</Confirm>
    </>
  );
}