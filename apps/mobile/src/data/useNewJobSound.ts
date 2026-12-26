// apps/mobile/src/data/useNewJobSound.ts
//
// Watches the technician's open jobs. When a NEW job is assigned to them, it:
//   1. plays a short beep and buzzes the phone, and
//   2. returns that job, so the technician's screen can show a banner.
// All of this works only while the app is open (push notifications, which also work when
// the app is closed, are not in the MVP). The beep is the same two-tone sound as the
// machine that goes down.
// It stays quiet for the jobs that are already there when the app opens, and when a
// job simply changes its status.
// Owned by Rubaiya.

import { useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import type { Profile, Report } from '@garmentpulse/shared';
import { useDownSound } from '../components/useDownSound';
import { useReports } from './ReportsContext';

/** Two long buzzes, so it can be felt in a pocket: wait, buzz, pause, buzz (ms). */
const BUZZ = [0, 500, 200, 500];

export function useNewJobSound(profile: Profile) {
  const { loading, listMyJobs } = useReports();
  const playSound = useDownSound();
  // the ids of the open jobs we have already seen (null = nothing downloaded yet)
  const seen = useRef<Set<string> | null>(null);
  // the newest job that just arrived, shown in the banner until the technician closes it
  const [newJob, setNewJob] = useState<Report | null>(null);

  const openJobs = listMyJobs(profile, false);
  const openJobIds = openJobs.map((job) => job.id).join(',');

  useEffect(() => {
    if (loading) return;
    const ids = openJobIds === '' ? [] : openJobIds.split(',');
    if (seen.current !== null) {
      const arrived = openJobs.find((job) => !seen.current?.has(job.id));
      if (arrived) {
        playSound();
        Vibration.vibrate(BUZZ);
        setNewJob(arrived);
      }
    }
    seen.current = new Set(ids);
    // openJobs is read from the same render as openJobIds, so the two stay in step.
  }, [openJobIds, loading, playSound]);

  return { newJob, dismissNewJob: () => setNewJob(null) };
}
