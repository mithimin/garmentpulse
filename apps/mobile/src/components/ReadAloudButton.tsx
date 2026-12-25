// apps/mobile/src/components/ReadAloudButton.tsx
//
// A button that reads some words out loud, in the language the app is showing, for
// people who find reading hard. It uses the voice that is already on the phone, so
// nothing is sent to the internet by us. Pressing it again stops the reading. If the
// phone has no voice for the language (some phones have no Bangla voice), it says so.
// Owned by Rubaiya.

import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import { Square, Volume2 } from 'lucide-react-native';
import { useLanguage } from '../language/LanguageContext';
import { READ_TEXT } from '../language/screenText';
import { COLORS as C } from '../theme';
import { Button } from './Button';

export function ReadAloudButton({ text }: { text: string }) {
  const { language } = useLanguage();
  const [reading, setReading] = useState(false);
  const [noVoice, setNoVoice] = useState(false);

  // Stop talking when the words change or the person leaves the screen.
  useEffect(() => {
    setNoVoice(false);
    return () => {
      Speech.stop().catch(() => {});
      setReading(false);
    };
  }, [text, language]);

  async function press() {
    if (reading) {
      setReading(false);
      Speech.stop().catch(() => {});
      return;
    }
    // Some phones give an empty list although they can speak, so only a list
    // that has voices, but none for this language, counts as "no voice".
    const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
    if (voices.length > 0 && !voices.some((v) => v.language.toLowerCase().startsWith(language))) {
      setNoVoice(true);
      return;
    }
    setReading(true);
    const finished = () => setReading(false);
    Speech.speak(text, {
      language: language === 'bn' ? 'bn-BD' : 'en-US',
      rate: 0.95,
      onDone: finished,
      onStopped: finished,
      onError: finished,
    });
  }

  const Icon = reading ? Square : Volume2;
  return (
    <View style={styles.wrap}>
      <Button
        kind="second"
        label={READ_TEXT[reading ? 'stop' : 'listen'][language]}
        icon={<Icon color={C.text} size={20} strokeWidth={1.8} />}
        onPress={press}
      />
      {noVoice && <Text style={styles.note}>{READ_TEXT.noVoice[language]}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6, marginTop: 8 },
  note: { color: C.softText, fontSize: 13, textAlign: 'center' },
});
