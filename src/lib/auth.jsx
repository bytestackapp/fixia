import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getToken, setToken } from './api.js';
import { DEMO, DEMO_USER, MAIN_URL } from './demo.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [user, setUser] = useState(DEMO ? DEMO_USER : null);
  const [ready, setReady] = useState(DEMO || !getToken());
  const [notice, setNotice] = useState('');
  const leaving = useRef(false);

  const clear = useCallback((msg = '') => { setToken(null); setUser(null); setNotice(msg); try { sessionStorage.removeItem('fixia.welcomed'); } catch { /* ignore */ } qc.clear(); }, [qc]);

  useEffect(() => {
    if (!getToken()) return;
    api('auth', { action: 'me' }).then((d) => { if (d.token) setToken(d.token); setUser(d.user); }).catch((e) => { if (e.status === 401) clear(e.message); }).finally(() => setReady(true));
  }, [clear]);

  // any request answered "401" (signed in elsewhere, suspended…) ends the session everywhere in the app
  useEffect(() => {
    const on = (e) => { if (leaving.current) return; clear(e.detail || 'Please sign in again.'); };
    window.addEventListener('fixia:signed-out', on);
    return () => window.removeEventListener('fixia:signed-out', on);
  }, [clear]);

  const adopt = useCallback((token, u) => { setToken(token); setUser(u); setNotice(''); try { sessionStorage.setItem('fixia.welcomed', '1'); } catch { /* ignore */ } }, []);
  const login = useCallback(async (identifier, password) => { const d = await api('auth', { action: 'login', identifier, password }); adopt(d.token, d.user); return d.user; }, [adopt]);
  const refresh = useCallback(() => api('auth', { action: 'me' }).then((d) => { if (d.token) setToken(d.token); setUser(d.user); }), []);
  const logout = useCallback(async (reason) => {
    if (DEMO) { try { sessionStorage.removeItem('fixia.demo'); } catch { /* ignore */ } window.location.href = MAIN_URL || '/'; return; }
    leaving.current = true;
    try { await api('auth', { action: 'logout', reason: reason === 'password' ? 'password' : undefined }); } catch { /* local sign-out is enough */ }
    clear();
    leaving.current = false;
  }, [clear]);

  return <Ctx.Provider value={{ user, ready, notice, login, adopt, refresh, logout }}>{children}</Ctx.Provider>;
}
