// apps/web/components/FactoryName.tsx
//
// The factory's name as the title in the middle of the manager's top bar. A
// manager belongs to one factory, so it is only a name, not a button (the owner
// has FactorySwitcher.tsx instead).

import { Building2 } from 'lucide-react';

export function FactoryName({ name }: { name: string }) {
  return (
    <div className="factory-title factory-title-plain">
      <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />
      <span className="factory-switch-name">{name}</span>
    </div>
  );
}
