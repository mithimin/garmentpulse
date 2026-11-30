// apps/mobile/src/components/StatusAlertBanner.tsx
//
// The small banner at the top of the worker's screens that says a report changed,
// for example "Work has started on Machine 3." Tapping "See details" opens the
// report. "Close" hides it. Both buttons are at least 48 px tall.
// The text comes from ALERT_TEXT in both languages.
// Owned by Rubaiya.

import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Language } from '@garmentpulse/shared';
import { useLanguage } from '../language/LanguageContext';
import { machineName } from '../language/localNames';
import { ALERT_TEXT } from '../language/screenText';
import { COLORS as C, SHARED_COLORS as S, SIZES } from '../theme';
import type { StatusAlert } from '../data/useStatusAlerts';

type Props = {
  alert: StatusAlert;
  onOpen: () => void;
  onClose: () => void;
};

/** Builds the sentence for one alert, with the machine's name in it. */
function sentenceFor(alert: StatusAlert, language: Language): string {
  const machine = machineName(alert.report.machine, language);
  return ALERT_TEXT[alert.kind][language].replace('{machine}', machine);
}

export function StatusAlertBanner({ alert, onOpen, onClose }: Props) {
  const { language } = useLanguage();
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.title}>{ALERT_TEXT.title[language]}</Text>
      <Text style={styles.message}>{sentenceFor(alert, language)}</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          style={({ pressed }) => [styles.button, styles.mainButton, pressed && styles.pressed]}
        >
          <Text style={styles.mainText}>{ALERT_TEXT.openButton[language]}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.closeText}>{ALERT_TEXT.closeButton[language]}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: SIZES.screenPadding,
    marginTop: 8,
    padding: 12,
    gap: 6,
    backgroundColor: S.inputBackground,
    borderColor: S.inputBorder,
    borderWidth: 1,
    borderRadius: SIZES.inputRadius,
  },
  title: { color: C.softText, fontSize: 13, fontWeight: '600' },
  message: { color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  button: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainButton: { backgroundColor: C.mainButton },
  mainText: { color: C.mainButtonText, fontSize: 15, fontWeight: '600' },
  closeText: { color: C.text, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
