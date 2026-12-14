'use client';

// apps/web/components/AdminPanel.tsx
//
// The /admin page: a login, then the list of factories. The admin makes a factory
// and its pass key, or a new key for an old factory (docs/api-contract.md 4.18).
// A key is shown once, so its box closes only with the Done button.

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Mail } from 'lucide-react';
import type { AdminFactory, FactoryKey } from '@garmentpulse/shared';
import { Button } from './Button';
import { Card } from './Card';
import { DataTable } from './DataTable';
import { Dialog } from './Dialog';
import { Field, TextInput } from './Field';
import { CardBrand, LoginShell, PasswordField, PillField } from './LoginParts';
import { LoadingMessage } from './StateMessage';
import { TopBar } from './TopBar';
import * as admin from '../data/adminApi';
import { adminText } from '../language/adminText';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';

export function AdminPanel() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void admin.restoreAdmin().then(setLoggedIn);
  }, []);

  if (loggedIn === null) {
    return (
      <main className="page">
        <LoadingMessage />
      </main>
    );
  }
  if (!loggedIn) return <AdminLogin onDone={() => setLoggedIn(true)} />;
  return (
    <AdminFactories
      onLogOut={() => {
        void admin.logOutAdmin().then(() => setLoggedIn(false));
      }}
    />
  );
}

/** Turns a failed admin call into a friendly sentence. */
function useProblemText() {
  const { language } = useLanguage();
  return (error: unknown) => {
    const code = error instanceof Error ? error.message : '';
    if (code === 'NOT_ALLOWED') return adminText('notAdmin', language);
    if (code === 'NAME_TAKEN') return adminText('nameTaken', language);
    return errorSentence(error, language);
  };
}

function AdminLogin({ onDone }: { onDone: () => void }) {
  const { language } = useLanguage();
  const problemText = useProblemText();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      await admin.loginAdmin(email, password);
      onDone();
    } catch (error) {
      setProblem(problemText(error));
      setBusy(false);
    }
  }

  return (
    <LoginShell>
      <CardBrand title={adminText('loginTitle', language)} />
      <form className="lc-form" onSubmit={handleSubmit} noValidate>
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
          autoComplete="current-password"
          placeholder={screenText('passwordPlainHint', language)}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {problem ? (
          <p className="lc-error" role="alert">
            {problem}
          </p>
        ) : null}
        <button className="lc-submit" type="submit" disabled={busy}>
          {busy ? screenText('loading', language) : screenText('loginButton', language)}
        </button>
      </form>
    </LoginShell>
  );
}

function AdminFactories({ onLogOut }: { onLogOut: () => void }) {
  const { language } = useLanguage();
  const t = (key: Parameters<typeof adminText>[0]) => adminText(key, language);
  const problemText = useProblemText();
  const [factories, setFactories] = useState<AdminFactory[] | null>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<AdminFactory | null>(null);
  const [shown, setShown] = useState<FactoryKey | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      setFactories(await admin.listFactories());
    } catch (error) {
      setProblem(error);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Runs one change, shows the new key, then reads the list again. */
  async function run(change: () => Promise<FactoryKey>) {
    setBusy(true);
    setProblem(null);
    try {
      const result = await change();
      setCopied(false);
      setShown(result);
      setName('');
      await load();
    } catch (error) {
      setProblem(error);
    }
    setAsking(null);
    setBusy(false);
  }

  async function copy(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
    } catch {
      // Copying is blocked: the key is on the screen to type by hand.
    }
  }

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB');
  const keyState = (factory: AdminFactory) =>
    t(
      factory.key_state === 'used'
        ? 'stateUsed'
        : factory.key_state === 'waiting'
          ? 'stateWaiting'
          : 'stateNone',
    );

  return (
    <>
      <TopBar onLogOut={onLogOut} />
      <main className="page">
        <Card>
          <h1>{t('title')}</h1>
          <p>{t('intro')}</p>
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => admin.createFactory(name));
            }}
          >
            <Field label={t('newName')}>
              {(id) => (
                <TextInput
                  id={id}
                  value={name}
                  maxLength={80}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
            </Field>
            <Button
              kind="main"
              type="submit"
              style={{ alignSelf: 'flex-start' }}
              disabled={busy || name.trim() === ''}
            >
              {t('create')}
            </Button>
          </form>
          {problem ? (
            <p className="field-error" role="alert">
              {problemText(problem)}
            </p>
          ) : null}
        </Card>

        <Card>
          {factories === null ? (
            <LoadingMessage />
          ) : (
            <DataTable stack>
              <thead>
                <tr>
                  <th>{t('name')}</th>
                  <th>{t('made')}</th>
                  <th>{t('plan')}</th>
                  <th>{t('owner')}</th>
                  <th>{t('keyState')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {factories.map((factory) => (
                  <tr key={factory.id}>
                    <td data-label={t('name')}>{factory.name}</td>
                    <td data-label={t('made')}>{date(factory.created_at)}</td>
                    <td data-label={t('plan')}>
                      {t(factory.plan === 'paid' ? 'planPaid' : 'planFree')}
                    </td>
                    <td data-label={t('owner')}>{t(factory.has_owner ? 'ownerYes' : 'ownerNo')}</td>
                    <td data-label={t('keyState')}>{keyState(factory)}</td>
                    <td className="actions">
                      <Button small onClick={() => setAsking(factory)} disabled={busy}>
                        {t('newKey')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </Card>
      </main>

      {asking ? (
        <Dialog label={t('confirmTitle')} onClose={() => setAsking(null)}>
          <h2>{t('confirmTitle')}</h2>
          <p>
            <strong>{asking.name}</strong>
          </p>
          <p className="dialog-sub">{t('confirmText')}</p>
          <div className="dialog-actions">
            <Button onClick={() => setAsking(null)}>{screenText('cancel', language)}</Button>
            <Button
              kind="main"
              disabled={busy}
              onClick={() => void run(() => admin.newFactoryKey(asking.id))}
            >
              {t('newKey')}
            </Button>
          </div>
        </Dialog>
      ) : null}

      {shown ? (
        // Not closed by Escape or a click outside: the key cannot be shown again.
        <Dialog label={t('keyTitle')} onClose={() => {}}>
          <h2>{shown.factory.name}</h2>
          <p className="dialog-sub">{t('keyOnce')}</p>
          <p className="code" style={{ fontSize: 24, textAlign: 'center' }}>
            {shown.key}
          </p>
          <div className="dialog-actions">
            <Button onClick={() => void copy(shown.key)}>{t(copied ? 'copied' : 'copy')}</Button>
            <Button kind="main" onClick={() => setShown(null)}>
              {t('done')}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
