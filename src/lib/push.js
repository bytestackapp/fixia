import { call } from './api.js';
import { toast } from './toast.jsx';

const NATIVE = !!import.meta.env.VITE_NATIVE;
const webOk = () => !NATIVE && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
export const pushState = () => (NATIVE ? 'default' : !webOk() ? 'unsupported' : Notification.permission);

const key = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };

/* Android app: Firebase push. Creates a high-importance channel (banner + sound + vibration). */
async function enableNative({ ask }) {
  const { PushNotifications } = await import('@capacitor/push-notifications');
  let p = await PushNotifications.checkPermissions();
  if (p.receive === 'prompt' && ask) p = await PushNotifications.requestPermissions();
  if (p.receive !== 'granted') return p.receive === 'prompt' ? 'default' : 'denied';
  await PushNotifications.createChannel({ id: 'fixia', name: 'Fixia', description: 'Bookings, messages and updates', importance: 5, visibility: 1, vibration: true, lights: true });
  await PushNotifications.removeAllListeners();
  await PushNotifications.addListener('registration', (t) => { call('push.subscribeNative', { token: t.value }).catch(() => {}); });
  await PushNotifications.addListener('registrationError', (e) => console.warn('[push]', e));
  await PushNotifications.addListener('pushNotificationReceived', (n) => toast([n.title, n.body].filter(Boolean).join(': '), 'info'));
  await PushNotifications.addListener('pushNotificationActionPerformed', (a) => { const url = a.notification?.data?.url; if (url) window.location.assign(url); });
  await PushNotifications.register();
  return 'granted';
}

export async function enablePush({ ask = false } = {}) {
  if (NATIVE) return enableNative({ ask });
  if (!webOk()) return 'unsupported';
  if (Notification.permission === 'default' && ask) await Notification.requestPermission();
  if (Notification.permission !== 'granted') return Notification.permission;
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { key: vapid } = await call('push.key');
  if (!vapid) return 'unsupported';
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(vapid) });
  await call('push.subscribe', { subscription: sub.toJSON() });
  return 'granted';
}