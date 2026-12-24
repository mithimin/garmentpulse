'use client';

// apps/web/app/owner/layout.tsx
//
// The frame shared by the owner's pages (docs/mvp.md 2.5 and 3.1): the role door
// (only an owner gets in), one shared copy of the repair costs
// (data/ExpensesData.tsx), the denim top bar and a sidebar with FIVE pages:
//   - Dashboard     (/owner)          the Waiting / In progress / Resolved count boxes,
//   - Reports       (/owner/reports)  a read-only list of all reports,
//   - Repair costs  (/owner/expenses) the expense limit and approving costs; its
//                                     bubble counts the costs waiting for the owner,
//   - Factory setup (/owner/factory)  look at the floors and machines (no changes),
//   - Manager codes (/owner/codes)    make one-time invite codes for new managers.
// Owned by Mithi.

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  CreditCard,
  Factory,
  KeyRound,
  LayoutDashboard,
  Receipt,
  Users,
  Wrench,
} from 'lucide-react';
import { canDecideExpense } from '@garmentpulse/shared';
import { RoleGate } from '../../auth/RoleGate';
import type { MenuItem } from '../../components/Sidebar';
import { FactorySwitcher } from '../../components/FactorySwitcher';
import { ExpenseNotices } from '../../components/ExpenseNotices';
import { OwnerCostAlerts } from '../../components/OwnerCostAlerts';
import { StatusAlerts } from '../../components/StatusAlerts';
import { useReports } from '../../data/useDashboardData';
import { SidebarShell } from '../../components/SidebarShell';
import { ExpensesProvider, useSharedExpenses } from '../../data/ExpensesData';
import { useLanguage } from '../../language/LanguageContext';
import { layoutText } from '../../language/layoutText';
import { planText } from '../../language/planText';
import { screenText } from '../../language/screenText';

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role="owner">
      <ExpensesProvider>
        <OwnerFrame>{children}</OwnerFrame>
      </ExpensesProvider>
    </RoleGate>
  );
}

function OwnerFrame({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  const pathname = usePathname();
  const expenses = useSharedExpenses();
  const reports = useReports();

  const menu: MenuItem[] = [
    {
      label: screenText('menuDashboard', language),
      href: '/owner',
      icon: <LayoutDashboard size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname === '/owner',
    },
    {
      label: screenText('menuReports', language),
      href: '/owner/reports',
      icon: <Wrench size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/reports'),
    },
    {
      label: screenText('menuExpenses', language),
      href: '/owner/expenses',
      icon: <Receipt size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/expenses'),
      count: expenses.data?.filter(canDecideExpense).length,
    },
  ];
  menu.push({
    label: layoutText('title', language),
    href: '/owner/factory',
    icon: <Factory size={18} strokeWidth={1.8} aria-hidden="true" />,
    active: pathname.startsWith('/owner/factory'),
  });
  menu.push({
    label: screenText('ownerCodesTitle', language),
    href: '/owner/codes',
    icon: <KeyRound size={18} strokeWidth={1.8} aria-hidden="true" />,
    active: pathname.startsWith('/owner/codes'),
  });

  // The People page (/owner/people): the managers, with ban (section 4.16).
  menu.push({
    label: screenText('menuPeople', language),
    href: '/owner/people',
    icon: <Users size={18} strokeWidth={1.8} aria-hidden="true" />,
    active: pathname.startsWith('/owner/people'),
  });

  // The Plan page (/owner/plan): which plan the factory is on (GP-64).
  menu.push({
    label: planText('title', language),
    href: '/owner/plan',
    icon: <CreditCard size={18} strokeWidth={1.8} aria-hidden="true" />,
    active: pathname.startsWith('/owner/plan'),
  });

  return (
    <SidebarShell role="owner" menu={menu} topTitle={<FactorySwitcher />}>
      <StatusAlerts reports={reports.data} />
      <OwnerCostAlerts expenses={expenses.data} />
      <ExpenseNotices role="owner" expenses={expenses.data} />
      {children}
    </SidebarShell>
  );
}
