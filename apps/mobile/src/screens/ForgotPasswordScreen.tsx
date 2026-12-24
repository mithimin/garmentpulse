// apps/mobile/src/screens/ForgotPasswordScreen.tsx
//
// "Forgot password" for workers and technicians, in two small steps on one screen:
//   1. The person types their email and presses "Send code". Supabase Auth emails
//      a code. The screen always says "if this email has an account, a code was
//      sent", so nobody can find out which emails are registered.
//   2. The person types the code from the email and a new password, and presses
//      "Save password". They are then sent back to the login screen.
// A phone cannot open the website's reset link, which is why we use a typed code.
// (The code only shows up in the email if the "Reset password" email template in
// the Supabase dashboard contains the code. See the pull request for this task.)
// The Android back button goes back to the login screen.
// Owned by Rubaiya.

import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Eye, EyeOff, KeyRound, Lock, Mail, Send } from 'lucide-react-native';
import { getApiErrorCode } from '@garmentpulse/shared';
import type { ApiErrorCode } from '@garmentpulse/shared';
import { requestPasswordReset, resetPasswordWithCode } from '../auth/realAuth';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { Logo } from '../components/Logo';
import { useBackAction } from '../components/useBackAction';
import { useLanguage } from '../language/LanguageContext';
import { ERROR_TEXT, FORGOT_ERROR_TEXT, FORGOT_TEXT, LOGIN_TEXT } from '../language/screenText';
import { COLORS as C, SHARED_COLORS as S } from '../theme';

/** The soft cream of the login picture, so this screen feels like the same app. */
const PAGE_CREAM = '#F9EBDF';

type Props = {
  /** Called when the person wants to go back to the login screen. */
  onGoToLogin: () => void;
};

