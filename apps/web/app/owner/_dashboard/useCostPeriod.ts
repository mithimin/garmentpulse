// apps/web/app/owner/_dashboard/useCostPeriod.ts
//
// Remembers which month or year the owner is looking at.

import { useState } from 'react';
import type { Language } from '@garmentpulse/shared';
import type { View } from './cost-rows';

/** `real` says whether the real backend is connected. */
export function useCostPeriod(real: boolean, now: Date, language: Language) {
  // The demo costs are for November 2026, so the picker starts there in fake mode.
  // 0 = this month, -1 = last month, and so on.
  const [monthOffset, setMonthOffset] = useState(real ? 0 : -1);
  // The year view: 0 = this year, -1 = last year, and so on.
  const [yearOffset, setYearOffset] = useState(0);
  const [view, setView] = useState<View>('month');

  // The period the costs are shown for: one month, or one whole year.
  const shownMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const shownYear = new Date(now.getFullYear() + yearOffset, 0, 1);
  const period = view === 'year' ? shownYear : shownMonth;
  const periodLabel =
    view === 'year'
      ? String(shownYear.getFullYear())
      : shownMonth.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
          month: 'long',
          year: 'numeric',
        });
  const atLatest = view === 'year' ? yearOffset >= 0 : monthOffset >= 0;

  const goBack = () =>
    view === 'year' ? setYearOffset((y) => y - 1) : setMonthOffset((m) => m - 1);
  const goForward = () =>
    view === 'year'
      ? setYearOffset((y) => Math.min(0, y + 1))
      : setMonthOffset((m) => Math.min(0, m + 1));

  return { view, setView, period, periodLabel, atLatest, goBack, goForward };
}
