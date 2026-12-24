'use client';

// apps/web/components/ForgotPasswordForms.tsx
//
// The two screens of "Forgot password" for managers and the owner:
//   - ForgotPasswordForm: the person types their email and asks for a link.
//   - ResetPasswordForm: the person types a new password after opening the link.
// The look matches the login page (components/LoginParts.tsx). The logic is in
// auth/passwordReset.ts. Owned by Mithi.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { KeyRound, Mail, Send } from 'lucide-react';
import { CardBrand, LoginShell, PasswordField, PillField } from './LoginParts';
import { requestPasswordReset, setNewPassword } from '../auth/passwordReset';
import type { PortalRole } from '../auth/passwordReset';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence } from '../language/errorText';
import { screenText } from '../language/screenText';
import { hintText } from '../language/hintText';

/** Where the "Back to login" link goes for this role. */
function loginPath(role: PortalRole): string {
  return role === 'owner' ? '/owner-login' : '/login';
}

export function ForgotPasswordForm({ role }: { role: PortalRole }) {
  const { language } = useLanguage();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrorText('');
    try {
      await requestPasswordReset(email, role);
      setSent(true);
    } catch (error) {
      setErrorText(errorSentence(error, language));
    }
    setBusy(false);
  }

  return (
    <LoginShell activeRole={role}>
      <CardBrand title={screenText('forgotTitle', language)} />
      <p className="lc-switch">{screenText('forgotHelp', language)}</p>
      {sent ? (
        <p className="lc-switch" role="status">
          {screenText('resetLinkSent', language)}
        </p>
      ) : (
        <form className="lc-form" onSubmit={handleSubmit} noValidate>
          <PillField
            icon={<Mail strokeWidth={1.8} />}
            label={screenText('emailLabel', language)}
            hint={hintText('loginEmail', language)}
            type="email"
            autoComplete="username"
            placeholder={screenText('emailAddressHint', language)}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errorText ? (
            <p className="lc-error" role="alert">
              {errorText}
            </p>
          ) : null}
          <button className="lc-submit" type="submit" disabled={busy}>
            <Send aria-hidden="true" strokeWidth={2} />
            {busy ? screenText('loading', language) : screenText('sendResetLink', language)}
          </button>
        </form>
      )}
      <p className="lc-switch">
        {/* A plain link (full page load), so the right login storage is used. */}
        <a href={loginPath(role)}>{screenText('backToLogin', language)}</a>
      </p>
    </LoginShell>
  );
}

export function ResetPasswordForm({ role }: { role: PortalRole }) {
  const { language } = useLanguage();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrorText('');
    try {
      await setNewPassword(password);
      setDone(true);
    } catch (error) {
      setErrorText(errorSentence(error, language));
    }
    setBusy(false);
  }

  return (
    <LoginShell activeRole={role}>
      <CardBrand title={screenText('resetTitle', language)} />
      {done ? (
        <p className="lc-switch" role="status">
          {screenText('passwordChanged', language)}
        </p>
      ) : (
        <>
          <p className="lc-switch">{screenText('resetHelp', language)}</p>
          <form className="lc-form" onSubmit={handleSubmit} noValidate>
            <PasswordField
              label={screenText('newPasswordLabel', language)}
              hint={hintText('newPassword', language)}
              autoComplete="new-password"
              placeholder={screenText('passwordPlainHint', language)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errorText ? (
              <p className="lc-error" role="alert">
                {errorText}
              </p>
            ) : null}
            <button className="lc-submit" type="submit" disabled={busy}>
              <KeyRound aria-hidden="true" strokeWidth={2} />
              {busy ? screenText('loading', language) : screenText('savePassword', language)}
            </button>
          </form>
        </>
      )}
      <p className="lc-switch">
        <a href={loginPath(role)}>{screenText('backToLogin', language)}</a>
      </p>
    </LoginShell>
  );
}