export function ForgotPasswordScreen({ onGoToLogin }: Props) {
  const { language } = useLanguage();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // Step 1 asks for the email. Step 2 asks for the code and the new password.
  const [codeSent, setCodeSent] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  // We keep the error CODE (not the sentence), so the sentence follows the language switch.
  const [errorCode, setErrorCode] = useState<ApiErrorCode | null>(null);

  useBackAction(onGoToLogin);

  async function handleSendCode() {
    if (loading) return;
    setErrorCode(null);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setCodeSent(true);
    } catch (error) {
      setErrorCode(getApiErrorCode(error));
    }
    setLoading(false);
  }

  async function handleSave() {
    if (loading) return;
    setErrorCode(null);
    setLoading(true);
    try {
      await resetPasswordWithCode({ email, code, password });
      setDone(true);
    } catch (error) {
      setErrorCode(getApiErrorCode(error));
    }
    setLoading(false);
  }

  // A sentence special to this screen if we have one, otherwise the general one.
  const errorWords = errorCode
    ? (FORGOT_ERROR_TEXT[errorCode] ??
      (errorCode in ERROR_TEXT
        ? ERROR_TEXT[errorCode as keyof typeof ERROR_TEXT]
        : ERROR_TEXT.UNKNOWN))
    : null;

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.switch}>
          <LanguageSwitch tone="onLight" />
        </View>

        <View style={styles.brand}>
          <Logo size={64} />
        </View>

        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {FORGOT_TEXT.title[language]}
          </Text>

          {done ? (
            <Text style={styles.help} accessibilityRole="alert">
              {FORGOT_TEXT.passwordChanged[language]}
            </Text>
          ) : (
            <>
              <Text style={styles.help}>
                {codeSent ? FORGOT_TEXT.codeSent[language] : FORGOT_TEXT.emailHelp[language]}
              </Text>

              <View style={styles.field}>
                <Mail color={C.mainButton} size={22} strokeWidth={1.8} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder={LOGIN_TEXT.emailLabel[language]}
                  placeholderTextColor={S.inputHint}
                  accessibilityLabel={LOGIN_TEXT.emailLabel[language]}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  editable={!loading && !codeSent}
                />
              </View>

              {codeSent && (
                <>
                  <View style={styles.field}>
                    <KeyRound color={C.mainButton} size={22} strokeWidth={1.8} />
                    <TextInput
                      style={styles.input}
                      value={code}
                      onChangeText={setCode}
                      placeholder={FORGOT_TEXT.codeLabel[language]}
                      placeholderTextColor={S.inputHint}
                      accessibilityLabel={FORGOT_TEXT.codeLabel[language]}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      editable={!loading}
                    />
                  </View>

                  <View style={styles.field}>
                    <Lock color={C.mainButton} size={22} strokeWidth={1.8} />
                    <TextInput
                      style={styles.input}
                      value={password}
                      onChangeText={setPassword}
                      placeholder={FORGOT_TEXT.newPasswordHint[language]}
                      placeholderTextColor={S.inputHint}
                      accessibilityLabel={FORGOT_TEXT.newPasswordLabel[language]}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      textContentType="newPassword"
                      editable={!loading}
                      onSubmitEditing={handleSave}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword
                          ? LOGIN_TEXT.hidePassword[language]
                          : LOGIN_TEXT.showPassword[language]
                      }
                      hitSlop={10}
                      onPress={() => setShowPassword((shown) => !shown)}
                    >
                      {showPassword ? (
                        <Eye color={C.softText} size={22} strokeWidth={1.8} />
                      ) : (
                        <EyeOff color={C.softText} size={22} strokeWidth={1.8} />
                      )}
                    </Pressable>
                  </View>
                </>
              )}

              {errorWords && (
                <View style={styles.errorBox} accessibilityRole="alert">
                  <Text style={styles.errorText}>{errorWords[language]}</Text>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                onPress={codeSent ? handleSave : handleSendCode}
                disabled={loading}
                style={({ pressed }) => [
                  styles.button,
                  pressed && styles.buttonPressed,
                  loading && styles.buttonDisabled,
                ]}
              >
                {codeSent ? (
                  <KeyRound color={C.mainButtonText} size={22} strokeWidth={1.8} />
                ) : (
                  <Send color={C.mainButtonText} size={22} strokeWidth={1.8} />
                )}
                <Text style={styles.buttonText}>
                  {loading
                    ? LOGIN_TEXT.loading[language]
                    : codeSent
                      ? FORGOT_TEXT.savePassword[language]
                      : FORGOT_TEXT.sendCode[language]}
                </Text>
              </Pressable>
            </>
          )}

          <Pressable
            accessibilityRole="link"
            onPress={onGoToLogin}
            disabled={loading}
            style={styles.backRow}
          >
            <Text style={styles.backLink}>{FORGOT_TEXT.backToLogin[language]}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: PAGE_CREAM },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 48 },
  switch: { position: 'absolute', top: 44, right: 16 },
  brand: { alignItems: 'center', marginBottom: 16 },
  card: {
    marginHorizontal: 36,
    backgroundColor: '#FBF3EB',
    borderColor: '#F1E3D6',
    borderWidth: 1,
    borderRadius: 30,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 12,
    shadowColor: C.bar,
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  title: { color: C.text, fontSize: 21, fontWeight: '700', textAlign: 'center', marginBottom: 10 },
  help: { color: C.text, fontSize: 15, lineHeight: 24, textAlign: 'center', marginBottom: 14 },
  field: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FCF6F0',
    borderColor: '#EAD9CC',
    borderWidth: 1,
    borderRadius: 999,
    marginBottom: 10,
  },
  input: { flex: 1, height: '100%', fontSize: 15, color: C.text },
  errorBox: {
    backgroundColor: S.errorBackground,
    borderColor: S.errorBorder,
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    marginBottom: 14,
  },
  errorText: { color: S.errorText, fontSize: 15, lineHeight: 24 },
  button: {
    height: 50,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: C.mainButton,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: C.mainButtonText, fontSize: 16, fontWeight: '600' },
  backRow: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  backLink: { color: '#5B94D3', fontSize: 15, fontWeight: '600' },
});
