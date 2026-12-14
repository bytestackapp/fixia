import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, ClipboardList, FileText, Trash2, ChevronRight } from 'lucide-react';
import { call } from '../lib/api.js';
import { toast } from '../lib/toast.jsx';
import { ago } from '../lib/format.js';
import Dialog, { Confirm } from './ui/Dialog.jsx';
import Button from './ui/Button.jsx';
import Field from './ui/Field.jsx';
import { Menu } from '../pages/admin/kit.jsx';
import { DEMO, DEMO_MSG } from '../lib/demo.js';

/* b = { providerId } (customer opens from a provider page) | { bookingId } | { convId }, plus with: { name } */
export default function ChatDialog({ b, onClose }) {
  const qc = useQueryClient();
  const key = b ? (b.convId || b.providerId || b.bookingId) : null;
  const { data, error } = useQuery({
    queryKey: ['chat', key],
    queryFn: () => call('chat.list', { id: b.convId, providerId: b.providerId, bookingId: b.bookingId }),
    enabled: !!b, staleTime: 0, refetchInterval: b ? 8000 : false,
  });
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [dlg, setDlg] = useState(null), [form, setForm] = useState({ listing: '', job: '' }), [quoting, setQuoting] = useState('');
  const box = useRef(null);
  const n = data?.items.length || 0;

  useEffect(() => { setText(''); setDlg(null); }, [key]);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [n, key]);
  useEffect(() => {
    qc.invalidateQueries({ queryKey: ['counts'] });
    qc.invalidateQueries({ queryKey: ['inbox'] });
  }, [n]);   // eslint-disable-line

  const refresh = () => Promise.all(['chat', 'bookings', 'provider', 'counts', 'inbox', 'notifications'].map((k) => qc.invalidateQueries({ queryKey: [k] })));

  async function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !data) return;
    setText('');
    qc.setQueryData(['chat', key], (d) => d && { ...d, items: [...d.items, { id: `tmp-${Date.now()}`, mine: true, body, listingId: null, listingTitle: null, listingPrice: null, createdAt: new Date().toISOString() }] });
    try { await call('chat.send', { id: data.id, body }); await refresh(); }
    catch (err) { toast(err.message, 'error'); setText((t) => t || body); await qc.invalidateQueries({ queryKey: ['chat', key] }); }
  }

  async function quote(listingId) {
    setBusy(true); setQuoting(listingId);
    try { await call('chat.send', { id: data.id, listingId }); await refresh(); setDlg(null); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false); setQuoting('');
  }

  function openBook() {
    if (DEMO) return toast(DEMO_MSG, 'info');
    if (!data.listings.length) return toast('This provider has no services to book yet.', 'error');
    const lastQuote = [...data.items].reverse().find((m) => m.listingId && data.listings.some((l) => l.id === m.listingId));
    const l = data.listings.find((x) => x.id === lastQuote?.listingId) || data.listings[0];
    setForm({ listing: l.id, job: `${l.title}${l.priceLabel ? ` - ${l.priceLabel}` : ''}`.slice(0, 100) });
    setDlg('book');
  }

  async function book() {
    const t = form.job.trim();
    if (!form.listing) return toast('Choose a service.', 'error');
    if (t.length < 10 || t.length > 100) return toast('Describe the job in 10–100 characters.', 'error');
    setBusy(true);
    try {
      await call('bookings.create', { providerId: data.providerId, listingId: form.listing, message: t });
      toast('Booking sent. Track it under Bookings.');
      setDlg(null); await refresh();
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    try { await call('chat.clear', { id: data.id }); toast('Chat deleted.'); setDlg(null); await refresh(); onClose(); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  const name = data?.withName || b?.with?.name || '';
  const head = (
    <div className="chathead">
      <div><h2>Message</h2><p className="small muted">{name}</p></div>
      {data && <Menu items={[
        data.isCustomer && { icon: ClipboardList, label: 'Book this provider', onClick: openBook },
        { icon: FileText, label: 'Quote service', onClick: () => setDlg('quote') },
        { icon: Trash2, label: 'Delete chat', danger: true, onClick: () => setDlg('delete') },
      ]} />}
    </div>
  );

  return (
    <>
      <Dialog open={!!b} onClose={onClose} head={head} label="Message">
        {b && (
          <>
            <div className="chat" ref={box}>
              {error && <p className="muted small chat__empty">{error.message}</p>}
              {!error && !data && <p className="muted small chat__empty" role="status">Loading messages…</p>}
              {data && !data.items.length && <p className="muted small chat__empty">No messages yet. Ask anything about the service.</p>}
              {data && data.items.map((m) => (
                <div key={m.id} className={`bubble${m.mine ? ' bubble--mine' : ''}`}>
                  {m.listingTitle && <span className="bubble__tag"><b>{m.listingTitle}</b>{m.listingPrice && <span>{m.listingPrice}</span>}</span>}
                  {m.body && m.body !== m.listingTitle && <span>{m.body}</span>}
                  <small>{ago(m.createdAt)}</small>
                </div>
              ))}
            </div>
            <form className="chat__form" onSubmit={send}>
              <input className="input" maxLength={500} placeholder="Type a message…" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
              <Button type="submit" disabled={!text.trim() || !data} aria-label="Send"><Send size={16} aria-hidden="true" /></Button>
            </form>
          </>
        )}
      </Dialog>

      <Dialog open={dlg === 'quote'} onClose={() => setDlg(null)} title="Quote service">
        <p className="muted small">Pick a service. Its title, price and details are sent in the chat.</p>
        {data?.listings.length ? (
          <ul className="sub-list">
            {data.listings.map((l) => (
              <li key={l.id}><button type="button" className="sub-card" disabled={busy} onClick={() => quote(l.id)}>
                <span><b>{l.title}</b>{l.priceLabel && <><br /><small className="muted">{l.priceLabel}</small></>}</span>{quoting === l.id ? <span className="spinner" aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
              </button></li>
            ))}
          </ul>
        ) : <p className="muted small">No services listed yet.</p>}
        <div className="dlg__actions"><Button variant="quiet" onClick={() => setDlg(null)}>Cancel</Button></div>
      </Dialog>

      <Dialog open={dlg === 'book'} onClose={() => setDlg(null)} title={`Book ${name}`}>
        <p className="muted small">Describe the job you agreed on. The provider receives this as your booking request.</p>
        <Field as="select" label="Service" value={form.listing} onChange={(e) => setForm({ ...form, listing: e.target.value })}>
          <option value="">Select…</option>{(data?.listings || []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
        </Field>
        <Field as="textarea" label="Job description" maxLength={100} hint="Up to 100 characters." value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })} />
        <div className="dlg__actions"><Button loading={busy} onClick={book}>Send booking</Button><Button variant="quiet" onClick={() => setDlg(null)}>Cancel</Button></div>
      </Dialog>

      <Confirm open={dlg === 'delete'} title="Delete this chat?" confirmLabel="Delete" danger busy={busy} onClose={() => setDlg(null)} onConfirm={remove}>
        The messages are removed from your Messages. The other person keeps their copy. You can still chat again any time.
      </Confirm>
    </>
  );
}