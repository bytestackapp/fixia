import { useRef, useState } from 'react';
import { useAct } from '../../lib/queries.js';
import { useAuth } from '../../lib/auth.jsx';
import { toast } from '../../lib/toast.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import Dialog from '../../components/ui/Dialog.jsx';

const blank = { current: '', next: '', again: '' };

export default function Security() {
  const { logout } = useAuth();
  const [f, setF] = useState(blank), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  const going = useRef(false);
  const change = useAct('password.change', { onSuccess: () => { setF(blank); setDone(true); } });

  function submit(e) {
    e.preventDefault();
    if (f.next.length < 8) return toast('New password needs at least 8 characters.', 'error');
    if (f.next !== f.again) return toast('The new passwords do not match.', 'error');
    change.mutate({ current: f.current, next: f.next });
  }

  // signing out clears the saved session on the server, so every other device is signed out too
  async function finish() {
    if (going.current) return;
    going.current = true; setBusy(true);
    await logout('password');
  }

  return (
    <>
      <form className="form" onSubmit={submit} noValidate>
        <h2>Change password</h2>
        <p className="muted small">Use at least 8 characters. Pick something you don't use anywhere else.</p>
        <Field label="Current password" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        <Field label="New password" type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        <Field label="Repeat new password" type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} />
        <div><Button type="submit" loading={change.isPending}>Update password</Button></div>
      </form>

      <Dialog open={done} onClose={finish} title="Password updated">
        <p>Your password was changed. To apply it, you need to sign out now. This also signs out all your saved sessions on other devices. Sign in again with your new password.</p>
        <div className="dlg__actions"><Button loading={busy} onClick={finish}>Got it</Button></div>
      </Dialog>
    </>
  );
}