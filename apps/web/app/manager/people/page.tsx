'use client';

// apps/web/app/manager/people/page.tsx
//
// The manager's People page: every worker and technician of the factory, with a
// Ban button (docs/api-contract.md section 4.16). Its Technicians tab also shows
// who is free or busy, on which machine, and how many reports each one has
// resolved. The list itself is in components/PeopleList.tsx. Owned by Mithi.

import { PeopleList } from '../../../components/PeopleList';
import { useManagerData } from '../../../data/ManagerData';

export default function ManagerPeoplePage() {
  const { reports, technicians } = useManagerData();
  return (
    <PeopleList
      mode="manager"
      work={{ technicians: technicians.data ?? [], reports: reports.data ?? [] }}
    />
  );
}
