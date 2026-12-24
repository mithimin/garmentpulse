// apps/mobile/src/screens/technician/MyCostsScreen.tsx
//
// The technician's "My costs" tab: every repair cost this technician sent, newest
// first (list_my_expenses, docs/api-contract.md 4.8). Each card shows the machine,
// a status (colour + word), the money, the part and what it was for. A rejected
// cost also shows the owner's reason. Pull the screen down to update it.
// It only reads: a new cost is still sent from the job page.

import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EXPENSE_STATUS_LABELS, EXPENSE_WAITING_ON_OWNER_LABEL } from '@garmentpulse/shared';
import type { Expense, ExpenseStatus } from '@garmentpulse/shared';
import { api } from '../../backend/supabase';
import { Card } from '../../components/Card';
import { FadeIn } from '../../components/FadeIn';
import { RefreshableScroll } from '../../components/RefreshableScroll';
import { useLanguage } from '../../language/LanguageContext';
import { formatDateTime, localizeDigits } from '../../language/format';
import { machineName } from '../../language/localNames';
import { COSTS_LIST_TEXT } from '../../language/screenText';
import { COLORS as C, SHARED_COLORS as S, STATUS_COLORS } from '../../theme';

const LOOK: Record<ExpenseStatus, { background: string; text: string }> = {
  waiting: STATUS_COLORS.waiting,
  approved: STATUS_COLORS.resolved,
  rejected: { background: S.errorBackground, text: S.errorText },
};

export function MyCostsScreen() {
  const { language } = useLanguage();
  // null until the first download has finished.
  const [costs, setCosts] = useState<Expense[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setCosts(await api.listMyExpenses());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <RefreshableScroll onRefresh={load}>
      {failed && (
        <Text style={styles.empty} accessibilityRole="alert">
          {COSTS_LIST_TEXT.failed[language]}
        </Text>
      )}
      {costs === null ? (
        !failed && <Text style={styles.empty}>{COSTS_LIST_TEXT.loading[language]}</Text>
      ) : costs.length === 0 ? (
        <Text style={styles.empty}>{COSTS_LIST_TEXT.none[language]}</Text>
      ) : (
        costs.map((cost, index) => {
          const words =
            cost.status === 'waiting'
              ? EXPENSE_WAITING_ON_OWNER_LABEL
              : EXPENSE_STATUS_LABELS[cost.status];
          return (
            <FadeIn key={cost.id} delay={index * 60}>
              <Card>
                <Text style={styles.machine}>{machineName(cost.report.machine, language)}</Text>
                <View style={[styles.status, { backgroundColor: LOOK[cost.status].background }]}>
                  <Text style={[styles.statusText, { color: LOOK[cost.status].text }]}>
                    {words[language]}
                  </Text>
                </View>
                <Text style={styles.amount}>
                  {localizeDigits(String(cost.amount), language)} {COSTS_LIST_TEXT.taka[language]}
                </Text>
                <Text style={styles.line}>
                  {cost.part_type ? `${cost.part_type.name} · ` : ''}
                  {cost.reason}
                </Text>
                {cost.rejection_reason ? (
                  <Text style={styles.rejected}>
                    {COSTS_LIST_TEXT.why[language]} {cost.rejection_reason}
                  </Text>
                ) : null}
                <Text style={styles.date}>{formatDateTime(cost.created_at, language)}</Text>
              </Card>
            </FadeIn>
          );
        })
      )}
    </RefreshableScroll>
  );
}

const styles = StyleSheet.create({
  empty: { color: C.softText, fontSize: 15 },
  machine: { color: C.text, fontSize: 18, fontWeight: '600' },
  status: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginTop: 8,
  },
  statusText: { fontSize: 14, fontWeight: '600' },
  amount: { color: C.text, fontSize: 22, fontWeight: '700', marginTop: 8 },
  line: { color: C.text, fontSize: 15, lineHeight: 24, marginTop: 2 },
  rejected: { color: S.errorText, fontSize: 15, lineHeight: 24, marginTop: 6 },
  date: { color: C.softText, fontSize: 13, marginTop: 8 },
});
