import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, Phone, MessageSquare, MessageCircle, Check, TriangleAlert, X } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { useBookings, useCounts, useAct } from '../lib/queries.js';
import { bumpAd } from '../lib/ads.jsx';
import { toast } from '../lib/toast.jsx';
import Avatar from '../components/Avatar.jsx';
import ChatDialog from '../components/ChatDialog.jsx';
import Button from '../components/ui/Button.jsx';
import Dialog, { Confirm } from '../components/ui/Dialog.jsx';
import { Tabs, Status, StarPicker } from '../components/ui/Kit.jsx';
import { RowsSkeleton, ErrorState, Empty } from '../components/States.jsx';

const LABEL = { pending: ['Pending', 'warn'], active: ['Active', 'ok'], done: ['Marked done', 'signal'], completed: ['Completed', 'ok'], cancelled: ['Cancelled', 'neutral'], disputed: ['Disputed', 'danger'] };
const TABS = [['all', 'All'], ['pending', 'Pending'], ['active', 'Active'], ['done', 'Done'], ['completed', 'Completed']];
const LIMIT_MSG = 'Limit reached. Please finish your active bookings first or upgrade your plan.';
const short = (t) => (t.length > 100 ? `${t.slice(0, 100).trimEnd()}…` : t);

export default function Bookings() {
  const { user } = useAuth(); const isPro = user.role === 'provider';
  const { data, error, isLoading, refetch } = useBookings();
  const counts = useCounts().data?.unread || 0;
  const [tab, setTab] = useState('all'), [ask, setAsk] = useState(null), [rate, setRate] = useState(null), [contact, setContact] = useState(null), [chat, setChat] = useState(null);
  const full = isPro && data?.limit < 999 && data?.active >= data?.limit;
  const base = { invalidate: ['bookings', 'counts', 'notifications', 'provider'], onSuccess: () => { setAsk(null); setRate(null); } };
  const cancel = useAct(isPro ? 'bookings.providerCancel' : 'bookings.cancel', { ...base, ok: isPro ? 'Booking closed.' : 'Booking cancelled.' });
  const accept = useAct('bookings.accept', { ...base, ok: 'Booking accepted.' });
  const done = useAct('bookings.done', { ...base, ok: 'Job marked as done.' });
  const dispute = useAct('bookings.dispute', { ...base, ok: 'Job disputed.' });
  const complete = useAct('bookings.complete', { ...base, ok: 'Thank you! Booking completed.', onSuccess: () => { base.onSuccess(); bumpAd(); } });

  const list = (data?.items || [])
    .filter((b) => tab === 'all' || b.status === tab)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return (
    <>
      <header className="page-head"><h1>{isPro ? 'Jobs' : 'Bookings'}</h1>
        <p>{isPro ? 'Track your service progress.' : 'Track your service requests.'} <Link to="/notifications">Updates{counts ? ` (${counts} new)` : ''}</Link></p></header>
      <Tabs items={TABS} value={tab} onChange={setTab} label="Filter by status" />
      {isLoading ? <RowsSkeleton rows={3} variant="booking" /> : error ? <ErrorState error={error} retry={refetch} /> : !list.length ? (
        <Empty title={tab === 'all' ? 'No bookings yet' : 'Nothing here'} action={!isPro && tab === 'all' && <Link className="btn btn--secondary btn--sm" to="/browse">Find a provider</Link>}>
          {isPro ? 'New requests from customers appear here.' : 'Open a provider and tap Book to start.'}
        </Empty>
      ) : (
        <ul className="rows rows--even">
          {list.map((b) => {
            const [text, kind] = LABEL[b.status] || [b.status, 'neutral'];
            const open = ['pending', 'active'].includes(b.status);
            const items = [
              ['pending', 'active', 'done'].includes(b.status) && { icon: MessageCircle, label: 'Message', badge: b.chatUnread, onClick: () => setChat(b) },
              b.with.phone && { icon: Phone, label: 'Contact', onClick: () => setContact(b) },
              isPro && b.status === 'pending' && { icon: Check, label: 'Accept', muted: full, onClick: () => (full ? toast(LIMIT_MSG, 'error') : accept.mutate({ id: b.id })) },
              isPro && b.status === 'active' && { icon: Check, label: 'Job done', onClick: () => setAsk({ kind: 'done', b }) },
              !isPro && b.status === 'done' && { icon: Check, label: 'Confirm', onClick: () => setRate(b) },
              !isPro && b.status === 'completed' && !b.rating && { icon: Star, label: 'Leave a rating', onClick: () => setRate(b) },
              !isPro && b.status === 'done' && { icon: TriangleAlert, label: 'Dispute', danger: true, onClick: () => setAsk({ kind: 'dispute', b }) },
              open && { icon: X, label: isPro && b.status === 'pending' ? 'Reject' : 'Cancel', danger: true, onClick: () => setAsk({ kind: 'cancel', b }) },
            ];
            return (
              <li key={b.id} className="row booking">
                <div className="booking__top">
                  <Avatar name={b.with.name} url={b.with.avatarUrl} size={40} />
                  <div className="prow__main">
                    {b.with.id ? <Link to={`/p/${b.with.id}`} className="prow__name" style={{ textDecoration: 'none' }}>{b.with.name}</Link> : <span className="prow__name">{b.with.name}</span>}
                    {b.service && <span className="prow__services">{b.service}</span>}
                    {b.with.location && <span className="prow__where">{b.with.location}</span>}
                  </div>
                  <div className="booking__state">
                    <Status kind={kind}>{text}</Status>
                    {b.rating && <span className="stars" role="img" aria-label={`Rated ${b.rating.stars} out of 5`}>{Array.from({ length: 5 }, (_, k) => <Star key={k} size={14} fill={k < b.rating.stars ? 'currentColor' : 'none'} strokeWidth={k < b.rating.stars ? 0 : 1.5} />)}</span>}
                  </div>
                </div>
                <p className="booking__note">{short(b.message || 'No job details.')}</p>
                <div className="booking__foot">{items.filter(Boolean).map(({ icon: Icon, label, onClick, danger, muted, badge }) => <Button key={label} size="sm" variant={danger ? 'danger' : 'secondary'} aria-disabled={muted || undefined} style={muted ? { opacity: 0.55 } : undefined} onClick={onClick}><Icon size={14} aria-hidden="true" />{label}{badge && <span className="dot" style={{ marginTop: 0 }} aria-label="New messages" />}</Button>)}</div>
              </li>
            );
          })}
        </ul>
      )}

      <ChatDialog b={chat} onClose={() => setChat(null)} />

      <Dialog open={!!contact} onClose={() => setContact(null)} title="Contact">
        {contact && (
          <>
            <p className="muted small">{isPro ? 'Customer' : 'Provider'}: <b>{contact.with.name}</b></p>
            <div className="info-box"><div className="info-row"><span>Mobile number</span><b className="num">{contact.with.phone}</b></div></div>
            <div className="dlg__actions">
              <a className="btn btn--primary" href={`tel:${contact.with.phone}`}><Phone size={16} aria-hidden="true" /> Call</a>
              <a className="btn btn--secondary" href={`sms:${contact.with.phone}`}><MessageSquare size={16} aria-hidden="true" /> Message</a>
              <Button variant="quiet" onClick={() => setContact(null)}>Cancel</Button>
            </div>
          </>
        )}
      </Dialog>

      <Confirm open={ask?.kind === 'cancel'} title={isPro && ask?.b.status === 'pending' ? 'Reject this booking?' : 'Cancel this booking?'} confirmLabel={isPro && ask?.b.status === 'pending' ? 'Yes, reject' : 'Yes, cancel'} danger busy={cancel.isPending} onClose={() => setAsk(null)} onConfirm={() => cancel.mutate({ id: ask.b.id })}>The other person will be notified.</Confirm>
      <Confirm open={ask?.kind === 'done'} title="Mark this job as done?" confirmLabel="Job done" busy={done.isPending} onClose={() => setAsk(null)} onConfirm={() => done.mutate({ id: ask.b.id })}>The customer is asked to confirm and rate. Only do this when the work is finished.</Confirm>
      <Confirm open={ask?.kind === 'dispute'} title="Dispute this job?" confirmLabel="Dispute" danger busy={dispute.isPending} onClose={() => setAsk(null)} onConfirm={() => dispute.mutate({ id: ask.b.id })}>This closes the booking as disputed. Talk to the provider to sort it out, then book again if needed.</Confirm>
      <RateDialog b={rate} user={user} busy={complete.isPending} onClose={() => setRate(null)} onSubmit={(p) => complete.mutate({ id: rate.id, ...p })} />
    </>
  );
}

function RateDialog({ b, user, busy, onClose, onSubmit }) {
  const [stars, setStars] = useState(0), [comment, setComment] = useState(''), [anon, setAnon] = useState(false);
  const mask = (s) => `${s.slice(0, 3)}***`;
  return (
    <Dialog open={!!b} onClose={onClose} title={`Rate ${b?.with.name || ''}`}>
      <p className="muted small">{b?.status === 'done' ? 'Confirming means the work was completed to your satisfaction.' : 'Share how it went.'}</p>
      <StarPicker value={stars} onChange={setStars} />
      <label className="field"><span className="field__label">Comment (optional)</span><textarea className="input input--area" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /><span>Hide my name <small className="muted">— shown as {anon ? `${mask(user.firstName)} ${mask(user.lastName)}` : `${user.firstName} ${user.lastName}`}</small></span></label>
      <div className="dlg__actions"><Button loading={busy} onClick={() => onSubmit({ stars, comment, anonymous: anon })}>{b?.status === 'done' ? 'Confirm job' : 'Submit rating'}</Button><Button variant="quiet" onClick={onClose}>Cancel</Button></div>
    </Dialog>
  );
}