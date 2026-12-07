import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { call } from '../lib/api.js';
import { toast } from '../lib/toast.jsx';
import { ago } from '../lib/format.js';
import Dialog from './ui/Dialog.jsx';
import Button from './ui/Button.jsx';

function Thread({ id }) {
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['chat', id], queryFn: () => call('chat.list', { id }), staleTime: 0 });
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const [booking, setBooking] = useState(false), [job, setJob] = useState('');
  const box = useRef(null);
  const n = data?.items.length || 0;

  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [n]);
  useEffect(() => {
    qc.invalidateQueries({ queryKey: ['bookings'] });
    qc.invalidateQueries({ queryKey: ['counts'] });
    qc.invalidateQueries({ queryKey: ['inbox'] });
  }, [n]);   // eslint-disable-line

  async function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try { await call('chat.send', { id, body }); setText(''); await qc.invalidateQueries({ queryKey: ['chat', id] }); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  async function book() {
    const t = job.trim();
    if (t.length < 10 || t.length > 100) return toast('Describe the job in 10–100 characters.', 'error');
    setBusy(true);
    try {
      await call('bookings.create', { providerId: data.providerId, listingId: data.listingId, message: t });
      toast('Booking sent. Track it under Bookings.');
      setBooking(false); setJob('');
      await Promise.all(['chat', 'bookings', 'provider', 'counts', 'inbox'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  if (error) return <p className="muted">{error.message}</p>;
  if (!data) return <div className="skeleton" style={{ height: 180 }} />;
  const inquiry = data.status === 'inquiry';
  return (
    <>
      {inquiry && <p className="small muted">This is a conversation only. Nothing is booked yet.</p>}
      <div className="chat" ref={box}>
        {!data.items.length && <p className="muted small chat__empty">No messages yet. Say hello and agree on the job details.</p>}
        {data.items.map((m) => (
          <div key={m.id} className={`bubble${m.mine ? ' bubble--mine' : ''}`}>
            <span>{m.body}</span>
            <small>{ago(m.createdAt)}</small>
          </div>
        ))}
      </div>
      {inquiry && data.isUser && (
        <div className="info-box">
          <b>Agreed on the details?</b>
          {!booking ? (
            <div style={{ marginTop: 8 }}><Button size="sm" onClick={() => setBooking(true)}>Book this provider</Button></div>
          ) : (
            <div className="stack" style={{ marginTop: 8 }}>
              <textarea className="input input--area" maxLength={100} placeholder="e.g. Aircon cleaning, 1 unit 1.5HP, agreed ₱500, Quezon City" value={job} onChange={(e) => setJob(e.target.value)} />
              <span className="small muted">10–100 characters. The provider gets this as your booking request.</span>
              <div className="cluster"><Button size="sm" loading={busy} onClick={book}>Send booking</Button><Button size="sm" variant="quiet" onClick={() => setBooking(false)}>Not yet</Button></div>
            </div>
          )}
        </div>
      )}
      {data.canSend ? (
        <form className="chat__form" onSubmit={send}>
          <input className="input" maxLength={500} placeholder="Type a message…" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" loading={busy} disabled={!text.trim()} aria-label="Send"><Send size={16} aria-hidden="true" /></Button>
        </form>
      ) : <p className="small muted">This booking is closed, so you can only read the messages.</p>}
    </>
  );
}

export default function ChatDialog({ b, onClose }) {
  return (
    <Dialog open={!!b} onClose={onClose} title={`Chat with ${b?.with.name || ''}`}>
      {b && <Thread id={b.id} />}
    </Dialog>
  );
}