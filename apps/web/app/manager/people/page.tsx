'use client';

// apps/web/app/manager/people/page.tsx
//
// The manager's People page: every worker and technician of the factory, with a
// Ban or Unban button (docs/api-contract.md section 4.16). The list itself is in
// components/PeopleList.tsx. Owned by Mithi.

import { PeopleList } from '../../../components/PeopleList';

export default function ManagerPeoplePage() {
  return <PeopleList mode="manager" />;
}
