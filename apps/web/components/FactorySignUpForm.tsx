'use client';

// apps/web/components/FactorySignUpForm.tsx
//
// The "Register your factory" form (page /owner-signup, tasks GP-68 and GP-89).
// The person types the factory's name and pass key (both given by a team admin),
// their own name, an email and a password. The database checks the key and makes
// this person the factory's owner (docs/api-contract.md 4.10). It looks like the
// sign-up page
// (components/LoginParts.tsx and app/login.css).

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, ChevronRight, KeyRound, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { CardBrand, LoginShell, PasswordField, PillField } from './LoginParts';
import { useAuth } from '../auth/AuthContext';
import { homePathFor } from '../auth/homePath';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence } from '../language/errorText';
import { screenText } from '../language/screenText';

export function FactorySignUpForm() {
  const { signUpFactory } = useAuth();
  const { language } = useLanguage();
  const router = useRouter();

  const [factoryName, setFactoryName] = useState('');
  const [factoryKey, setFactoryKey] = useState('');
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
      const person = await signUpFactory({ factoryName, factoryKey, fullName, email, password });
      router.replace(homePathFor(person.role));
    } catch (error) {
      setErrorText(errorSentence(error, language));
      setBusy(false);
    }
  }

  return (
    <LoginShell tall>
      <CardBrand title={screenText('registerFactoryTitle', language)} />
      <form className="lc-form" onSubmit={handleSubmit} noValidate>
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
          label={screenText('factoryKeyLabel', language)}
          autoComplete="off"
          spellCheck={false}
          placeholder={screenText('factoryKeyHint', language)}
          maxLength={40}
          value={factoryKey}
          onChange={(e) => setFactoryKey(e.target.value)}
        />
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
          <Building2 aria-hidden="true" strokeWidth={2} />
          {busy ? screenText('loading', language) : screenText('registerFactoryButton', language)}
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
