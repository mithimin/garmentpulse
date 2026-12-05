'use client';

// apps/web/data/NotificationsData.tsx
//
// The website's notice list: everything that happened and needs the person's eye
// (a new report, a status change, a repair cost waiting for approval, an approved
// cost waiting to be recorded). The bell in the top bar (components/TopBar.tsx)
// shows the unread count and the full list.
// The list is saved in the browser's storage, one list for each logged-in person on
// this browser. It survives a page refresh and a log out. Each notice is kept for
// 24 hours, then it is removed by itself. The person can also clear the list.
// No sound and no pop-up come from this list; it only waits in the bell.
// Owned by Mithi.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';

export type AppNotice = { id: string; text: string; at: string; read: boolean };

type NotificationsValue = {
  notices: AppNotice[];
  unread: number;
  add: (text: string) => void;
  markAllRead: () => void;
  clear: () => void;
};

const MAX_NOTICES = 50;
const KEEP_MS = 24 * 60 * 60 * 1000;
const STORAGE_PREFIX = 'gp-notices-v1-';

// Used on pages that have no provider: an empty list that does nothing.
const EMPTY: NotificationsValue = {
  notices: [],
  unread: 0,
  add: () => {},
  markAllRead: () => {},
  clear: () => {},
};

const NotificationsContext = createContext<NotificationsValue>(EMPTY);

let idCounter = 0;
function makeId(): string {
  idCounter += 1;
  return `${Date.now()}-${idCounter}`;
}

/** Keeps only the notices that are still inside the 24 hours, newest first. */
function freshOnly(list: AppNotice[]): AppNotice[] {
  const cutoff = Date.now() - KEEP_MS;
  return list.filter((n) => new Date(n.at).getTime() >= cutoff).slice(0, MAX_NOTICES);
}

function readStored(key: string): AppNotice[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    return freshOnly(JSON.parse(raw) as AppNotice[]);
  } catch {
    return [];
  }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const key = profile ? STORAGE_PREFIX + profile.id : null;
  const [notices, setNotices] = useState<AppNotice[]>([]);
  // The key whose saved list is loaded now. Saving waits until it matches, so an old
  // person's list is never written under a new person's key.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!key) {
      setNotices([]);
      setLoadedKey(null);
      return;
    }
    setNotices(readStored(key));
    setLoadedKey(key);
  }, [key]);

  useEffect(() => {
    if (!key || loadedKey !== key) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(notices));
    } catch {
      // Storage is full or blocked: the list still works until the page closes.
    }
  }, [notices, key, loadedKey]);

  const add = useCallback((text: string) => {
    setNotices((list) =>
      freshOnly([{ id: makeId(), text, at: new Date().toISOString(), read: false }, ...list]),
    );
  }, []);

  const markAllRead = useCallback(
    () => setNotices((list) => list.map((n) => (n.read ? n : { ...n, read: true }))),
    [],
  );

  const clear = useCallback(() => setNotices([]), []);

  const unread = useMemo(() => notices.filter((n) => !n.read).length, [notices]);

  const value = useMemo(
    () => ({ notices, unread, add, markAllRead, clear }),
    [notices, unread, add, markAllRead, clear],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsValue {
  return useContext(NotificationsContext);
}
