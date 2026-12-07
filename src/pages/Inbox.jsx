import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { call } from '../lib/api.js';
import { ago } from '../lib/format.js';
import Avatar from '../components/Avatar.jsx';
import ChatDialog from '../components/ChatDialog.jsx';
import { RowsSkeleton, ErrorState, Empty } from '../components/States.jsx';

export default function Inbox() {
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['inbox'], queryFn: () => call('chat.inbox') });
  const [chat, setChat] = useState(null);
  return (
    <>
      <header className="page-head"><h1>Messages</h1><p>Questions and booking chats.</p></header>
      {isLoading ? <RowsSkeleton rows={4} variant="notif" /> : error ? <ErrorState error={error} retry={refetch} /> : !data.items.length ? (
        <Empty title="No messages yet">Open a booking and tap Message to write to the other person.</Empty>
      ) : (
        <ul className="rows">
          {data.items.map((m) => (
            <li key={m.id}>
              <button className={`notif${m.unread ? ' notif--unread' : ''}`} onClick={() => setChat({ id: m.id, with: { name: m.name } })}>
                <Avatar name={m.name} url={m.avatarUrl} size={40} />
                <span className="notif__body">
                  <span className="notif__title">{m.name}{m.status === 'inquiry' && <span className="tag">Inquiry</span>}</span>
                  <span className="notif__sub">{m.mine ? 'You: ' : ''}{m.preview}</span>
                  <span className="notif__time">{ago(m.at)}</span>
                </span>
                {m.unread && <span className="dot" aria-label="New" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ChatDialog b={chat} onClose={() => { setChat(null); refetch(); }} />
    </>
  );
}