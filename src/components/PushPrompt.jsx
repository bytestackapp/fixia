import { useState } from 'react';
import { Bell } from 'lucide-react';
import { enablePush, pushState } from '../lib/push.js';
import { toast } from '../lib/toast.jsx';
import Button from './ui/Button.jsx';

const KEY = 'fixia.pushAsked';
const asked = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };

/* Asks once, with a tap, to turn on notifications. Hidden where notifications are not supported. */
export default function PushPrompt() {
  const [show, setShow] = useState(() => pushState() === 'default' && !asked());
  if (!show) return null;
  const done = () => { try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } setShow(false); };
  async function turnOn() {
    const r = await enablePush({ ask: true }).catch(() => 'denied');
    done();
    if (r === 'granted') toast('Notifications are on.');
    else toast('Notifications were not turned on.', 'info');
  }
  return (
    <div className="banner banner--warn" style={{ marginBottom: 'var(--s4)' }}>
      <h3><Bell size={16} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> Turn on notifications</h3>
      <p className="small">Get an alert on your phone when you receive a booking, a message or an update.</p>
      <div className="cluster"><Button size="sm" onClick={turnOn}>Turn on</Button><Button size="sm" variant="quiet" onClick={done}>Not now</Button></div>
    </div>
  );
}