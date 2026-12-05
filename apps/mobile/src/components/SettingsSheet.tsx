// apps/mobile/src/components/SettingsSheet.tsx
//
// The settings panel for workers and technicians. It opens from the gear icon in
// the top bar and holds two things: the language choice (English or Bangla) and
// Log out. Log out asks "are you sure?" first, because it cannot be undone.
// Owned by Rubaiya.

import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, LogOut, X } from 'lucide-react-native';
import { Button } from './Button';
import { useLanguage } from '../language/LanguageContext';
import { LOGOUT_TEXT, SETTINGS_TEXT } from '../language/screenText';
import { COLORS as C, SIZES } from '../theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  onLogout: () => void;
};

export function SettingsSheet({ visible, onClose, onLogout }: Props) {
  const { language, setLanguage } = useLanguage();

  // Logging out is not undone, so ask first.
  function askLogout() {
    Alert.alert(LOGOUT_TEXT.confirmTitle[language], LOGOUT_TEXT.confirmBody[language], [
      { text: LOGOUT_TEXT.cancel[language], style: 'cancel' },
      { text: LOGOUT_TEXT.confirm[language], style: 'destructive', onPress: onLogout },
    ]);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {SETTINGS_TEXT.title[language]}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={SETTINGS_TEXT.close[language]}
              onPress={onClose}
              style={styles.close}
            >
              <X color={C.text} size={22} strokeWidth={1.8} />
            </Pressable>
          </View>

          <Text style={styles.section}>{SETTINGS_TEXT.languageTitle[language]}</Text>
          <View style={styles.languageRow}>
            <LanguageChoice
              label={SETTINGS_TEXT.english[language]}
              chosen={language === 'en'}
              onPress={() => setLanguage('en')}
            />
            <LanguageChoice
              label={SETTINGS_TEXT.bangla[language]}
              chosen={language === 'bn'}
              onPress={() => setLanguage('bn')}
            />
          </View>

          <Text style={styles.section}>{SETTINGS_TEXT.accountTitle[language]}</Text>
          <Button
            kind="second"
            label={LOGOUT_TEXT.label[language]}
            icon={<LogOut color={C.text} size={20} strokeWidth={1.8} />}
            onPress={askLogout}
          />
        </View>
      </View>
    </Modal>
  );
}

/** One language choice: a big button, with a tick when it is the chosen one. */
function LanguageChoice({
  label,
  chosen,
  onPress,
}: {
  label: string;
  chosen: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.choice, chosen && styles.choiceChosen]}
    >
      {chosen ? <Check color="#FFFFFF" size={18} strokeWidth={2} /> : null}
      <Text style={[styles.choiceText, chosen && styles.choiceTextChosen]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: SIZES.screenPadding,
  },
  sheet: {
    backgroundColor: C.page,
    borderRadius: SIZES.cardRadius,
    padding: SIZES.cardPadding,
    gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: C.text, fontSize: 22, fontWeight: '600' },
  close: {
    width: SIZES.minTap,
    height: SIZES.minTap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { color: C.softText, fontSize: 13, fontWeight: '600', marginTop: 6 },
  languageRow: { flexDirection: 'row', gap: 10 },
  choice: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.softText,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  choiceChosen: { backgroundColor: C.mainButton, borderColor: C.mainButton },
  choiceText: { color: C.text, fontSize: 16, fontWeight: '600' },
  choiceTextChosen: { color: '#FFFFFF' },
});
