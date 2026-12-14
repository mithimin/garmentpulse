'use client';

// apps/web/components/PeopleList.tsx
//
// The "People" list used by the manager (workers and technicians) and the owner
// (managers). It reads the list with `list_people` and bans one person
// with `ban_person` (docs/api-contract.md section 4.16). The list is read
// again every 5 seconds, so a new code signup or a ban shows up by itself.
// Owned by Mithi.

import { useEffect, useState } from 'react';
import type { ManagedPerson } from '@garmentpulse/shared';
import { api } from '../lib/backend';
import { banFakePerson, listFakePeople } from '../auth/fakePeople';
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

  // The real list (api) or the fake list in this browser (no backend connected).
  const readList = () => (api ? api.listPeople() : Promise.resolve(listFakePeople(props.mode)));

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const list = await readList();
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
    // readList only depends on props.mode, which never changes on this page.
  }, [language, props.mode]);

  // A ban is final: only active people get a Ban button.
  async function ban(person: ManagedPerson) {
    setBusyId(person.id);
    setErrorText('');
    try {
      if (api) await api.banPerson(person.id);
      else banFakePerson(person.id);
      setPeople(await readList());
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
                {person.banned ? null : (
                  <Button kind="main" onClick={() => ban(person)} disabled={busyId === person.id}>
                    {screenText('banPerson', language)}
                  </Button>
                )}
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
