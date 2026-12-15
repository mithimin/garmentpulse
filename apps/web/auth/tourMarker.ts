// apps/web/auth/tourMarker.ts
//
// Remembers that a person has JUST signed up on this device, so the welcome tour
// opens once for them. Logging in does not set this mark, so an existing person
// never sees the tour. The mark is removed when the tour is closed.
// Owned by Mithi.

/** The name of the mark for one person. */
function pendingKey(personId: string): string {
  return `garmentpulse-web-tour-pending:${personId}`;
}

/** Called after a successful sign-up, so the tour opens for this person. */
export function markNewSignUp(personId: string): void {
  try {
    window.localStorage.setItem(pendingKey(personId), 'yes');
  } catch {
    // Storage blocked: the tour simply will not open after sign-up.
  }
}

/** True when this person signed up on this device and has not seen the tour yet. */
export function hasPendingTour(personId: string): boolean {
  try {
    return window.localStorage.getItem(pendingKey(personId)) === 'yes';
  } catch {
    return false;
  }
}

/** Removes the mark once the tour is closed. */
export function clearPendingTour(personId: string): void {
  try {
    window.localStorage.removeItem(pendingKey(personId));
  } catch {
    // Nothing to clean up.
  }
}
