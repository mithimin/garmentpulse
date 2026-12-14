'use client';

// apps/web/components/OwnerSignUpForm.tsx
//
// The "Create your account" form for a new factory owner (page /owner-signup,
// task GP-92). It only makes the account: the factory is created on the next
// page (/owner-onboarding). docs/api-contract.md 4.10. It looks like the sign-up
// page (components/LoginParts.tsx and app/login.css).

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Mail, ShieldCheck, UserPlus, UserRound } from 'lucide-react';
import { CardBrand, LoginShell, PasswordField, PillField } from './LoginParts';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence } from '../language/errorText';
import { screenText } from '../language/screenText';

export function OwnerSignUpForm() {
  const { signUpOwner } = useAuth();
  const { language } = useLanguage();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // A short password gets its own clear sentence, like on the sign-up page.
    if (password !== '' && password.length < 6) {
      setErrorText(screenText('passwordTooShort', language));
      return;
    }
    setBusy(true);
    setErrorText('');
    try {
      await signUpOwner({ fullName, email, password });
      router.replace('/owner-onboarding');
    } catch (error) {
      setErrorText(errorSentence(error, language));
      setBusy(false);
    }
  }

  return (
    <LoginShell tall>
      <CardBrand title={screenText('ownerAccountTitle', language)} />
      <form className="lc-form" onSubmit={handleSubmit} noValidate>
        <PillField
          icon={<UserRound strokeWidth={1.8} />}
          label={screenText('fullNameLabel', language)}
          autoComplete="name"
          placeholder={screenText('fullNameHint', language)}
          maxLength={80}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <PillField
          icon={<Mail strokeWidth={1.8} />}
          label={screenText('emailLabel', language)}
          type="email"
          autoComplete="username"
          placeholder={screenText('emailAddressHint', language)}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label={screenText('passwordLabel', language)}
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
          <UserPlus aria-hidden="true" strokeWidth={2} />
          {busy ? screenText('loading', language) : screenText('ownerAccountButton', language)}
        </button>
      </form>
      <div className="lc-or">
        <span>{screenText('orWord', language)}</span>
      </div>
      <p className="lc-switch">
        {screenText('haveAccount', language)}{' '}
        {/* A plain link (full page load), like the other portal switches. */}
        <a href="/owner-login">{screenText('loginLink', language)}</a>
        <ChevronRight aria-hidden="true" strokeWidth={2.2} />
      </p>
      <p className="lc-secure">
        <ShieldCheck aria-hidden="true" strokeWidth={1.8} />
        {screenText('secureNote', language)}
      </p>
    </LoginShell>
  );
}
