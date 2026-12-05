// apps/mobile/src/components/ChatPanel.tsx
//
// The help chat shown on the worker's and the technician's "Help" tab (GP-54, GP-55).
// The person types a question, and the answer comes from the stand-in chatbot in
// packages/shared (chatbotAnswer). Nothing is saved and nothing is sent to the
// database: when the real chatbot exists, only the answer line changes.

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Send } from 'lucide-react-native';
import { chatbotAnswer } from '@garmentpulse/shared';
import type { ChatRole } from '@garmentpulse/shared';
import { Button } from './Button';
import { useLanguage } from '../language/LanguageContext';
import { CHAT_TEXT } from '../language/chatText';
import { COLORS as C, SHARED_COLORS as S, SIZES } from '../theme';

type Message = { id: number; from: 'me' | 'bot'; text: string };

type Props = { role: ChatRole };

export function ChatPanel({ role }: Props) {
  const { language } = useLanguage();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);

  function send() {
    const clean = question.trim();
    if (clean.length === 0) return;
    const answer = chatbotAnswer(role, clean)[language];
    const base = messages.length;
    setMessages([
      ...messages,
      { id: base, from: 'me', text: clean },
      { id: base + 1, from: 'bot', text: answer },
    ]);
    setQuestion('');
  }

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={[styles.bubble, styles.bot]}>
          <Text style={styles.bubbleText}>{CHAT_TEXT.greeting[language]}</Text>
        </View>
        {messages.map((message) => (
          <View
            key={message.id}
            style={[styles.bubble, message.from === 'me' ? styles.me : styles.bot]}
          >
            <Text style={message.from === 'me' ? styles.bubbleTextMe : styles.bubbleText}>
              {message.text}
            </Text>
          </View>
        ))}
        <Text style={styles.note}>{CHAT_TEXT.suggestionNote[language]}</Text>
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={question}
          onChangeText={setQuestion}
          placeholder={CHAT_TEXT.placeholder[language]}
          onSubmitEditing={send}
        />
        <Button
          label={CHAT_TEXT.send[language]}
          icon={<Send color={C.mainButtonText} size={20} strokeWidth={1.8} />}
          onPress={send}
          disabled={question.trim().length === 0}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: SIZES.screenPadding, gap: 12 },
  list: { gap: 10, paddingBottom: 12 },
  bubble: { borderRadius: SIZES.inputRadius, padding: 12, maxWidth: '85%' },
  bot: { backgroundColor: S.inputBorder, alignSelf: 'flex-start' },
  me: { backgroundColor: C.mainButton, alignSelf: 'flex-end' },
  bubbleText: { color: C.text, fontSize: 16, lineHeight: 24 },
  // The person's own bubbles are dark brown, so their text must be light to be readable.
  bubbleTextMe: { color: C.mainButtonText, fontSize: 16, lineHeight: 24 },
  note: { color: C.softText, fontSize: 13, marginTop: 4 },
  inputRow: { gap: 8 },
  input: {
    color: C.text,
    fontSize: 17,
    borderColor: C.softText,
    borderWidth: 1,
    borderRadius: SIZES.inputRadius,
    paddingHorizontal: 12,
    minHeight: 48,
    backgroundColor: '#fff',
  },
});
