'use client';

// apps/web/app/owner/layout.tsx
//
// The frame shared by the owner's pages (docs/mvp.md 2.5 and 3.1): the role door
// (only an owner gets in), one shared copy of the repair costs
// (data/ExpensesData.tsx), the denim top bar and a sidebar with seven pages, in the
// order the owner's work happens:
//   - Manager codes (/owner/codes)    make one-time invite codes for new managers,
//   - Repair costs  (/owner/expenses) the part limits and approving costs; its
//                                     bubble counts the costs waiting for the owner,
//   - Dashboard     (/owner)          the start page after login,
//   - Reports       (/owner/reports)  a read-only list of all reports,
//   - Factory setup (/owner/factory)  look at the floors and machines (no changes),
//   - People        (/owner/people)   the managers, with ban (section 4.16),
//   - Plan          (/owner/plan)     which plan the factory is on.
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
import { needsOwnerOnExpense } from '@garmentpulse/shared';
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

  // The menu follows the order the work happens in, first step at the top.
  const menu: MenuItem[] = [
    {
      label: screenText('ownerCodesTitle', language),
      href: '/owner/codes',
      icon: <KeyRound size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/codes'),
    },
    {
      label: screenText('menuExpenses', language),
      href: '/owner/expenses',
      icon: <Receipt size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/expenses'),
      count: expenses.data?.filter(needsOwnerOnExpense).length,
    },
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
      label: layoutText('title', language),
      href: '/owner/factory',
      icon: <Factory size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/factory'),
    },
    {
      label: screenText('menuPeople', language),
      href: '/owner/people',
      icon: <Users size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/people'),
    },
    {
      label: planText('title', language),
      href: '/owner/plan',
      icon: <CreditCard size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/owner/plan'),
    },
  ];

  return (
    <SidebarShell role="owner" menu={menu} topTitle={<FactorySwitcher />}>
      <StatusAlerts reports={reports.data} />
      <OwnerCostAlerts expenses={expenses.data} />
      <ExpenseNotices role="owner" expenses={expenses.data} />
      {children}
    </SidebarShell>
  );
}
