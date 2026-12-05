// apps/mobile/src/components/NewJobBanner.tsx
//
// The small banner at the top of the technician's screens that says a new job was
// assigned, for example "A new job for you: Machine 3." "See job" opens it, and
// "Close" hides it. Both buttons are at least 48 px tall. The beep comes from
// useNewJobSound; this banner is the thing you can see.
// The text comes from ALERT_TEXT in both languages.
// Owned by Rubaiya.

import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Report } from '@garmentpulse/shared';
import { useLanguage } from '../language/LanguageContext';
import { machineName } from '../language/localNames';
import { ALERT_TEXT } from '../language/screenText';
import { COLORS as C, SHARED_COLORS as S, SIZES } from '../theme';

type Props = {
  job: Report;
  onOpen: () => void;
  onClose: () => void;
};

export function NewJobBanner({ job, onOpen, onClose }: Props) {
  const { language } = useLanguage();
  const machine = machineName(job.machine, language);
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.title}>{ALERT_TEXT.newJobTitle[language]}</Text>
      <Text style={styles.message}>
        {ALERT_TEXT.newJob[language].replace('{machine}', machine)}
      </Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          style={({ pressed }) => [styles.button, styles.mainButton, pressed && styles.pressed]}
        >
          <Text style={styles.mainText}>{ALERT_TEXT.seeJobButton[language]}</Text>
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
