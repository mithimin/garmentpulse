'use client';

// apps/web/components/PeopleList.tsx
//
// The "People" list used by the manager (workers and technicians) and the owner
// (managers). The manager can filter it with tabs (All, Workers, Technicians) and
// search by name. The owner sees only managers, so there are no role tabs for the
// owner, only the name search. The list is read with `list_people` and a person is
// banned with `ban_person` (docs/api-contract.md section 4.16). The list is read
// again every 5 seconds, so a new code signup or a ban shows up by itself.
// Owned by Mithi.

import { useEffect, useState } from 'react';
import type { ManagedPerson, Report, Technician } from '@garmentpulse/shared';
import { api } from '../lib/backend';
import { banFakePerson, listFakePeople } from '../auth/fakePeople';
import { Button } from './Button';
import { Card } from './Card';
import { InviteCodeLink } from './InviteCodeLink';
import { ConfirmDialog } from './LayoutDialogs';
import type { ConfirmRequest } from './LayoutDialogs';
import { AvailabilityLabel } from './StatusLabel';
import { initialsOf, technicianJobsDone, technicianLine } from './TechniciansPanel';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';
import type { ScreenTextKey } from '../language/screenText';

/** How often the list is read again, in milliseconds (the 5-second rule). */
const REFRESH_MS = 5000;

/** The role tabs. "all" shows everyone the caller may see. */
type RoleTab = 'all' | 'worker' | 'technician';

export function PeopleList(props: {
  mode: 'manager' | 'owner';
  /** Manager only: what the Technicians tab needs to show free or busy and the jobs. */
  work?: { technicians: readonly Technician[]; reports: readonly Report[] };
}) {
  const { language } = useLanguage();
  const [people, setPeople] = useState<ManagedPerson[]>([]);
  const [errorText, setErrorText] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [roleTab, setRoleTab] = useState<RoleTab>('all');
  const [query, setQuery] = useState('');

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
    if (api) await api.banPerson(person.id);
    else banFakePerson(person.id);
    setPeople(await readList());
  }

  /** The box in the middle of the screen; a failure is written inside it. */
  function askBan(person: ManagedPerson, name: string) {
    setConfirm({
      title: screenText('banPerson', language),
      text: screenText('banSure', language).replace('{name}', name),
      run: () => ban(person),
    });
  }

  // The dashboard's "View all technicians" link opens this tab straight away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'technician') {
      setRoleTab('technician');
    }
  }, []);

  // In the Technicians tab, each row also shows the technician's work.
  function workOf(person: ManagedPerson): Technician | undefined {
    if (roleTab !== 'technician' || person.banned) return undefined;
    return props.work?.technicians.find((t) => t.id === person.id);
  }

  // Apply the role tab first, then the name search (English or Bangla name, any case).
  const search = query.trim().toLowerCase();
  const visible = people
    .filter((p) => props.mode === 'owner' || roleTab === 'all' || p.role === roleTab)
    .filter(
      (p) =>
        search === '' ||
        p.display_name.toLowerCase().includes(search) ||
        (p.display_name_bn ?? '').toLowerCase().includes(search),
    )
    // Free technicians first, so the manager sees who can take a job.
    .sort(
      (a, b) =>
        Number(workOf(b)?.availability === 'free') - Number(workOf(a)?.availability === 'free'),
    );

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
      <InviteCodeLink role={props.mode} />
      {errorText ? (
        <p className="field-error" role="alert">
          {errorText}
        </p>
      ) : null}

      {props.mode === 'manager' ? (
        <div className="people-tabs" role="tablist">
          <TabButton
            tab="all"
            current={roleTab}
            onPick={setRoleTab}
            label={screenText('filterAll', language)}
          />
          <TabButton
            tab="worker"
            current={roleTab}
            onPick={setRoleTab}
            label={screenText('filterWorkers', language)}
          />
          <TabButton
            tab="technician"
            current={roleTab}
            onPick={setRoleTab}
            label={screenText('filterTechnicians', language)}
          />
        </div>
      ) : null}

      <label className="people-search">
        <span>{screenText('searchPeopleLabel', language)}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={screenText('searchPeopleLabel', language)}
        />
      </label>

      <Card className="card-list">
        {people.length === 0 ? (
          <p>{screenText('noPeople', language)}</p>
        ) : visible.length === 0 ? (
          <p>{screenText('searchPeopleNoMatch', language)}</p>
        ) : (
          <ul className="people-list">
            {visible.map((person) => {
              const technician = workOf(person);
              const name = (language === 'bn' && person.display_name_bn) || person.display_name;
              return (
                <li key={person.id}>
                  {technician ? (
                    <span className="avatar" aria-hidden="true">
                      {initialsOf(name, language)}
                    </span>
                  ) : null}
                  <div className="people-info">
                    <span className="people-name">{name}</span>
                    <span className="people-meta">
                      {screenText(roleKey(person.role), language)} ·{' '}
                      {screenText(person.banned ? 'bannedTag' : 'activeTag', language)}
                    </span>
                    {technician && props.work ? (
                      <>
                        <span className="people-meta">
                          {technicianLine(technician, props.work.reports, language)}
                        </span>
                        <span className="people-meta">
                          {technicianJobsDone(technician, props.work.reports, language)}
                        </span>
                      </>
                    ) : null}
                  </div>
                  {technician ? <AvailabilityLabel availability={technician.availability} /> : null}
                  {person.banned ? null : (
                    <Button kind="danger" onClick={() => askBan(person, name)}>
                      {screenText('banPerson', language)}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {confirm ? (
        <ConfirmDialog
          request={confirm}
          onClose={() => setConfirm(null)}
          onDone={() => setConfirm(null)}
        />
      ) : null}
    </>
  );
}

/** One role tab. The chosen one looks pressed. */
function TabButton(props: {
  tab: RoleTab;
  current: RoleTab;
  onPick: (tab: RoleTab) => void;
  label: string;
}) {
  const selected = props.current === props.tab;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={selected ? 'people-tab people-tab-on' : 'people-tab'}
      onClick={() => props.onPick(props.tab)}
    >
      {props.label}
    </button>
  );
}

function roleKey(role: ManagedPerson['role']): ScreenTextKey {
  if (role === 'technician') return 'roleTechnician';
  if (role === 'manager') return 'roleManager';
  return 'roleWorker';
}
