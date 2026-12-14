'use client';

// apps/web/app/owner-onboarding/page.tsx
//
// The owner creates their garment factory here (onboarding, task GP-92). Only
// for an account that has no factory yet. The address starts with "/owner" so
// the owner's login is used (lib/backend.ts).

import { CreateFactoryForm } from '../../components/CreateFactoryForm';

export default function OwnerOnboardingPage() {
  return <CreateFactoryForm />;
}
