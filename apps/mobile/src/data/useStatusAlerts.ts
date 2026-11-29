// apps/mobile/src/data/useStatusAlerts.ts
//
// Watches the worker's OWN reports and remembers the newest change that matters:
//   - a technician accepted the job        -> "accepted"
//   - the work has started                  -> "in_progress"
//   - the machine is fixed                  -> "resolved"
// It uses the live list from ReportsContext, so a change made by a technician
// shows up within a few seconds (the same live updates as the rest of the app).
//
// The first list the app downloads is only remembered, with no alert, so the
// worker is not told about old news when the app opens. New reports the worker
// makes are not alerts either. Only the newest change is kept: if several change
// at once, the last one wins.
// Owned by Rubaiya.

import { useEffect, useRef, useState } from 'react';
import type { Profile, Report, ReportStatus } from '@garmentpulse/shared';
import { useReports } from './ReportsContext';

export type AlertKind = 'accepted' | 'in_progress' | 'resolved';

/** One alert: which report changed and how. `id` changes every time, so the banner can re-show. */
export type StatusAlert = { id: number; report: Report; kind: AlertKind };

type Snapshot = { status: ReportStatus; accepted: boolean };

/** Works out what changed since the last snapshot, or null if nothing that matters changed. */
function changeKind(before: Snapshot, now: Snapshot): AlertKind | null {
  if (now.status === 'resolved' && before.status !== 'resolved') return 'resolved';
  if (now.status === 'in_progress' && before.status !== 'in_progress') return 'in_progress';
  if (now.accepted && !before.accepted) return 'accepted';
  return null;
}

export function useStatusAlerts(profile: Profile) {
  const { loading, listMyReports } = useReports();
  const reports = listMyReports(profile);
  // null = the first list has not been remembered yet
  const seen = useRef<Map<string, Snapshot> | null>(null);
  const counter = useRef(0);
  const [alert, setAlert] = useState<StatusAlert | null>(null);

  useEffect(() => {
    if (loading) return;
    const previous = seen.current;
    const next = new Map<string, Snapshot>();
    let found: StatusAlert | null = null;

    for (const report of reports) {
      const now: Snapshot = { status: report.status, accepted: report.accepted_at !== null };
      next.set(report.id, now);
      const before = previous?.get(report.id);
      if (!before) continue; // first list, or a brand new report: no alert
      const kind = changeKind(before, now);
      if (kind) {
        counter.current += 1;
        found = { id: counter.current, report, kind };
      }
    }

    seen.current = next;
    if (found) setAlert(found);
  }, [reports, loading]);

  /** Hides the banner. */
  const dismiss = () => setAlert(null);

  return { alert, dismiss };
}
