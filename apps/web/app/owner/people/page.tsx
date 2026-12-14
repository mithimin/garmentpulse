'use client';

// apps/web/app/owner/people/page.tsx
//
// The owner's People page: every manager of the factory, with a Ban or Unban
// button (docs/api-contract.md section 4.16). The list itself is in
// components/PeopleList.tsx. Owned by Mithi.

import { PeopleList } from '../../../components/PeopleList';

export default function OwnerPeoplePage() {
  return <PeopleList mode="owner" />;
}
