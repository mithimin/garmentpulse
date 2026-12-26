// apps/web/components/factory-setup/ListParts.tsx
//
// Pieces that all four lists use: the small buttons, the column titles, the
// "Add" button and the list of removed things. `canEdit` false hides the buttons.

import type { ReactNode } from 'react';
import { Button } from '../Button';
import type { Problem } from './useLayoutActions';
import { useLayoutText } from './useLayoutText';

export function RowActions({ canEdit, children }: { canEdit: boolean; children: ReactNode }) {
  return canEdit ? <td className="actions layout-row-actions">{children}</td> : null;
}

export function SmallButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button small onClick={onClick}>
      {label}
    </Button>
  );
}

/** The hidden things under a list: bring back, or delete for ever. */
export function RemovedList({
  canEdit,
  problem,
  items,
}: {
  canEdit: boolean;
  problem: Problem;
  items: { key: string; name: string; restore: () => void; remove?: () => void }[];
}) {
  const { t } = useLayoutText();
  return items.length === 0 ? null : (
    <>
      <h3 className="layout-removed-title">{t('removedTitle')}</h3>
      <ul className="layout-removed">
        {items.map((item) => (
          <li key={item.key}>
            <span>{item.name}</span>
            {problem?.key === item.key ? (
              <span className="field-error" role="alert">
                {problem.text}
              </span>
            ) : null}
            {canEdit ? (
              <span className="layout-row-actions">
                <SmallButton label={t('bringBack')} onClick={item.restore} />
                {item.remove ? (
                  <Button small kind="danger" onClick={item.remove}>
                    {t('deleteForever')}
                  </Button>
                ) : (
                  <span className="layout-note">{t('keptForHistory')}</span>
                )}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

export function TableHead({ canEdit, titles }: { canEdit: boolean; titles: string[] }) {
  return (
    <thead>
      <tr>
        {titles.map((title) => (
          <th key={title}>{title}</th>
        ))}
        {canEdit ? <th aria-hidden="true" /> : null}
      </tr>
    </thead>
  );
}

export function AddButton({
  canEdit,
  label,
  onClick,
  disabled = false,
}: {
  canEdit: boolean;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return canEdit ? (
    <div>
      <Button kind="main" onClick={onClick} disabled={disabled}>
        {label}
      </Button>
    </div>
  ) : null;
}
