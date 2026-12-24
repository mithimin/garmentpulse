'use client';

// apps/web/app/page.tsx
//
// The front door of GarmentPulse Web. It shows nothing itself: it sends a
// logged-in person to their start page (manager or owner) and everyone else to
// the OWNER login page, which is the default one. Owned by Mithi.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../auth/AuthContext';
import { homePathFor, loginPathFor } from '../auth/homePath';
import { LoadingMessage } from '../components/StateMessage';

export default function HomePage() {
  const { profile, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    // The owner login needs a full page load, not router.replace: the name the
    // login is saved under is chosen when a page loads (lib/backend.ts).
    if (profile) router.replace(homePathFor(profile.role));
    else window.location.replace(loginPathFor('owner'));
  }, [ready, profile, router]);

  return (
    <main className="page">
      <LoadingMessage />
    </main>
  );
}
