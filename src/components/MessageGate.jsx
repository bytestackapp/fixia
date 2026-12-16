import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { call } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import Dialog from './ui/Dialog.jsx';
import Button from './ui/Button.jsx';

/* Messages from the Fixia team (warnings, announcements) appear once and must be read. */
export default function MessageGate() {
  const { user, logout } = useAuth(); const qc = useQueryClient(); const nav = useNavigate(); const [busy, setBusy] = useState(false);
  const { data } = useQuery({ queryKey: ['messages'], queryFn: () => call('messages.pending'), refetchInterval: 120_000, refetchOnWindowFocus: true });
  const m = data?.items?.[0];
  // an approved provider is sent straight to the Services tab
  const goServices = user.role === 'provider' && m?.type === 'welcome';
  async function ack() {
    setBusy(true);
    try {
      const r = await call('messages.ack', { id: m.id });
      if (r.signOut) return logout();
      await qc.invalidateQueries({ queryKey: ['messages'] });
      if (goServices) {
        qc.invalidateQueries({ queryKey: ['profile'] });
        qc.invalidateQueries({ queryKey: ['listings'] });
        nav('/profile?tab=services');
      }
    } catch { /* try again */ }
    setBusy(false);
  }
  return (
    <Dialog open={!!m} onClose={() => {}} title={m?.title || ''} label="Message from Fixia" noSwipe>
      {m && <>
        <p style={{ whiteSpace: 'pre-wrap' }}>{m.body}</p>
        <div className="dlg__actions"><Button loading={busy} onClick={ack}>{goServices ? 'Add services' : 'Got it'}</Button>{data.items.length > 1 && <span className="small muted">{data.items.length - 1} more after this</span>}</div>
      </>}
    </Dialog>
  );
}