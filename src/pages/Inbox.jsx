import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, CheckCheck } from 'lucide-react';
import { call } from '../lib/api.js';
import { useAct } from '../lib/queries.js';
import { toast } from '../lib/toast.jsx';
import { ago } from '../lib/format.js';
import Avatar from '../components/Avatar.jsx';
import ChatDialog from '../components/ChatDialog.jsx';
import Button from '../components/ui/Button.jsx';
import { Confirm } from '../components/ui/Dialog.jsx';
import { RowsSkeleton, ErrorState, Empty } from '../components/States.jsx';
import SwipeRow from '../components/SwipeRow.jsx';

export default function Inbox() {
  const qc = useQueryClient();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['inbox'], queryFn: () => call('chat.inbox') });
  const [chat, setChat] = useState(null), [ask, setAsk] = useState(null);   // ask = { kind: 'all' }
  const inv = { invalidate: ['inbox', 'counts'] };
  const readAll = useAct('chat.readAll', { ...inv, ok: 'All messages marked as read.' });
  const clearAll = useAct('chat.clearAll', { ...inv, ok: 'All chats deleted.', onSuccess: () => setAsk(null) });
  const items = data?.items || [];

  async function removeChat(m) {
    try { await call('chat.clear', { id: m.id }); }
    catch (e) { toast(e.message, 'error'); throw e; }
  }
  function removed(m) {
    qc.setQueryData(['inbox'], (d) => d && { ...d, items: d.items.filter((x) => x.id !== m.id) });
    qc.invalidateQueries({ queryKey: ['inbox'] });
    qc.invalidateQueries({ queryKey: ['counts'] });
  }

  return (
    <>
      <header className="page-head"><h1>Messages</h1><p>Your conversations with providers and customers. Swipe a chat far to the left to delete it.</p></header>
      {items.length > 0 && (
        <div className="cluster" style={{ marginBottom: 'var(--s4)' }}>
          <Button size="sm" variant="secondary" loading={readAll.isPending} disabled={!items.some((m) => m.unread)} onClick={() => readAll.mutate({})}>{!readAll.isPending && <CheckCheck size={14} aria-hidden="true" />} Read all</Button>
          <Button size="sm" variant="danger" onClick={() => setAsk({ kind: 'all' })}><Trash2 size={14} aria-hidden="true" /> Delete all</Button>
        </div>
      )}
      {isLoading ? <RowsSkeleton rows={4} variant="notif" /> : error ? <ErrorState error={error} retry={refetch} /> : !items.length ? (
        <Empty title="No messages yet">Open a booking and tap Message to write to the other person.</Empty>
      ) : (
        <ul className="rows">
          {items.map((m) => (
            <li key={m.id}>
              <SwipeRow label={`Delete chat with ${m.name}`} onDelete={() => removeChat(m)} onRemoved={() => removed(m)}>
                <button className={`notif${m.unread ? ' notif--unread' : ''}`} onClick={() => setChat({ convId: m.id, with: { name: m.name } })}>
                  <Avatar name={m.name} url={m.avatarUrl} size={40} />
                  <span className="notif__body">
                    <span className="notif__title">{m.name}</span>
                    <span className="notif__sub">{m.mine ? 'You: ' : ''}{m.preview}</span>
                    <span className="notif__time">{ago(m.at)}</span>
                  </span>
                  {m.unread && <span className="dot" aria-label="New" />}
                </button>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      <ChatDialog b={chat} onClose={() => { setChat(null); refetch(); }} />

      <Confirm open={ask?.kind === 'all'} title="Delete all chats?" confirmLabel="Delete all" danger busy={clearAll.isPending} onClose={() => setAsk(null)} onConfirm={() => clearAll.mutate({})}>
        All your chats are removed from your Messages. The other people keep their copies.
      </Confirm>
    </>
  );
}