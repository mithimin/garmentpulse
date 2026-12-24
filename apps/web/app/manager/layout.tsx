'use client';

// apps/web/app/manager/layout.tsx
//
// The frame shared by ALL manager pages (in menu order: Factory setup, Invite codes,
// Dashboard, Machines, Repair costs, People):
//   - the role door (only a manager gets in; others are sent away),
//   - one shared copy of the reports and technicians (data/ManagerData.tsx) and of
//     the repair costs (data/ExpensesData.tsx),
//   - the denim top bar with the nameplate in the middle,
//   - the sidebar with the menu. The menu link of the page you are on is
//     highlighted, and "Repair costs" shows a bubble with how many approved costs
//     are not recorded yet.
// The sidebar behaviour (pushing or sliding over the page) lives in
// components/SidebarShell.tsx, which the owner pages use too. Each page only
// draws its own content.
// Owned by Mithi.

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Factory, Cog, KeyRound, LayoutDashboard, Receipt, Users } from 'lucide-react';
import { canRecordExpense, needsManagerAnswer } from '@garmentpulse/shared';
import { useAuth } from '../../auth/AuthContext';
import { RoleGate } from '../../auth/RoleGate';
import { FactoryName } from '../../components/FactoryName';
import type { MenuItem } from '../../components/Sidebar';
import { SidebarShell } from '../../components/SidebarShell';
import { ExpensesProvider, useSharedExpenses } from '../../data/ExpensesData';
import { ManagerDataProvider, useManagerData } from '../../data/ManagerData';
import { ExpenseNotices } from '../../components/ExpenseNotices';
import { StatusAlerts } from '../../components/StatusAlerts';
import { useLanguage } from '../../language/LanguageContext';
import { layoutText } from '../../language/layoutText';
import { screenText } from '../../language/screenText';

export default function ManagerLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role="manager">
      <ManagerDataProvider>
        <ExpensesProvider>
          <ManagerFrame>{children}</ManagerFrame>
        </ExpensesProvider>
      </ManagerDataProvider>
    </RoleGate>
  );
}

function ManagerFrame({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  const pathname = usePathname();
  const factoryName = useAuth().profile?.factory?.name;
  const expenses = useSharedExpenses();
  const { reports } = useManagerData();
  // The menu follows the order the work happens in, first step at the top.
  const menu: MenuItem[] = [
    {
      label: layoutText('title', language),
      href: '/manager/factory',
      icon: <Factory size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/manager/factory'),
    },
    {
      label: screenText('menuInviteCodes', language),
      href: '/manager/codes',
      icon: <KeyRound size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/manager/codes'),
    },
    {
      label: screenText('menuDashboard', language),
      href: '/manager',
      icon: <LayoutDashboard size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname === '/manager',
    },
    {
      label: screenText('menuMachines', language),
      href: '/manager/machines',
      icon: <Cog size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/manager/machines'),
    },
    {
      label: screenText('menuExpenses', language),
      href: '/manager/expenses',
      icon: <Receipt size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/manager/expenses'),
      count: expenses.data?.filter((e) => canRecordExpense(e) || needsManagerAnswer(e)).length,
    },
    {
      label: screenText('menuPeople', language),
      href: '/manager/people',
      icon: <Users size={18} strokeWidth={1.8} aria-hidden="true" />,
      active: pathname.startsWith('/manager/people'),
    },
  ];

  return (
    <SidebarShell
      role="manager"
      menu={menu}
      topTitle={factoryName ? <FactoryName name={factoryName} /> : undefined}
    >
      <StatusAlerts reports={reports.data} />
      <ExpenseNotices role="manager" expenses={expenses.data} />
      {children}
    </SidebarShell>
  );
}
