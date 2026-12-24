'use client';

// apps/web/app/manager/page.tsx
//
// The manager's DASHBOARD (the start page). From the top it has:
//   - a greeting ("Good morning, Farhan") with today's date and how many reports
//     are waiting for a technician (the queue),
//   - four count boxes: New reports, In progress, Resolved today, Free technicians
//     (data/stats.ts says how they are worked out),
//   - the MACHINE MAP (components/ManagerMachineMap.tsx, the same map as the Machines page): a broken machine flashes red
//     and beeps, and the manager picks it and assigns a free technician,
//   - a compact technicians panel. The full list is on the Technicians page.
//     (The written list of reports was removed: broken machines are shown on the
//     Machines page, app/manager/machines/page.tsx.)
// The top bar and the role door come from app/manager/layout.tsx.
// Owned by Mithi.

import { isInQueue, STATUS_LABELS, summarizeReports } from '@garmentpulse/shared';
import { useAuth } from '../../auth/AuthContext';
import { CountBox } from '../../components/CountBox';
import { DataGate } from '../../components/DataGate';
import { ManagerMachineMap } from '../../components/ManagerMachineMap';
import { NeedsMachine } from '../../components/NeedsMachine';
import { TechniciansPanel } from '../../components/TechniciansPanel';
import { useManagerData } from '../../data/ManagerData';
import {
  averageFixMs,
  countFree,
  formatDuration,
  resolvedToday,
  startedInLastHour,
} from '../../data/stats';
import { formatToday } from '../../language/greeting';
import { useLanguage } from '../../language/LanguageContext';
import { localizeDigits } from '../../language/format';
import { screenText } from '../../language/screenText';
import { personFirstName } from '../../language/localNames';

export default function DashboardPage() {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const { reports, technicians } = useManagerData();
  const list = reports.data ?? [];
  const summary = summarizeReports(list);
  const queueCount = list.filter(isInQueue).length;

  const now = new Date();
  const firstName = profile ? personFirstName(profile, language) : '';
  const technicianList = technicians.data ?? [];
  const resolvedList = resolvedToday(list, now);
  const averageFix = averageFixMs(resolvedList);
  const freeCount = countFree(technicianList);

  /** Puts numbers into a sentence like "{n} waiting", in the right digits. */
  const fill = (text: string, values: Record<string, string | number>) =>
    Object.entries(values).reduce(
      (result, [key, value]) => result.replace(`{${key}}`, localizeDigits(String(value), language)),
      text,
    );
  const queueText =
    queueCount === 0
      ? screenText('queueNone', language)
      : queueCount === 1
        ? screenText('queueOne', language)
        : fill(screenText('queueMany', language), { n: queueCount });

  return (
    <>
      <div className="greeting">
        <h1>
          <span className="greeting-hello">{screenText('greetDay', language)}</span>{' '}
          <span className="greeting-name">{firstName}</span>
        </h1>
        <p className="greeting-line">
          {formatToday(now, language)} · {queueText}
        </p>
      </div>

      <div className="count-grid">
        <CountBox
          label={screenText('labelNewReports', language)}
          count={summary.waiting}
          tone="waiting"
          tag={
            queueCount === 0
              ? screenText('tagNobodyWaiting', language)
              : fill(screenText('tagNeedTechnician', language), { n: queueCount })
          }
        />
        <CountBox
          label={STATUS_LABELS.in_progress[language]}
          count={summary.in_progress}
          tone="progress"
          tag={fill(screenText('tagStartedHour', language), { n: startedInLastHour(list, now) })}
        />
        <CountBox
          label={screenText('labelResolvedToday', language)}
          count={resolvedList.length}
          tone="resolved"
          tag={
            averageFix === null
              ? screenText('tagNoFixes', language)
              : screenText('tagAverageFix', language).replace(
                  '{t}',
                  formatDuration(averageFix, language),
                )
          }
        />
        <CountBox
          label={screenText('labelFreeTechnicians', language)}
          count={freeCount}
          tone="free"
          tag={fill(screenText('tagBusyOf', language), {
            busy: technicianList.length - freeCount,
            total: technicianList.length,
          })}
        />
      </div>

      <NeedsMachine />
      <ManagerMachineMap />

      <div className="dashboard-grid">
        <DataGate state={reports}>
          {(rows) => (
            <DataGate state={technicians}>
              {(people) => (
                <>
                  <TechniciansPanel technicians={people} reports={rows} />
                </>
              )}
            </DataGate>
          )}
        </DataGate>
      </div>
    </>
  );
}
