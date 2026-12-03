import { useState } from 'react';
import { Plus, Pencil, Trash2, Pause, Play, RotateCcw, Download, Ban } from 'lucide-react';
import { useAdm, useDo, Load, Head, Table, IconBtn, Menu, Prompt } from './kit.jsx';
import Dialog, { Confirm } from '../../components/ui/Dialog.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { Tabs, Status } from '../../components/ui/Kit.jsx';
import { fdate } from '../../lib/format.js';
import { shrink } from '../../lib/image.js';
import { toast } from '../../lib/toast.jsx';
import Cropper from '../../components/ui/Cropper.jsx';

const blank = { type: 'inline', advertiser: '', title: '', description: '', ctaLabel: 'Learn more', linkUrl: '', bgColor: '#0F1A27', quota: 5000, notes: '', image: '' };
function exportCsv(rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Ad', 'Advertiser', 'Type', 'Batch', 'Impressions', 'Quota', 'Clicks', 'Started', 'Completed'];
  const lines = [head, ...rows.map((b) => [b.title, b.advertiser, b.kind, b.batch_number, b.impression_count, b.impression_quota, b.click_count || 0, fdate(b.started_at), b.completed_at ? fdate(b.completed_at) : ''])].map((r) => r.map(esc).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `fixia-ads-history-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click(); URL.revokeObjectURL(a.href);
}
const Meter = ({ n, of }) => <div><span className="num small">{n || 0} / {of || 5000}</span><div className="meter"><i style={{ width: `${Math.min(100, ((n || 0) / (of || 5000)) * 100)}%` }} /></div></div>;
const fstate = (p) => (p.is_elite ? ['ok', 'Elite'] : p.is_featured ? ['ok', 'Active'] : p.featured_quota > 0 && p.featured_impressions >= p.featured_quota ? ['neutral', 'Finished'] : ['warn', 'Not active']);

/* Add a provider to the featured pool by hand. The list loads only while the pop-up is open. */
function AddBody({ onClose }) {
  const q = useAdm('providers.list', { status: 'approved' });
  const add = useDo('featured.add', 'Provider added to featured');
  const [text, setText] = useState(''), [pick, setPick] = useState(null), [quota, setQuota] = useState('');
  const t = text.trim().toLowerCase();
  const hits = (q.data?.items || []).filter((p) => !p.is_featured && !p.is_elite && t.length >= 2 && [p.biz_name, p.city_name, p.user?.first_name, p.user?.last_name].join(' ').toLowerCase().includes(t)).slice(0, 8);
  return (
    <div className="stack">
      {pick ? (
        <div className="info-box"><b>{pick.biz_name}</b><div className="small muted">{[pick.city_name, pick.province_name].filter(Boolean).join(', ')}</div><button type="button" className="btn btn--quiet btn--sm" style={{ padding: 0 }} onClick={() => setPick(null)}>Change provider</button></div>
      ) : (
        <>
          <Field label="Search approved provider" placeholder="Business, name or city" value={text} onChange={(e) => setText(e.target.value)} hint={q.isLoading ? 'Loading providers…' : 'Type at least 2 letters, then tap a provider.'} />
          {hits.map((p) => <button key={p.id} type="button" className="row" style={{ padding: 'var(--s3)' }} onClick={() => setPick(p)}><span><b>{p.biz_name}</b> <span className="muted small">{[p.city_name, p.province_name].filter(Boolean).join(', ')}</span></span></button>)}
        </>
      )}
      <Field label="Number of appearances (empty = default from Settings)" type="number" min="1" value={quota} onChange={(e) => setQuota(e.target.value)} />
      <div className="dlg__actions"><Button disabled={!pick} loading={add.isPending} onClick={() => add.mutate({ id: pick.id, quota: quota || undefined }, { onSuccess: onClose })}>Add to featured</Button><Button variant="quiet" onClick={onClose}>Cancel</Button></div>
    </div>
  );
}

export default function Ads() {
  const [tab, setTab] = useState('inline'); const q = useAdm('ads.list'), rot = useAdm('rotation.stats'), hist = useAdm('ad.batches');
  const [f, setF] = useState(null), [del, setDel] = useState(null), [rerun, setRerun] = useState(null), [crop, setCrop] = useState('');
  const [addOpen, setAddOpen] = useState(false), [reF, setReF] = useState(null), [rmF, setRmF] = useState(null);
  const save = useDo('ad.save', 'Ad saved'), rm = useDo('ad.delete', 'Ad deleted'), tog = useDo('ad.toggle', 'Updated'), re = useDo('ad.rerun', 'New batch started');
  const fRe = useDo('featured.rerun', 'Featured placement restarted'), fRm = useDo('featured.remove', 'Removed from featured');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const open = (a) => setF(a ? { id: a.id, type: a.type, advertiser: a.advertiser, title: a.title, description: a.description || '', ctaLabel: a.cta_label || '', linkUrl: a.link_url || '', bgColor: a.bg_color || '#0F1A27', quota: a.impression_quota, notes: a.notes || '', image: a.image_url || '' } : { ...blank, type: tab });
  const state = (a) => (a.is_active ? ['ok', 'Running'] : a.impression_count >= a.impression_quota ? ['neutral', 'Completed'] : ['warn', 'Paused']);
  return (
    <>
      <Head title="Ads & featured" sub="Ads show to customers on the free plan only.">{(tab === 'inline' || tab === 'popup' || tab === 'featured') && <IconBtn icon={Plus} label={tab === 'featured' ? 'Add a provider' : 'Add an ad'} variant="primary" size="md" onClick={() => (tab === 'featured' ? setAddOpen(true) : open())} />}</Head>
      <Tabs items={[['inline', 'Inline ads'], ['popup', 'Pop-up ads'], ['featured', 'Featured providers'], ['history', 'History']]} value={tab} onChange={setTab} />

      {tab === 'history' ? (
        <Load q={hist}>{(d) => {
          const rows = d.items.filter((b) => d.ads.some((a) => a.id === b.ad_id)).map((b) => {
            const a = d.ads.find((x) => x.id === b.ad_id);
            return { ...b, title: a.title, advertiser: a.advertiser, kind: a.type === 'popup' ? 'Pop-up' : 'Inline', ctr: b.impression_count ? (((b.click_count || 0) / b.impression_count) * 100).toFixed(2) : '0.00' };
          });
          return (
            <>
              <div className="cluster" style={{ justifyContent: 'space-between', marginBottom: 'var(--s3)' }}>
                <span className="muted small">{rows.length} completed run{rows.length === 1 ? '' : 's'}</span>
                <Button size="sm" variant="secondary" disabled={!rows.length} onClick={() => exportCsv(rows)}><Download size={14} aria-hidden="true" /> Export to Excel</Button>
              </div>
              {!rows.length ? <p className="muted">No completed ads yet. An ad appears here once it reaches its impression quota.</p> : (
                <div className="table-wrap hist-wrap">
                  <table className="table">
                    <thead><tr><th>Advertiser</th><th>Type</th><th>Batch</th><th>Impressions</th><th>Clicks</th><th>Started</th><th>Completed</th></tr></thead>
                    <tbody>{rows.map((b) => (
                      <tr key={b.id}><td><b>{b.advertiser || b.title}</b></td><td>{b.kind}</td><td className="num">#{b.batch_number}</td><td className="num">{b.impression_count} / {b.impression_quota}</td><td className="num">{b.click_count || 0}</td><td>{fdate(b.started_at)}</td><td>{b.completed_at ? fdate(b.completed_at) : '—'}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </>
          );
        }}</Load>
      ) : tab === 'featured' ? (
        <Load q={rot}>{(d) => (
          <>
            <p className="muted small" style={{ marginBottom: 'var(--s3)', maxWidth: 'none' }}>{d.active} provider{d.active === 1 ? '' : 's'} featured{d.limit ? ` (limit ${d.limit})` : ' (no limit set)'}. The Home screen shows 8 random providers from this pool at a time.</p>
            <Table empty="No featured providers." rows={d.items} cols={[
              ['Provider', (p) => <b>{p.biz_name}{p.is_elite && <span className="tag">Elite</span>}</b>],
              ['Plan', (p) => p.package_id],
              ['Rating', (p) => p.avg_rating || 0],
              ['Shown', (p) => (p.is_elite ? 'Unlimited' : <Meter n={p.featured_impressions} of={p.featured_quota} />)],
              ['State', (p) => { const [k, t] = fstate(p); return <Status kind={k}>{t}</Status>; }],
              ['', (p) => !p.is_elite && <Menu items={[
                { icon: RotateCcw, label: 'Re-run', onClick: () => setReF(p) },
                p.is_featured && { icon: Ban, label: 'Remove', danger: true, onClick: () => setRmF(p) },
              ]} />],
            ]} />
          </>
        )}</Load>
      ) : (
        <Load q={q}>{(d) => <Table empty="No ads of this type yet." rows={d.items.filter((a) => a.type === tab)} cols={[
          ['Ad', (a) => <><b>{a.title}</b><br /><span className="muted">{a.advertiser}</span></>], ['Impressions', (a) => <Meter n={a.impression_count} of={a.impression_quota} />], ['Clicks', (a) => a.click_count || 0],
          ['State', (a) => <Status kind={state(a)[0]}>{state(a)[1]}</Status>],
          ['', (a) => <Menu items={[
            { icon: Pencil, label: 'Edit', onClick: () => open(a) },
            state(a)[1] === 'Completed' ? { icon: RotateCcw, label: 'Re-run', onClick: () => setRerun(a) } : { icon: a.is_active ? Pause : Play, label: a.is_active ? 'Pause' : 'Resume', onClick: () => tog.mutate({ id: a.id, active: !a.is_active }) },
            { icon: Trash2, label: 'Delete', danger: true, onClick: () => setDel(a) },
          ]} />]]} />}</Load>
      )}

      <Dialog open={!!f} onClose={() => setF(null)} title={f?.id ? 'Edit ad' : 'New ad'} wide>
        {f && <div className="stack">
          <div className="two"><Field as="select" label="Type" value={f.type} onChange={set('type')}><option value="inline">Inline (between rows)</option><option value="popup">Pop-up</option></Field><Field label="Impression quota" type="number" min="1" value={f.quota} onChange={set('quota')} /></div>
          <div className="two"><Field label="Advertiser" value={f.advertiser} onChange={set('advertiser')} /><Field label="Title" value={f.title} onChange={set('title')} /></div>
          <Field label="Text (optional)" value={f.description} onChange={set('description')} />
          <div className="two"><Field label="Button label" value={f.ctaLabel} onChange={set('ctaLabel')} /><Field label="Link URL" type="url" value={f.linkUrl} onChange={set('linkUrl')} /></div>
          <div className="stack">
            <span className="field__label">Image (optional): square for inline ads, wide for pop-ups</span>
            {f.image && <img src={f.image} alt="Ad preview" style={{ maxHeight: 140, objectFit: 'contain', border: '1px solid var(--line)', borderRadius: 10 }} />}
            <div className="cluster">
              <label className="btn btn--secondary btn--sm">{f.image ? 'Change image' : 'Choose image'}<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { try { setCrop(await shrink(e.target.files[0], { max: 1600 })); } catch (err) { toast(err.message, 'error'); } e.target.value = ''; }} /></label>
              {f.image && <button type="button" className="btn btn--quiet btn--sm" onClick={() => setF({ ...f, image: '' })}>Remove image</button>}
            </div>
          </div>
          <Field as="textarea" label="Internal notes (not shown)" value={f.notes} onChange={set('notes')} />
          <div className="dlg__actions"><Button loading={save.isPending} onClick={() => save.mutate({ ...f, quota: +f.quota }, { onSuccess: () => setF(null) })}>Save ad</Button><Button variant="quiet" onClick={() => setF(null)}>Cancel</Button></div>
        </div>}
      </Dialog>
      <Cropper open={!!crop} src={crop} aspect={f?.type === 'inline' ? 1 : 19 / 11} onClose={() => setCrop('')} onDone={(img) => { setF((x) => ({ ...x, image: img })); setCrop(''); }} />
      <Prompt open={!!rerun} title={`Re-run ${rerun?.advertiser || rerun?.title}`} label="New impression quota" type="number" min="1" placeholder={String(rerun?.impression_quota || 5000)} confirmLabel="Start new batch" busy={re.isPending} onClose={() => setRerun(null)} onSubmit={(v) => re.mutate({ id: rerun.id, quota: v || rerun.impression_quota }, { onSuccess: () => setRerun(null) })}><p className="muted small">Counts reset to zero. The finished batch is kept in history.</p></Prompt>
      <Confirm open={!!del} title={`Delete “${del?.title}”?`} confirmLabel="Delete" danger busy={rm.isPending} onClose={() => setDel(null)} onConfirm={() => rm.mutate({ id: del.id }, { onSuccess: () => setDel(null) })} />

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add featured provider" wide>{addOpen && <AddBody onClose={() => setAddOpen(false)} />}</Dialog>
      <Prompt open={!!reF} title={`Re-run ${reF?.biz_name || ''}`} label="Number of appearances (empty = default from Settings)" type="number" min="1" confirmLabel="Start again" busy={fRe.isPending} onClose={() => setReF(null)} onSubmit={(v) => fRe.mutate({ id: reF.id, quota: v || undefined }, { onSuccess: () => setReF(null) })}><p className="muted small">The appearance count restarts from zero.</p></Prompt>
      <Confirm open={!!rmF} title={`Remove ${rmF?.biz_name || ''} from featured?`} confirmLabel="Remove" danger busy={fRm.isPending} onClose={() => setRmF(null)} onConfirm={() => fRm.mutate({ id: rmF.id }, { onSuccess: () => setRmF(null) })}>They leave the featured pool right away. Their plan is not changed.</Confirm>
    </>
  );
}