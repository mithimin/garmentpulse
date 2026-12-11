'use client';

// apps/web/app/owner-signup/page.tsx
//
// Registers a NEW factory (task GP-68, docs/api-contract.md 4.10). The person
// becomes the owner of that factory. The address starts with "/owner" on
// purpose: the login is then remembered as the owner's (lib/backend.ts).

import { FactorySignUpForm } from '../../components/FactorySignUpForm';

export default function OwnerSignUpPage() {
  return <FactorySignUpForm />;
}
