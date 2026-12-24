'use client';

// apps/web/components/OwnersCard.tsx
//
// The owners of the factory being shown (docs/api-contract.md 4.19). The creator
// can make a one-time owner code for a partner and can remove a partner.

import { useCallback, useEffect, useState } from 'react';
import type { FactoryOwner, InviteCode } from '@garmentpulse/shared';
import { useAuth } from '../auth/AuthContext';
import {
  createInviteCode as fakeCreateCode,
  listInviteCodes as fakeCodes,
} from '../auth/fakeAccounts';
import { factoryOwners, removeOwner } from '../data/factoriesApi';
import { errorSentence } from '../language/errorText';
import { formatDateTime } from '../language/format';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';
import { api } from '../lib/backend';
import { Button } from './Button';
import { Card } from './Card';
import { CopyCodeButton } from './CopyCodeButton';
import { Dialog } from './Dialog';

export function OwnersCard() {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const [owners, setOwners] = useState<FactoryOwner[]>([]);
  const [codes, setCodes] = useState<InviteCode[]>([]);
  const [removing, setRemoving] = useState<FactoryOwner | null>(null);
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);
  const closeDialog = useCallback(() => setRemoving(null), []);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      setOwners(await factoryOwners(profile));
      // The database already lists only this factory's codes; the fake list is filtered here.
      const all = api
        ? await api.listInviteCodes()
        : fakeCodes().filter((c) => c.factory_name === profile.factory?.name);
      setCodes(all.filter((c) => c.role === 'owner'));
    } catch (error) {
      setErrorText(errorSentence(error, language));
    }
  }, [profile, language]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!profile) return null;
  const person = profile;
  const isCreator = owners.some((o) => o.email === person.email && o.is_creator);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setErrorText('');
    try {
      await action();
      await load();
    } catch (error) {
      setErrorText(errorSentence(error, language));
    }
    setBusy(false);
  }

  const makeOwnerCode = () =>
    run(async () => {
      if (api) await api.createInviteCode('owner');
      else fakeCreateCode('owner', null, person.factory?.name);
    });

  return (
    <Card className="card-list code-card">
      <h2>{screenText('ownersTitle', language)}</h2>
      <ul className="code-list">
        {owners.map((owner) => (
          <li key={owner.id}>
            <span>
              {owner.display_name} ({owner.email})
            </span>
            <span className="code-note">
              {screenText(owner.is_creator ? 'creatorWord' : 'partnerWord', language)}
            </span>
            {isCreator && !owner.is_creator ? (
              <Button kind="danger" small onClick={() => setRemoving(owner)} disabled={busy}>
                {screenText('removeOwner', language)}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {isCreator ? (
        <>
          <p>{screenText('ownerCodeHelp', language)}</p>
          <Button kind="main" onClick={() => void makeOwnerCode()} disabled={busy}>
            {screenText('makeOwnerCode', language)}
          </Button>
          <ul className="code-list">
            {codes.map((item) => (
              <li key={item.code}>
                <span className="code">{item.code}</span>
                <span className="code-note">
                  {screenText('codeValidUntil', language)}{' '}
                  {formatDateTime(item.expires_at, language)}
                </span>
                <CopyCodeButton code={item.code} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {errorText ? (
        <p className="field-error" role="alert">
          {errorText}
        </p>
      ) : null}
      {removing ? (
        <Dialog label={screenText('removeOwner', language)} onClose={closeDialog}>
          <h2>{removing.display_name}</h2>
          <p>{screenText('removeOwnerSure', language)}</p>
          <Button
            kind="danger"
            onClick={() => {
              const target = removing;
              setRemoving(null);
              void run(() => removeOwner(person, target.id));
            }}
          >
            {screenText('removeOwner', language)}
          </Button>{' '}
          <Button onClick={closeDialog}>{screenText('cancelWord', language)}</Button>
        </Dialog>
      ) : null}
    </Card>
  );
}
