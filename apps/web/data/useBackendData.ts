'use client';

// apps/web/data/useBackendData.ts
//
// A small helper that loads some data for a page and keeps it fresh.
// It gives the page { data, error, loading, reload }:
//   - `loading` is true until the first answer arrives,
//   - `error` holds the failure (the page turns it into a friendly sentence),
//   - `reload()` asks again (used by the "Try again" button).
// With `live` on and the real backend connected, it also listens to Supabase
// Realtime (live updates) on one table (`reports` unless told otherwise, or
// `expenses` for repair costs) and reloads whenever a row is added or changed, so
// the manager sees changes within 5 seconds (FR-01).
// Owned by Mithi.

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { supabase } from '../lib/backend';

/** How often the data is asked for again, in milliseconds (the 5-second rule). */
const REFRESH_MS = 5000;

/** The Refresh button sends this so that every loaded list asks again now. */
export const REFRESH_EVENT = 'garmentpulse-refresh';

export function useBackendData<T>(
  load: () => Promise<T>,
  live = false,
  table: 'reports' | 'expenses' = 'reports',
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  // Always call the newest `load` without making `reload` change on every render.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const reload = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (problem) {
      setError(problem);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Some changes send no live update (for example a new technician signing up),
  // so also ask again every few seconds while the page is being looked at, and
  // at once when the person presses the Refresh button in the top bar.
  useEffect(() => {
    const again = () => void reload();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') again();
    }, REFRESH_MS);
    window.addEventListener(REFRESH_EVENT, again);
    return () => {
      clearInterval(timer);
      window.removeEventListener(REFRESH_EVENT, again);
    };
  }, [reload]);

  const channelName = `web-${table}-${useId()}`;
  useEffect(() => {
    if (!live || !supabase) return;
    const client = supabase;
    let cancelled = false;
    let channel: ReturnType<typeof client.channel> | null = null;

    void (async () => {
      // The live connection must be given the person's login first. Without it,
      // it acts like a logged-out visitor and the security rules hide every row.
      const { data: sessionData } = await client.auth.getSession();
      if (cancelled || !sessionData.session) return;
      await client.realtime.setAuth(sessionData.session.access_token);
      if (cancelled) return;
      channel = client
        .channel(channelName)
        .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
          void reload();
        })
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) void client.removeChannel(channel);
    };
  }, [live, reload, channelName, table]);

  return { data, error, loading, reload };
}
