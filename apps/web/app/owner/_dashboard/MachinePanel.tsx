// apps/web/app/owner/_dashboard/MachinePanel.tsx
//
// The "Cost by machine" panel: a bar for each machine and the total.

import { useLanguage } from '../../../language/LanguageContext';
import { money } from './cost-rows';
import type { MachineCost } from './cost-rows';
import { TEXT } from './text';

export function MachinePanel({ machines, total }: { machines: MachineCost[]; total: number }) {
  const { language } = useLanguage();
  const t = TEXT[language];
  const biggest = machines.length > 0 ? machines[0].amount : 0;
  const machineCount = machines.length;

  return (
    <section className="owner-panel" aria-labelledby="owner-machines-title">
      <h2 id="owner-machines-title">{t.costByMachine}</h2>
      {machines.length === 0 ? (
        <p className="owner-empty">{t.none}</p>
      ) : (
        <>
          {machines.map((m) => (
            <div className="owner-machine-row" key={m.name}>
              <div className="owner-machine-head">
                <span>
                  {m.name}
                  <span className="owner-machine-sub"> · {t.fixes(m.fixes)}</span>
                </span>
                <span>{money(m.amount, language)}</span>
              </div>
              <div className="owner-bar" aria-hidden="true">
                <div
                  className="owner-bar-fill"
                  style={{ width: `${biggest > 0 ? (m.amount / biggest) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
          <div className="owner-machine-total">
            {t.machinesTotal(money(total, language), machineCount)}
          </div>
        </>
      )}
    </section>
  );
}
