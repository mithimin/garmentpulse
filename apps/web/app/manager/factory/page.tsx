'use client';

// apps/web/app/manager/factory/page.tsx
//
// The manager's FACTORY SETUP page: floors, machine types, machines and workers.
// The manager can change them.
// Everything is drawn by components/FactorySetup.tsx.

import { FactorySetup } from '../../../components/FactorySetup';

export default function ManagerFactoryPage() {
  return <FactorySetup canEdit={true} />;
}
