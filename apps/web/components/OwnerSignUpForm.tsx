'use client';

// apps/web/components/OwnerSignUpForm.tsx
//
// Owner sign-up (page /owner-signup, tasks GP-92 and GP-94). First it asks "Do
// you have an existing factory?". No: it makes the account, and the factory is
// created on the next page (/owner-onboarding). Yes: a partner types the factory
// name and the owner code and is an owner of it straight away.
// docs/api-contract.md 4.10 and 4.19.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  ChevronRight,
  KeyRound,
  Mail,
  ShieldCheck,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { CardBrand, LoginShell, PasswordField, PillField } from './LoginParts';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence } from '../language/errorText';
import { screenText } from '../language/screenText';

export function OwnerSignUpForm() {
  const { signUp, signUpOwner } = useAuth();
  const [existing, setExisting] = useState<boolean | null>(null);
  const [factoryName, setFactoryName] = useState('');
  const [code, setCode] = useState('');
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
      if (existing) {
        await signUp({ fullName, email, password, code, factoryName });
        router.replace('/owner');
      } else {
        await signUpOwner({ fullName, email, password });
        router.replace('/owner-onboarding');
      }
    } catch (error) {
      setErrorText(errorSentence(error, language));
      setBusy(false);
    }
  }

  if (existing === null) {
    return (
      <LoginShell tall>
        <CardBrand title={screenText('haveFactoryQuestion', language)} />
        <div className="lc-form" style={{ display: 'grid', gap: 12 }}>
          <p className="lc-switch" style={{ justifyContent: 'center' }}>
            {screenText('haveFactoryHelp', language)}
          </p>
          <button className="lc-submit" type="button" onClick={() => setExisting(true)}>
            <KeyRound aria-hidden="true" strokeWidth={2} />
            {screenText('yesWord', language)}
          </button>
          <button className="lc-submit" type="button" onClick={() => setExisting(false)}>
            <Building2 aria-hidden="true" strokeWidth={2} />
            {screenText('noWord', language)}
          </button>
        </div>
        <p className="lc-switch" style={{ justifyContent: 'center' }}>
          {screenText('haveAccount', language)}{' '}
          <a href="/owner-login">{screenText('loginLink', language)}</a>
        </p>
      </LoginShell>
    );
  }

  return (
    <LoginShell tall>
      <CardBrand title={screenText('ownerAccountTitle', language)} />
      <form className="lc-form" onSubmit={handleSubmit} noValidate>
        {existing ? (
          <>
            <PillField
              icon={<Building2 strokeWidth={1.8} />}
              label={screenText('factoryNameLabel', language)}
              autoComplete="organization"
              placeholder={screenText('factoryNameHint', language)}
              maxLength={80}
              value={factoryName}
              onChange={(e) => setFactoryName(e.target.value)}
            />
            <PillField
              icon={<KeyRound strokeWidth={1.8} />}
              label={screenText('ownerCodeLabel', language)}
              autoComplete="off"
              spellCheck={false}
              placeholder={screenText('ownerCodeHint', language)}
              maxLength={20}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </>
        ) : null}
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
