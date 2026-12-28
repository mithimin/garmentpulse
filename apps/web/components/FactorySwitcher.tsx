'use client';

// apps/web/components/FactorySwitcher.tsx
//
// The owner's factory menu in the top bar (task GP-94): the name of the factory
// being shown; click it to see the others, switch, create a new one, or join one
// with an owner code. After a change the page is loaded again, so every list
// belongs to the new factory.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Building2, Check, ChevronDown, KeyRound, Plus } from 'lucide-react';
import { ApiError, isFactoryPhone } from '@garmentpulse/shared';
import type { MyFactory, Profile } from '@garmentpulse/shared';
import { useAuth } from '../auth/AuthContext';
import { addFactory, joinFactory, myFactories, switchFactory } from '../data/factoriesApi';
import { errorSentence, joinErrorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';
import { localizeDigits, typedNumber } from '../language/format';
import { hintText } from '../language/hintText';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field, TextInput } from './Field';

export function FactorySwitcher() {
  const { profile, adoptProfile } = useAuth();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [factories, setFactories] = useState<MyFactory[]>([]);
  const [dialog, setDialog] = useState<'create' | 'join' | null>(null);
  const [errorText, setErrorText] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  // A click anywhere outside closes the list.
  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !wrapRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  if (!profile) return null;
  const person = profile;

  function show(next: Profile) {
    adoptProfile(next);
    window.location.assign('/owner');
  }

  function toggle() {
    setOpen(!open);
    if (open) return;
    setErrorText('');
    myFactories(person)
      .then(setFactories)
      .catch((error) => setErrorText(errorSentence(error, language)));
  }

  async function choose(factory: MyFactory) {
    if (factory.current) {
      setOpen(false);
      return;
    }
    try {
      show(await switchFactory(person, factory.id));
    } catch (error) {
      setErrorText(errorSentence(error, language));
    }
  }

  const item = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    padding: '10px 12px',
    border: 'none',
    background: 'none',
    cursor: 'pointer',
    textAlign: 'left' as const,
    color: 'inherit',
    font: 'inherit',
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', minWidth: 0 }}>
      <button
        type="button"
        className="factory-title"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={screenText('myFactories', language)}
        onClick={toggle}
      >
        <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />
        <span className="factory-switch-name">
          {person.factory?.name ?? screenText('myFactories', language)}
        </span>
        <ChevronDown size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      {open ? (
        <div
          role="region"
          aria-label={screenText('myFactories', language)}
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 260,
            maxHeight: 360,
            overflowY: 'auto',
            background: '#ffffff',
            color: '#1f2937',
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            boxShadow: '0 8px 20px rgba(15, 23, 42, 0.2)',
            zIndex: 60,
          }}
        >
          {errorText ? (
            <p className="field-error" role="alert" style={{ padding: '8px 12px', margin: 0 }}>
              {errorText}
            </p>
          ) : null}
          {factories.map((factory) => (
            <button
              key={factory.id}
              type="button"
              style={{ ...item, fontWeight: factory.current ? 700 : 400 }}
              aria-current={factory.current}
              onClick={() => void choose(factory)}
            >
              <span style={{ width: 16 }}>
                {factory.current ? <Check size={16} aria-hidden="true" /> : null}
              </span>
              {factory.name}
            </button>
          ))}
          <div style={{ borderTop: '1px solid #e2e8f0' }}>
            <button
              type="button"
              style={item}
              onClick={() => {
                setOpen(false);
                setDialog('create');
              }}
            >
              <Plus size={16} aria-hidden="true" />
              {screenText('addFactory', language)}
            </button>
            <button
              type="button"
              style={item}
              onClick={() => {
                setOpen(false);
                setDialog('join');
              }}
            >
              <KeyRound size={16} aria-hidden="true" />
              {screenText('haveOwnerCode', language)}
            </button>
          </div>
        </div>
      ) : null}
      {dialog ? (
        <FactoryDialog kind={dialog} person={person} onDone={show} onClose={closeDialog} />
      ) : null}
    </div>
  );
}

function FactoryDialog({
  kind,
  person,
  onDone,
  onClose,
}: {
  kind: 'create' | 'join';
  person: Profile;
  onDone: (next: Profile) => void;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);
  const title = screenText(kind === 'create' ? 'addFactory' : 'joinFactoryTitle', language);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (kind === 'create' && phone.trim() !== '' && !isFactoryPhone(phone)) {
      setErrorText(screenText('phoneWrong', language));
      return;
    }
    setBusy(true);
    setErrorText('');
    try {
      onDone(
        kind === 'create'
          ? await addFactory(person, name, location, phone)
          : await joinFactory(person, name, code),
      );
    } catch (error) {
      setErrorText(
        error instanceof ApiError && error.code === 'NAME_TAKEN'
          ? screenText('factoryNameTaken', language)
          : (kind === 'create' ? errorSentence : joinErrorSentence)(error, language),
      );
      setBusy(false);
    }
  }

  return (
    <Dialog label={title} onClose={onClose}>
      <h2>{title}</h2>
      <form onSubmit={handleSubmit} noValidate>
        <Field
          label={screenText('factoryNameLabel', language)}
          hint={hintText(kind === 'create' ? 'factoryName' : 'joinFactoryName', language)}
        >
          {(id) => (
            <TextInput
              id={id}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        {kind === 'create' ? (
          <>
            <Field
              label={screenText('locationLabel', language)}
              hint={hintText('location', language)}
            >
              {(id) => (
                <TextInput
                  id={id}
                  maxLength={200}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              )}
            </Field>
            <Field label={screenText('phoneLabel', language)} hint={hintText('phone', language)}>
              {(id) => (
                <TextInput
                  id={id}
                  type="tel"
                  maxLength={20}
                  value={localizeDigits(phone, language)}
                  onChange={(e) => setPhone(typedNumber(e.target, language))}
                />
              )}
            </Field>
          </>
        ) : (
          <Field
            label={screenText('ownerCodeLabel', language)}
            hint={hintText('ownerCode', language)}
          >
            {(id) => (
              <TextInput
                id={id}
                autoComplete="off"
                maxLength={20}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
          </Field>
        )}
        {errorText ? (
          <p className="field-error" role="alert">
            {errorText}
          </p>
        ) : null}
        <Button kind="main" type="submit" disabled={busy}>
          {screenText(kind === 'create' ? 'createFactoryButton' : 'joinFactoryButton', language)}
        </Button>{' '}
        <Button onClick={onClose}>{screenText('cancelWord', language)}</Button>
      </form>
    </Dialog>
  );
}
