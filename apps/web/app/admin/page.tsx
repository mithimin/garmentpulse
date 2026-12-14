// apps/web/app/admin/page.tsx
//
// The private admin page (task GP-89). Nothing links here. Hiding the address is
// not the lock: the database checks every call (docs/api-contract.md 4.17).

import { AdminPanel } from '../../components/AdminPanel';

export default function AdminPage() {
  return <AdminPanel />;
}
