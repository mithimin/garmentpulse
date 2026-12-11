'use client';

// apps/web/app/owner/factory/page.tsx
//
// The owner's view of the factory setup. The owner can look but not change
// (docs/mvp.md 3.1).
// Everything is drawn by components/FactorySetup.tsx.

import { FactorySetup } from '../../../components/FactorySetup';

export default function OwnerFactoryPage() {
  return <FactorySetup canEdit={false} />;
}
