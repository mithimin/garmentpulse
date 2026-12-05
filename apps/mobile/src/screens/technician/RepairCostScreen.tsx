// apps/mobile/src/screens/technician/RepairCostScreen.tsx
//
// The form where a technician sends the repair cost of ONE job (docs/api-contract.md 4.8).
// The technician picks the part, writes the amount and what the money was for. No
// photos are needed any more. When the form is sent, the app calls submit_expense
// (api.submitExpense). The backend decides if the cost is approved now (at or under
// the part's limit) or waits for the owner. Nothing is checked twice here: the server has the final say, and
// a refusal is shown as a friendly sentence.
// Owned by Rubaiya.

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useKeyboardHeight } from '../../components/useKeyboardHeight';
import { Send } from 'lucide-react-native';
import {
  EXPENSE_WAITING_ON_OWNER_LABEL,
  MAX_EXPENSE_AMOUNT,
  MAX_EXPENSE_REASON_LENGTH,
  getApiErrorCode,
} from '@garmentpulse/shared';
import type { PartType, Profile, Report } from '@garmentpulse/shared';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { api } from '../../backend/supabase';
import { useLanguage } from '../../language/LanguageContext';
import { formatDateTime } from '../../language/format';
import { machineName, personName } from '../../language/localNames';
import { machinePlace } from '../../language/machinePlace';
import { COST_ERROR_TEXT, COST_TEXT, ERROR_TEXT, TECH_TEXT } from '../../language/screenText';
import { COLORS as C, SHARED_COLORS as S, SIZES, STATUS_COLORS } from '../../theme';

type Props = {
  profile: Profile;
  job: Report;
  /** Goes back to the job page. */
  onDone: () => void;
};

/** The amount: a number above 0, at most 2 decimals, at most the backend's maximum. */
function parseAmount(text: string): number | null {
  const clean = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const value = Number(clean);
  if (value <= 0 || value > MAX_EXPENSE_AMOUNT) return null;
  return value;
}

