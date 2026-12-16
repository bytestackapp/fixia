import { useQuery, useInfiniteQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { call } from './api.js';
import { toast } from './toast.jsx';

export const useHome = (loc) => useQuery({ queryKey: ['home', loc], queryFn: () => call('home', loc), staleTime: 60_000 });
export const useProviders = (params) => useQuery({ queryKey: ['providers', params], queryFn: () => call('providers.list', params), placeholderData: keepPreviousData });
export const useProvider = (id) => useQuery({ queryKey: ['provider', id], queryFn: () => call('providers.get', { id }) });
export const SAVED_PAGE = 12;
export const useSaved = () => useInfiniteQuery({
  queryKey: ['saved'],
  queryFn: ({ pageParam }) => call('saved.list', { limit: SAVED_PAGE, offset: pageParam }),
  initialPageParam: 0,
  getNextPageParam: (last) => (last.hasMore ? last.next : undefined),
});

export function useToggleSave(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (saved) => call('saved.set', { providerId: id, saved }),
    onMutate: (saved) => {
      qc.setQueryData(['provider', id], (d) => (d ? { ...d, saved } : d));   // instant feedback
      toast(saved ? 'Saved. Find it in your Saved tab.' : 'Removed from saved.', saved ? 'ok' : 'info');
    },
    onError: (e, saved) => { qc.setQueryData(['provider', id], (d) => (d ? { ...d, saved: !saved } : d)); toast(e.message, 'error'); },
    onSettled: () => qc.invalidateQueries({ queryKey: ['saved'] }),
  });
}

export const useBookings = () => useQuery({ queryKey: ['bookings'], queryFn: () => call('bookings.list') });
export const useCounts = () => useQuery({ queryKey: ['counts'], queryFn: () => call('counts'), refetchInterval: 30_000, staleTime: 15_000 });
export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: () => call('profile.get') });

// run an action, refresh whatever it changed, and tell the user with a toast.
// ok = text (or function) shown as a success toast. Errors always show as an error toast.
// optimistic = function (payload) => fields to change on the booking with that id, shown instantly.
//              If the server refuses, the booking goes back to how it was.
export function useAct(action, { invalidate = [], onSuccess, ok, optimistic } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => call(action, payload),
    onMutate: async (v) => {
      if (!optimistic) return;
      await qc.cancelQueries({ queryKey: ['bookings'] });
      const prev = qc.getQueryData(['bookings']);
      const patch = optimistic(v);
      qc.setQueryData(['bookings'], (d) => d && { ...d, items: d.items.map((b) => (b.id === v.id ? { ...b, ...patch, updatedAt: new Date().toISOString() } : b)) });
      return { prev };
    },
    onSuccess: (d, v) => {
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      if (ok) toast(typeof ok === 'function' ? ok(d, v) : ok);
      onSuccess?.(d, v);
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) { qc.setQueryData(['bookings'], ctx.prev); qc.invalidateQueries({ queryKey: ['bookings'] }); }
      toast(e.message, 'error');
    },
  });
}
