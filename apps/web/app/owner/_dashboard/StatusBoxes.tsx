// apps/web/app/owner/_dashboard/StatusBoxes.tsx
//
// The three count boxes: Waiting, In progress, Resolved.

import { isInQueue, STATUS_LABELS } from '@garmentpulse/shared';
import { CountBox } from '../../../components/CountBox';
import { DataGate } from '../../../components/DataGate';
import {
  averageFixMs,
  formatDuration,
  resolvedToday,
  startedInLastHour,
} from '../../../data/stats';
import type { useOwnerSummary, useReports } from '../../../data/useDashboardData';
import { useLanguage } from '../../../language/LanguageContext';
import { screenText } from '../../../language/screenText';
import { fill } from './fill';

export function StatusBoxes({
  summary,
  reports,
  now,
}: {
  summary: ReturnType<typeof useOwnerSummary>;
  reports: ReturnType<typeof useReports>;
  now: Date;
}) {
  const { language } = useLanguage();
  const list = reports.data ?? [];
  const resolvedList = resolvedToday(list, now);
  const averageFix = averageFixMs(resolvedList);
  const queueCount = list.filter(isInQueue).length;

  return (
    <DataGate state={summary}>
      {(counts) => (
        <div className="count-grid count-grid-three">
          <CountBox
            label={STATUS_LABELS.waiting[language]}
            count={counts.waiting}
            tone="waiting"
            tag={
              queueCount === 0
                ? screenText('tagNobodyWaiting', language)
                : fill(screenText('tagNeedTechnician', language), { n: queueCount }, language)
            }
          />
          <CountBox
            label={STATUS_LABELS.in_progress[language]}
            count={counts.in_progress}
            tone="progress"
            tag={fill(
              screenText('tagStartedHour', language),
              { n: startedInLastHour(list, now) },
              language,
            )}
          />
          <CountBox
            label={STATUS_LABELS.resolved[language]}
            count={counts.resolved}
            tone="resolved"
            tag={
              averageFix === null
                ? screenText('tagNoneToday', language)
                : fill(
                    screenText('tagResolvedToday', language),
                    { n: resolvedList.length, t: formatDuration(averageFix, language) },
                    language,
                  )
            }
          />
        </div>
      )}
    </DataGate>
  );
}
