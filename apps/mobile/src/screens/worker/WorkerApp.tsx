// apps/mobile/src/screens/worker/WorkerApp.tsx
//
// Everything a logged-in WORKER sees. It holds the top bar, the bottom bar with
// 2 tabs (Home, My reports) and shows the screen of the chosen tab.
// Reporting a problem happens on Home (the worker's own machine and the
// "Report a problem" button), so there is no separate Report tab any more.
// Opening a report shows its details on top, with a back arrow in the top bar.
// The My reports tab also has a back arrow that returns to Home.
// The Android phone's back button does the same (see useBackAction).
//
// There is no navigation library on purpose: with only a few screens, a simple
// "which tab / which report is open" memory is easier to understand.
// Owned by Rubaiya.

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { House, List, MessageCircle } from 'lucide-react-native';
import type { Profile } from '@garmentpulse/shared';
import { BottomTabBar } from '../../components/BottomTabBar';
import { ChatPanel } from '../../components/ChatPanel';
import { FabricBackground } from '../../components/FabricBackground';
import { FirstTimeGuide } from '../../components/FirstTimeGuide';
import type { TabItem } from '../../components/BottomTabBar';
import { TopBar } from '../../components/TopBar';
import { useBackAction } from '../../components/useBackAction';
import { StatusAlertBanner } from '../../components/StatusAlertBanner';
import { useReports } from '../../data/ReportsContext';
import { useStatusAlerts } from '../../data/useStatusAlerts';
import { useLanguage } from '../../language/LanguageContext';
import { CHAT_TEXT } from '../../language/chatText';
import { WORKER_TEXT } from '../../language/screenText';
import { COLORS as C } from '../../theme';
import { MyReportsScreen } from './MyReportsScreen';
import { ReportDetailScreen } from './ReportDetailScreen';
import { WorkerHomeScreen } from './WorkerHomeScreen';

// 'help' is the chat for workers (GP-54).
type Tab = 'home' | 'reports' | 'help';

type Props = {
  profile: Profile;
  onLogout: () => void;
};

export function WorkerApp({ profile, onLogout }: Props) {
  const { language } = useLanguage();
  const { listMyReports, listMyOlderReports } = useReports();
  const { alert, dismiss } = useStatusAlerts(profile);
  const [tab, setTab] = useState<Tab>('home');
  const [openReportId, setOpenReportId] = useState<string | null>(null);

  const tabs: readonly TabItem<Tab>[] = [
    { key: 'home', label: WORKER_TEXT.tabHome[language], Icon: House },
    { key: 'reports', label: WORKER_TEXT.tabMyReports[language], Icon: List },
    { key: 'help', label: CHAT_TEXT.tabLabel[language], Icon: MessageCircle },
  ];

  const openReport = [...listMyReports(profile), ...listMyOlderReports(profile)].find(
    (report) => report.id === openReportId,
  );
  const titles: Record<Tab, string> = {
    home: WORKER_TEXT.tabHome[language],
    reports: WORKER_TEXT.myReportsTitle[language],
    help: CHAT_TEXT.title[language],
  };

  function changeTab(next: Tab) {
    setOpenReportId(null);
    setTab(next);
  }

  // Where "back" goes: from a report to the list, from another tab to Home.
  // On Home there is nowhere to go back to.
  const goBack = openReport
    ? () => setOpenReportId(null)
    : tab !== 'home'
      ? () => changeTab('home')
      : undefined;
  useBackAction(goBack);

  return (
    <View style={styles.page}>
      <FabricBackground />
      <FirstTimeGuide role="worker" />
      <TopBar
        title={openReport ? WORKER_TEXT.detailTitle[language] : titles[tab]}
        onBack={goBack}
        onLogout={onLogout}
      />

      {alert && (
        <StatusAlertBanner
          alert={alert}
          onOpen={() => {
            setOpenReportId(alert.report.id);
            dismiss();
          }}
          onClose={dismiss}
        />
      )}

      <View style={styles.body}>
        {openReport ? (
          <ReportDetailScreen report={openReport} />
        ) : tab === 'home' ? (
          <WorkerHomeScreen profile={profile} onOpenReport={setOpenReportId} />
        ) : tab === 'reports' ? (
          <MyReportsScreen profile={profile} onOpenReport={setOpenReportId} />
        ) : (
          <ChatPanel role="worker" personId={profile.id} onGoReport={() => changeTab('home')} />
        )}
      </View>

      <BottomTabBar tabs={tabs} active={tab} onChange={changeTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page },
  body: { flex: 1 },
});
