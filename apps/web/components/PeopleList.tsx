'use client';

// apps/web/components/PeopleList.tsx
//
// The "People" list used by the manager (workers and technicians) and the owner
// (managers). It reads the list with `list_people` and bans or unbans one person
// with `set_person_banned` (docs/api-contract.md section 4.16). The list is read
// again every 5 seconds, so a new code signup or a ban shows up by itself.
// Owned by Mithi.

import { useEffect, useState } from 'react';
import type { ManagedPerson } from '@garmentpulse/shared';
import { api } from '../lib/backend';
import { Button } from './Button';
import { Card } from './Card';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';
import type { ScreenTextKey } from '../language/screenText';

/** How often the list is read again, in milliseconds (the 5-second rule). */
const REFRESH_MS = 5000;

export function PeopleList(props: { mode: 'manager' | 'owner' }) {
  const { language } = useLanguage();
  const [people, setPeople] = useState<ManagedPerson[]>([]);
  const [errorText, setErrorText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!api) return;
      try {
        const list = await api.listPeople();
        if (alive) setPeople(list);
      } catch (error) {
        if (alive) setErrorText(errorSentence(error, language));
      }
    }
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [language]);

  async function toggle(person: ManagedPerson) {
    if (!api) return;
    setBusyId(person.id);
    setErrorText('');
    try {
      await api.setPersonBanned(person.id, !person.banned);
      setPeople(await api.listPeople());
    } catch (error) {
      setErrorText(errorSentence(error, language));
    }
    setBusyId(null);
  }

  const help = screenText(
    props.mode === 'manager' ? 'peopleHelpManager' : 'peopleHelpOwner',
    language,
  );

  return (
    <>
      <div className="greeting">
        <h1>{screenText('menuPeople', language)}</h1>
        <p className="greeting-line">{help}</p>
      </div>
      {!api ? (
        <p className="field-error" role="alert">
          {screenText('noPeople', language)}
        </p>
      ) : null}
      {errorText ? (
        <p className="field-error" role="alert">
          {errorText}
        </p>
      ) : null}
      <Card className="card-list">
        {people.length === 0 ? (
          <p>{screenText('noPeople', language)}</p>
        ) : (
          <ul className="code-list">
            {people.map((person) => (
              <li key={person.id}>
                <span>{(language === 'bn' && person.display_name_bn) || person.display_name}</span>
                <span className="code-note">
                  {screenText(roleKey(person.role), language)} ·{' '}
                  {screenText(person.banned ? 'bannedTag' : 'activeTag', language)}
                </span>
                <Button kind="main" onClick={() => toggle(person)} disabled={busyId === person.id}>
                  {screenText(person.banned ? 'unbanPerson' : 'banPerson', language)}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function roleKey(role: ManagedPerson['role']): ScreenTextKey {
  if (role === 'technician') return 'roleTechnician';
  if (role === 'manager') return 'roleManager';
  return 'roleWorker';
}
