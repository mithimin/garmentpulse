// apps/mobile/src/components/ChatPanel.tsx
//
// The help chat shown on the worker's and the technician's "Help" tab (GP-54, GP-55).
// The person types a question, and the chatbot server answers with the help of an
// AI (askAssistant, docs/api-contract.md section 4.11, GP-57). The chat is saved
// on the phone for each person, so old chats stay there. The AI may also offer to do
// work (send a report, accept or finish a job, send a repair cost). Nothing is done
// until the person presses Yes. A worker also gets a button to the report form.

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Send } from 'lucide-react-native';
import {
  MAX_ASSISTANT_MESSAGE_LENGTH,
  askAssistantWithActions,
  getApiErrorCode,
  readYesNo,
} from '@garmentpulse/shared';
import type { PhoneAction } from '@garmentpulse/shared';
import { supabase } from '../backend/supabase';
import { Button } from './Button';
import { useKeyboardHeight } from './useKeyboardHeight';
import { describeAction, runAction } from '../data/assistantActions';
import { useReports } from '../data/ReportsContext';
import { useLanguage } from '../language/LanguageContext';
import { CHAT_CONFIRM_TEXT, CHAT_TEXT } from '../language/chatText';
import { COST_ERROR_TEXT, ERROR_TEXT } from '../language/screenText';
import { COLORS as C, SHARED_COLORS as S, SIZES } from '../theme';

type Message = {
  id: number;
  from: 'me' | 'bot';
  text: string;
  /** Work the AI offers to do. */
  actions?: PhoneAction[];
  /** How many of them are done. */
  doneCount?: number;
  /** Set once the person said No, or all of it is done. Empty = still asking. */
  outcome?: 'done' | 'part' | 'no';
};

type Props = {
  role: 'worker' | 'technician';
  /** The logged-in person's id: each person keeps their own saved chat on this phone. */
  personId: string;
  /** Worker only: opens the place where a problem is reported. */
  onGoReport?: () => void;
};

// The old chat is kept on the phone, one saved chat for each person.
function chatKey(personId: string) {
  return `garmentpulse-help-chat-${personId}`;
}