export function RepairCostScreen({ job, onDone }: Props) {
  const { language } = useLanguage();
  const keyboardHeight = useKeyboardHeight();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // When a box is tapped, scroll the form down so the box is above the keyboard.
  const scrollToBottom = () =>
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
  const [partTypes, setPartTypes] = useState<PartType[] | null>(null);
  const [partId, setPartId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  // True after a cost was sent and is still waiting for the owner (GP-53).
  const [waitingOnOwner, setWaitingOnOwner] = useState(false);

  // The part list, loaded once. The technician must pick one of these.
  useEffect(() => {
    api
      .listPartTypes()
      .then(setPartTypes)
      .catch(() => setPartTypes([]));
  }, []);

  /** Checks the form, then sends the cost. */
  async function send() {
    if (saving) return;
    const amount = parseAmount(amountText);
    const cleanReason = reason.trim();
    if (!partId) {
      setMessage({ text: COST_TEXT.needPart[language], ok: false });
      return;
    }
    if (amount === null) {
      setMessage({ text: COST_TEXT.needAmount[language], ok: false });
      return;
    }
    if (cleanReason.length === 0 || cleanReason.length > MAX_EXPENSE_REASON_LENGTH) {
      setMessage({ text: COST_TEXT.needReason[language], ok: false });
      return;
    }

    setSaving(true);
    setMessage(null);
    setWaitingOnOwner(false);
    try {
      const expense = await api.submitExpense({
        reportId: job.id,
        partTypeId: partId,
        amount,
        reason: cleanReason,
      });
      setWaitingOnOwner(expense.status === 'waiting');
      setMessage({
        text:
          expense.status === 'approved'
            ? COST_TEXT.sentApproved[language]
            : COST_TEXT.sentWaiting[language],
        ok: true,
      });
    } catch (error) {
      const code = getApiErrorCode(error);
      const friendly = COST_ERROR_TEXT[code] ?? ERROR_TEXT.UNKNOWN;
      setMessage({ text: friendly[language], ok: false });
    } finally {
      setSaving(false);
    }
  }

  // The empty space at the bottom is as tall as the keyboard, so the form can scroll above it.
  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: keyboardHeight + 40 }]}
      keyboardShouldPersistTaps="handled"
    >
      {/* The job's details: these are copied into the receipt the manager sees. */}
      <Card>
        <Text style={styles.title}>{COST_TEXT.jobDetailsTitle[language]}</Text>
        <Text style={styles.machine}>
          {machineName(job.machine, language)}
          {job.machine.code ? `  ·  ${job.machine.code}` : ''}
        </Text>
        {machinePlace(job.machine, language) ? (
          <Text style={styles.value}>
            {TECH_TEXT.whereLabel[language]}: {machinePlace(job.machine, language)}
          </Text>
        ) : null}
        <Text style={styles.label}>{TECH_TEXT.problemLabel[language]}</Text>
        <Text style={styles.value}>{job.description}</Text>
        <Text style={styles.label}>{TECH_TEXT.reportedByLabel[language]}</Text>
        <Text style={styles.value}>{personName(job.reported_by, language)}</Text>
        <Text style={styles.label}>{TECH_TEXT.reportedAtLabel[language]}</Text>
        <Text style={styles.value}>{formatDateTime(job.created_at, language)}</Text>
      </Card>

      <Card>
        <Text style={styles.title}>{COST_TEXT.costTitle[language]}</Text>
        <Text style={styles.hint}>{COST_TEXT.costHint[language]}</Text>

        <Text style={styles.label}>{COST_TEXT.partLabel[language]}</Text>
        <View style={styles.partRow}>
          {partTypes === null ? (
            <Text style={styles.hint}>{COST_TEXT.partLoading[language]}</Text>
          ) : (
            partTypes.map((part) => {
              const chosen = part.id === partId;
              return (
                <Pressable
                  key={part.id}
                  disabled={saving}
                  onPress={() => setPartId(part.id)}
                  style={[styles.partChip, chosen && styles.partChipChosen]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                >
                  <Text style={[styles.partChipText, chosen && styles.partChipTextChosen]}>
                    {part.name}
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>

        <Text style={styles.label}>{COST_TEXT.amountLabel[language]}</Text>
        <TextInput
          style={styles.input}
          value={amountText}
          onChangeText={setAmountText}
          placeholder={COST_TEXT.amountPlaceholder[language]}
          keyboardType="decimal-pad"
          onFocus={scrollToBottom}
          editable={!saving}
        />

        <Text style={styles.label}>{COST_TEXT.reasonLabel[language]}</Text>
        <TextInput
          style={styles.input}
          value={reason}
          onChangeText={setReason}
          placeholder={COST_TEXT.reasonPlaceholder[language]}
          maxLength={MAX_EXPENSE_REASON_LENGTH}
          onFocus={scrollToBottom}
          editable={!saving}
        />
      </Card>

      {message && (
        <View
          style={message.ok ? styles.okBox : styles.errorBox}
          accessibilityRole={message.ok ? 'text' : 'alert'}
        >
          <Text style={message.ok ? styles.okText : styles.errorText}>{message.text}</Text>
          {message.ok && waitingOnOwner ? (
            <Text style={styles.waitingLabel}>{EXPENSE_WAITING_ON_OWNER_LABEL[language]}</Text>
          ) : null}
        </View>
      )}

      <Button
        label={saving ? COST_TEXT.sending[language] : COST_TEXT.submitButton[language]}
        icon={saving ? undefined : <Send color={C.mainButtonText} size={20} strokeWidth={1.8} />}
        onPress={send}
        disabled={saving}
      />
      <Button label={COST_TEXT.backToJob[language]} kind="second" onPress={onDone} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  partRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  partChip: {
    borderWidth: 1,
    borderColor: S.inputBorder,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
  },
  partChipChosen: { backgroundColor: C.mainButton, borderColor: C.mainButton },
  partChipText: { fontSize: 15, color: C.text },
  partChipTextChosen: { color: C.mainButtonText, fontWeight: '600' },
  content: { padding: SIZES.screenPadding, gap: 18 },
  title: { color: C.text, fontSize: 20, fontWeight: '600' },
  machine: { color: C.text, fontSize: 18, fontWeight: '600', marginTop: 8 },
  value: { color: C.text, fontSize: 15, lineHeight: 24, marginTop: 2 },
  hint: { color: C.softText, fontSize: 15, lineHeight: 24, marginTop: 6 },
  label: { color: C.softText, fontSize: 13, fontWeight: '600', marginTop: 14 },
  input: {
    color: C.text,
    fontSize: 17,
    borderColor: C.softText,
    borderWidth: 1,
    borderRadius: SIZES.inputRadius,
    paddingHorizontal: 12,
    minHeight: 48,
    marginTop: 6,
  },
  okBox: {
    backgroundColor: STATUS_COLORS.resolved.background,
    borderRadius: SIZES.inputRadius,
    padding: 12,
  },
  okText: { color: STATUS_COLORS.resolved.text, fontSize: 15, lineHeight: 24 },
  waitingLabel: { color: C.text, fontSize: 15, fontWeight: '600', marginTop: 6 },
  errorBox: {
    backgroundColor: S.errorBackground,
    borderColor: S.errorBorder,
    borderWidth: 1,
    borderRadius: SIZES.inputRadius,
    padding: 12,
  },
  errorText: { color: S.errorText, fontSize: 15, lineHeight: 24 },
});
