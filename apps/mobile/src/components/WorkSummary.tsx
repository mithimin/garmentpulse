// apps/mobile/src/components/WorkSummary.tsx
//
// The "My work" card on the technician's History tab: how many jobs were fixed in
// the last 7 and 30 days, and the average repair time (from "accepted" to "fixed").
// It is counted from the past jobs the phone already has, so no new backend call.

import { StyleSheet, Text, View } from 'react-native';
import type { Report } from '@garmentpulse/shared';
import { useLanguage } from '../language/LanguageContext';
import { formatDuration, localizeDigits } from '../language/format';
import { HISTORY_TEXT } from '../language/screenText';
import { COLORS as C } from '../theme';
import { Card } from './Card';

const DAY = 24 * 60 * 60 * 1000;

export function WorkSummary({ pastJobs }: { pastJobs: Report[] }) {
  const { language } = useLanguage();
  // A resolved job is never changed again, so `updated_at` is when it was fixed.
  const since = (days: number) =>
    pastJobs.filter((job) => Date.now() - Date.parse(job.updated_at) <= days * DAY);
  const month = since(30);
  const times = month.flatMap((job) =>
    job.accepted_at ? [Date.parse(job.updated_at) - Date.parse(job.accepted_at)] : [],
  );
  const average = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;

  const rows = [
    { label: HISTORY_TEXT.week, value: localizeDigits(String(since(7).length), language) },
    { label: HISTORY_TEXT.month, value: localizeDigits(String(month.length), language) },
    {
      label: HISTORY_TEXT.average,
      value: average === null ? '—' : formatDuration(average, language),
    },
  ];

  return (
    <Card tone="blue">
      <Text style={styles.title}>{HISTORY_TEXT.summaryTitle[language]}</Text>
      {rows.map((row) => (
        <View key={row.label.en} style={styles.row}>
          <Text style={styles.label}>{row.label[language]}</Text>
          <Text style={styles.value}>{row.value}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { color: C.text, fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  label: { flex: 1, color: C.text, fontSize: 15, lineHeight: 22 },
  value: { color: C.text, fontSize: 20, fontWeight: '700' },
});