export function ChatPanel({ personId, onGoReport }: Props) {
  const { language } = useLanguage();
  const keyboardHeight = useKeyboardHeight();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState<'busy' | 'unavailable' | null>(null);
  const { refresh } = useReports();
  // True while the work is being done, so Yes cannot be pressed twice.
  const [doing, setDoing] = useState(false);
  const [workProblem, setWorkProblem] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // Load the saved chat once. If storage fails, the chat simply starts empty.
  useEffect(() => {
    AsyncStorage.getItem(chatKey(personId))
      .then((saved) => {
        if (!saved) return;
        // An old offer is never done later: the work may have changed since.
        setMessages(
          (JSON.parse(saved) as Message[]).map((m) =>
            m.actions && !m.outcome ? { ...m, outcome: m.doneCount ? 'part' : 'no' } : m,
          ),
        );
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [personId]);

  // Save after every change, but only after the saved chat has been loaded.
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(chatKey(personId), JSON.stringify(messages)).catch(() => {});
  }, [messages, loaded, personId]);

  async function send() {
    const clean = question.trim();
    if (clean.length === 0 || waiting || doing) return;
    // A typed yes or no answers the offer on screen, the same as its buttons.
    const offer = messages.find((m) => m.actions && !m.outcome);
    const said = offer ? readYesNo(clean) : null;
    if (offer && said) {
      setQuestion('');
      setFailure(null);
      if (said === 'yes') void doAll(offer);
      else update(offer.id, { outcome: offer.doneCount ? 'part' : 'no' });
      return;
    }
    // A new question means No to any offer still waiting.
    const before: Message[] = messages.map((m) =>
      m.actions && !m.outcome ? { ...m, outcome: m.doneCount ? 'part' : 'no' } : m,
    );
    setWorkProblem(null);
    const mine: Message = { id: before.length, from: 'me', text: clean };
    setMessages([...before, mine]);
    setQuestion('');
    setFailure(null);
    setWaiting(true);
    try {
      const { reply, actions } = await askAssistantWithActions<PhoneAction>(supabase, {
        message: clean,
        language,
        history: before.map((m) => ({
          from: m.from === 'me' ? 'user' : 'assistant',
          // The AI must know whether its offer was really done.
          text: m.actions ? `${m.text} [${m.outcome === 'done' ? 'done' : 'not done'}]` : m.text,
        })),
      });
      setMessages([
        ...before,
        mine,
        {
          id: before.length + 1,
          from: 'bot',
          text: reply,
          ...(actions.length ? { actions } : {}),
        },
      ]);
    } catch (error) {
      // Put the question back so it can be sent again.
      setMessages(before);
      setQuestion(clean);
      setFailure(getApiErrorCode(error) === 'ASSISTANT_BUSY' ? 'busy' : 'unavailable');
    } finally {
      setWaiting(false);
    }
  }

  const update = (id: number, change: Partial<Message>) =>
    setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...change } : m)));

  // Yes: do the work one piece at a time. After a failure, Yes again starts where
  // it stopped.
  async function doAll(message: Message) {
    const actions = message.actions ?? [];
    let done = message.doneCount ?? 0;
    setDoing(true);
    setWorkProblem(null);
    try {
      while (done < actions.length) {
        await runAction(actions[done]!);
        done += 1;
        update(message.id, { doneCount: done });
      }
      update(message.id, { outcome: 'done' });
    } catch (error) {
      const code = getApiErrorCode(error);
      const words =
        code === 'INVALID_INPUT'
          ? CHAT_CONFIRM_TEXT.badInput
          : actions[done]?.kind === 'submit_expense' && COST_ERROR_TEXT[code]
            ? COST_ERROR_TEXT[code]!
            : code in ERROR_TEXT
              ? ERROR_TEXT[code as keyof typeof ERROR_TEXT]
              : ERROR_TEXT.UNKNOWN;
      setWorkProblem(words[language]);
    } finally {
      setDoing(false);
      void refresh();
    }
  }

  // The empty space under the page is as tall as the keyboard, so the box stays above it.
  return (
    <View style={[styles.page, { paddingBottom: keyboardHeight + SIZES.screenPadding }]}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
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
            {message.actions?.map((action, i) => (
              <Text key={i} style={styles.work}>
                • {describeAction(action, language)}
              </Text>
            ))}
            {message.actions && !message.outcome && (
              <View style={styles.confirm}>
                {workProblem && (
                  <Text style={styles.bubbleText} accessibilityRole="alert">
                    {workProblem}
                  </Text>
                )}
                <Button
                  label={CHAT_CONFIRM_TEXT[doing ? 'doing' : 'yes'][language]}
                  onPress={() => void doAll(message)}
                  disabled={doing}
                />
                <Button
                  label={CHAT_CONFIRM_TEXT.no[language]}
                  kind="second"
                  onPress={() => update(message.id, { outcome: message.doneCount ? 'part' : 'no' })}
                  disabled={doing}
                />
              </View>
            )}
            {message.outcome && (
              <Text style={styles.work}>
                {
                  CHAT_CONFIRM_TEXT[message.outcome === 'no' ? 'notDone' : message.outcome][
                    language
                  ]
                }
              </Text>
            )}
          </View>
        ))}
        {waiting && <Text style={styles.note}>{CHAT_TEXT.thinking[language]}</Text>}
        {failure && (
          <Text style={styles.bubbleText} accessibilityRole="alert">
            {CHAT_TEXT[failure][language]}
          </Text>
        )}
        {onGoReport && messages.length > 0 && (
          <Button label={CHAT_TEXT.goReport[language]} kind="second" onPress={onGoReport} />
        )}
        <Text style={styles.note}>{CHAT_TEXT.suggestionNote[language]}</Text>
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={question}
          onChangeText={setQuestion}
          placeholder={CHAT_TEXT.placeholder[language]}
          onSubmitEditing={send}
          maxLength={MAX_ASSISTANT_MESSAGE_LENGTH}
          editable={!waiting && !doing}
        />
        <Button
          label={CHAT_TEXT.send[language]}
          icon={<Send color={C.mainButtonText} size={20} strokeWidth={1.8} />}
          onPress={send}
          disabled={waiting || doing || question.trim().length === 0}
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
  work: { color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '600', marginTop: 8 },
  confirm: { gap: 8, marginTop: 10 },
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
