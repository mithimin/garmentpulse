// apps/web/app/owner/_dashboard/PeriodPicker.tsx
//
// The Month / Year buttons and the arrows that move to another month or year.

import { localizeDigits } from '../../../language/format';
import { useLanguage } from '../../../language/LanguageContext';
import { TEXT } from './text';
import type { useCostPeriod } from './useCostPeriod';

export function PeriodPicker({ picker }: { picker: ReturnType<typeof useCostPeriod> }) {
  const { language } = useLanguage();
  const t = TEXT[language];
  const { view, setView, periodLabel, atLatest, goBack, goForward } = picker;

  return (
    <div className="owner-top-row">
      <div className="owner-view" role="group" aria-label={t.monthView}>
        {(
          [
            ['month', t.monthView],
            ['year', t.yearView],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`owner-filter${view === key ? ' owner-filter-on' : ''}`}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="owner-month">
        <button
          type="button"
          className="owner-month-button"
          aria-label={view === 'year' ? t.prevYear : t.prev}
          onClick={goBack}
        >
          ‹
        </button>
        <span className="owner-month-label">{localizeDigits(periodLabel, language)}</span>
        <button
          type="button"
          className="owner-month-button"
          aria-label={view === 'year' ? t.nextYear : t.next}
          disabled={atLatest}
          onClick={goForward}
        >
          ›
        </button>
      </div>
    </div>
  );
}
