// apps/mobile/src/screens/technician/RepairCostScreen.tsx
//
// The form where a technician sends the repair cost of ONE job (docs/api-contract.md 4.8).
// The technician writes the amount and what the money was for, then picks two
// photos: the invoice (the shop's bill) and the receipt (proof of payment).
// When both are sent, the app:
//   1. uploads each photo into the technician's own folder (uploadExpensePhoto),
//   2. calls submit_expense with the two photo paths (api.submitExpense).
// The backend decides if the cost is approved now or waits for the owner.
// Nothing is checked twice here: the server has the final say, and a refusal
// is shown as a friendly sentence.
// Owned by Rubaiya.

import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Send } from 'lucide-react-native';
import {
  EXPENSE_PHOTO_TYPES,
  MAX_EXPENSE_AMOUNT,
  MAX_EXPENSE_PHOTO_BYTES,
  MAX_EXPENSE_REASON_LENGTH,
  getApiErrorCode,
  uploadExpensePhoto,
} from '@garmentpulse/shared';
import type { ExpensePhotoType, PartType, Profile, Report } from '@garmentpulse/shared';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { api, supabase } from '../../backend/supabase';
import { useLanguage } from '../../language/LanguageContext';
import { COST_ERROR_TEXT, COST_TEXT, ERROR_TEXT } from '../../language/screenText';
import { COLORS as C, SHARED_COLORS as S, SIZES } from '../../theme';

type Props = {
  profile: Profile;
  job: Report;
  /** Goes back to the job page. */
  onDone: () => void;
};

/** A photo the technician picked, with the bytes ready to upload. */
type ChosenPhoto = { data: ArrayBuffer; contentType: ExpensePhotoType; uri: string };

/** The amount: a number above 0, at most 2 decimals, at most the backend's maximum. */
function parseAmount(text: string): number | null {
  const clean = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const value = Number(clean);
  if (value <= 0 || value > MAX_EXPENSE_AMOUNT) return null;
  return value;
}

export function RepairCostScreen({ profile, job, onDone }: Props) {
  const { language } = useLanguage();
  const [partTypes, setPartTypes] = useState<PartType[] | null>(null);
  const [partId, setPartId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState('');
  const [reason, setReason] = useState('');
  const [invoice, setInvoice] = useState<ChosenPhoto | null>(null);
  const [receipt, setReceipt] = useState<ChosenPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  // The part list, loaded once. The technician must pick one of these.
  useEffect(() => {
    api
      .listPartTypes()
      .then(setPartTypes)
      .catch(() => setPartTypes([]));
  }, []);

  /** Opens the photo library and keeps the picked photo if it is a JPG or PNG under 5 MB. */
  async function pickPhoto(setPhoto: (photo: ChosenPhoto) => void) {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    const type = (asset.mimeType ?? 'image/jpeg').toLowerCase();
    const size = asset.fileSize ?? 0;
    if (
      !(EXPENSE_PHOTO_TYPES as readonly string[]).includes(type) ||
      size > MAX_EXPENSE_PHOTO_BYTES
    ) {
      setMessage({ text: COST_TEXT.photoNotAllowed[language], ok: false });
      return;
    }
    const response = await fetch(asset.uri);
    const data = await response.arrayBuffer();
    setPhoto({ data, contentType: type as ExpensePhotoType, uri: asset.uri });
    setMessage(null);
  }

  /** Checks the form, uploads both photos, then sends the cost. */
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
    if (!invoice || !receipt) {
      setMessage({ text: COST_TEXT.needBothPhotos[language], ok: false });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const invoicePath = await uploadExpensePhoto(supabase, {
        technicianId: profile.id,
        data: invoice.data,
        contentType: invoice.contentType,
      });
      const receiptPath = await uploadExpensePhoto(supabase, {
        technicianId: profile.id,
        data: receipt.data,
        contentType: receipt.contentType,
      });
      const expense = await api.submitExpense({
        reportId: job.id,
        partTypeId: partId,
        amount,
        reason: cleanReason,
        invoicePath,
        receiptPath,
      });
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

  return (
    <ScrollView contentContainerStyle={styles.content}>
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
          editable={!saving}
        />

        <Text style={styles.label}>{COST_TEXT.reasonLabel[language]}</Text>
        <TextInput
          style={styles.input}
          value={reason}
          onChangeText={setReason}
          placeholder={COST_TEXT.reasonPlaceholder[language]}
          maxLength={MAX_EXPENSE_REASON_LENGTH}
          editable={!saving}
        />
      </Card>

      <Card>
        <PhotoRow
          label={COST_TEXT.invoiceLabel[language]}
          photo={invoice}
          disabled={saving}
          onPick={() => pickPhoto(setInvoice)}
          chosenText={COST_TEXT.photoChosen[language]}
          missingText={COST_TEXT.photoMissing[language]}
          pickText={COST_TEXT.pickPhoto[language]}
        />
        <PhotoRow
          label={COST_TEXT.receiptLabel[language]}
          photo={receipt}
          disabled={saving}
          onPick={() => pickPhoto(setReceipt)}
          chosenText={COST_TEXT.photoChosen[language]}
          missingText={COST_TEXT.photoMissing[language]}
          pickText={COST_TEXT.pickPhoto[language]}
        />
      </Card>

      {message && (
        <View
          style={message.ok ? styles.okBox : styles.errorBox}
          accessibilityRole={message.ok ? 'text' : 'alert'}
        >
          <Text style={message.ok ? styles.okText : styles.errorText}>{message.text}</Text>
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

type PhotoRowProps = {
  label: string;
  photo: ChosenPhoto | null;
  disabled: boolean;
  onPick: () => void;
  chosenText: string;
  missingText: string;
  pickText: string;
};

/** One photo line: the name, whether a photo is chosen, and a button to choose it. */
function PhotoRow({
  label,
  photo,
  disabled,
  onPick,
  chosenText,
  missingText,
  pickText,
}: PhotoRowProps) {
  return (
    <View style={styles.photoRow}>
      <View style={styles.photoText}>
        <Text style={styles.label}>{label}</Text>
        <Text style={photo ? styles.chosen : styles.missing}>
          {photo ? chosenText : missingText}
        </Text>
      </View>
      <Button
        label={pickText}
        kind="second"
        disabled={disabled}
        onPress={onPick}
        icon={<Camera color={C.text} size={18} strokeWidth={1.8} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
  photoRow: { gap: 10, marginTop: 8 },
  photoText: { gap: 2 },
  chosen: { color: C.text, fontSize: 15 },
  missing: { color: C.softText, fontSize: 15 },
  okBox: {
    backgroundColor: S.inputBackground,
    borderColor: S.inputBorder,
    borderWidth: 1,
    borderRadius: SIZES.inputRadius,
    padding: 12,
  },
  okText: { color: C.text, fontSize: 15, lineHeight: 24 },
  errorBox: {
    backgroundColor: S.errorBackground,
    borderColor: S.errorBorder,
    borderWidth: 1,
    borderRadius: SIZES.inputRadius,
    padding: 12,
  },
  errorText: { color: S.errorText, fontSize: 15, lineHeight: 24 },
});
