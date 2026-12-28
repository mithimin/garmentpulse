'use client';

// apps/web/components/CreateFactoryForm.tsx
//
// Onboarding (page /owner-onboarding, task GP-92): an owner whose account has no
// garment factory yet is asked whether to create one, then types its name,
// location and phone number. The database makes them the owner
// (docs/api-contract.md 4.10).

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { isFactoryPhone } from '@garmentpulse/shared';
import { Building2, KeyRound, MapPin, Phone } from 'lucide-react';
import { CardBrand, LoginShell, PillField } from './LoginParts';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence, joinErrorSentence } from '../language/errorText';
import { screenText } from '../language/screenText';
import { localizeDigits, typedNumber } from '../language/format';
import { hintText } from '../language/hintText';

export function CreateFactoryForm() {
  const { profile, ready, hasOwnerAccount, createFactory, joinAsOwner, logOut } = useAuth();
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const { language } = useLanguage();
  const router = useRouter();

  const [allowed, setAllowed] = useState(false);
  const [started, setStarted] = useState(false);
  const [factoryName, setFactoryName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);

  // Somebody with a factory goes to their pages; nobody logged in goes to login.
  useEffect(() => {
    if (!ready) return;
    if (profile) {
      router.replace('/owner');
      return;
    }
    void hasOwnerAccount().then((yes) => {
      if (yes) setAllowed(true);
      else router.replace('/owner-login');
    });
  }, [ready, profile, hasOwnerAccount, router]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!joining && phone.trim() !== '' && !isFactoryPhone(phone)) {
      setErrorText(screenText('phoneWrong', language));
      return;
    }
    setBusy(true);
    setErrorText('');
    try {
      // The effect above then moves on to /owner.
      if (joining) await joinAsOwner(factoryName, code);
      else await createFactory({ factoryName, location, phone });
    } catch (error) {
      setErrorText((joining ? joinErrorSentence : errorSentence)(error, language));
      setBusy(false);
    }
  }

  if (!allowed) {
    return (
      <LoginShell tall>
        <CardBrand title={screenText('loading', language)} />
      </LoginShell>
    );
  }

  return (
    <LoginShell tall>
      <CardBrand
        title={screenText(
          joining ? 'joinFactoryTitle' : started ? 'createFactoryTitle' : 'noFactoryTitle',
          language,
        )}
      />
      {started ? (
        <form className="lc-form" onSubmit={handleSubmit} noValidate>
          <PillField
            icon={<Building2 strokeWidth={1.8} />}
            label={screenText('factoryNameLabel', language)}
            hint={hintText(joining ? 'joinFactoryName' : 'factoryName', language)}
            autoComplete="organization"
            placeholder={screenText('factoryNameHint', language)}
            maxLength={80}
            value={factoryName}
            onChange={(e) => setFactoryName(e.target.value)}
          />
          {joining ? (
            <PillField
              icon={<KeyRound strokeWidth={1.8} />}
              label={screenText('ownerCodeLabel', language)}
              hint={hintText('ownerCode', language)}
              autoComplete="off"
              spellCheck={false}
              placeholder={screenText('ownerCodeHint', language)}
              maxLength={20}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          ) : (
            <>
              <PillField
                icon={<MapPin strokeWidth={1.8} />}
                label={screenText('locationLabel', language)}
                hint={hintText('location', language)}
                autoComplete="street-address"
                placeholder={screenText('locationHint', language)}
                maxLength={200}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <PillField
                icon={<Phone strokeWidth={1.8} />}
                label={screenText('phoneLabel', language)}
                hint={hintText('phone', language)}
                type="tel"
                autoComplete="tel"
                placeholder={screenText('phoneHint', language)}
                maxLength={20}
                value={localizeDigits(phone, language)}
                onChange={(e) => setPhone(typedNumber(e.target, language))}
              />
            </>
          )}
          {errorText ? (
            <p className="lc-error" role="alert">
              {errorText}
            </p>
          ) : null}
          <button className="lc-submit" type="submit" disabled={busy}>
            <Building2 aria-hidden="true" strokeWidth={2} />
            {busy
              ? screenText('loading', language)
              : screenText(joining ? 'joinFactoryButton' : 'createFactoryButton', language)}
          </button>
        </form>
      ) : (
        <div className="lc-form lc-choices">
          <p className="lc-switch" style={{ justifyContent: 'center' }}>
            {screenText('noFactoryQuestion', language)}
          </p>
          <button className="lc-submit" type="button" onClick={() => setStarted(true)}>
            <Building2 aria-hidden="true" strokeWidth={2} />
            {screenText('createFactoryStart', language)}
          </button>
          <button
            className="lc-submit"
            type="button"
            onClick={() => {
              setJoining(true);
              setStarted(true);
            }}
          >
            <KeyRound aria-hidden="true" strokeWidth={2} />
            {screenText('haveOwnerCode', language)}
          </button>
        </div>
      )}
      <p className="lc-switch" style={{ justifyContent: 'center' }}>
        {/* A plain link (full page load) after logging out. */}
        <a href="/owner-login" onClick={logOut}>
          {screenText('logOut', language)}
        </a>
      </p>
    </LoginShell>
  );
}
