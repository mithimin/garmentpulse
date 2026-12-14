'use client';

// apps/web/app/owner-signup/page.tsx
//
// A new factory owner makes their account here (task GP-92,
// docs/api-contract.md 4.10). The address starts with "/owner" on purpose: the
// login is then remembered as the owner's (lib/backend.ts).

import { OwnerSignUpForm } from '../../components/OwnerSignUpForm';

export default function OwnerSignUpPage() {
  return <OwnerSignUpForm />;
}
