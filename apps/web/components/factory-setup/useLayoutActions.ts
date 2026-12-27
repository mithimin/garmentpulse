'use client';

// apps/web/components/factory-setup/useLayoutActions.ts
//
// What happens when a button is pressed: which box opens, removing things,
// bringing them back, and what to say when something goes wrong.

import { useState } from 'react';
import type { FactoryMachine } from '@garmentpulse/shared';
import type { ConfirmRequest, FormRequest } from '../LayoutDialogs';
import { deleteMachineForEver, removeMachines } from '../../data/removeFromLayout';
import { REFRESH_EVENT } from '../../data/useBackendData';
import { errorSentence } from '../../language/errorText';
import { localizeDigits } from '../../language/format';
import { personName } from '../../language/localNames';
import { useLayoutText } from './useLayoutText';

export type Problem = { key: string; text: string } | null;

/** `reload` reads the lists again. */
export function useLayoutActions(reload: () => unknown) {
  const { language, t } = useLayoutText();
  const [form, setForm] = useState<FormRequest | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [problem, setProblem] = useState<Problem>(null);

  /** For the one-click actions (remove, bring back). */
  async function act(key: string, run: () => Promise<unknown>) {
    setProblem(null);
    try {
      await run();
    } catch (error) {
      setProblem({ key, text: errorSentence(error, language) });
    }
    await reload();
  }

  function done() {
    setForm(null);
    setConfirm(null);
    setProblem(null);
    // The lists and the "assign a machine" notice read again.
    window.dispatchEvent(new Event(REFRESH_EVENT));
  }

  const askDelete = (name: string, run: () => Promise<unknown>) =>
    setConfirm({
      title: t('deleteForever'),
      text: t('confirmDelete').replace('{name}', name),
      run,
    });

  /** The "Delete for ever" button on a machine that is still in use. */
  function askDeleteMachine(machine: FactoryMachine, name: string) {
    setProblem(null);
    const parts = [t('confirmDelete').replace('{name}', name)];
    if (machine.worker) {
      parts.push(t('willNeedMachine').replace('{names}', personName(machine.worker, language)));
    }
    setConfirm({
      title: t('deleteForever'),
      text: parts.join(' '),
      blocked: machine.code_waiting ? t('takenOnRemove') : undefined,
      run: () => deleteMachineForEver(machine),
    });
  }

  /**
   * Every removal opens a box in the middle of the screen first; anything that goes
   * wrong is written in that box. Machines that go with it are taken from their
   * workers, and the box says who will need a new one.
   */
  function askRemove(
    name: string,
    machines: FactoryMachine[],
    then: (() => Promise<unknown>) | null,
  ) {
    setProblem(null);
    const parts = [t('removeAsk').replace('{name}', name)];
    // For a single machine the question already names it.
    if (then && machines.length > 0) {
      const count = localizeDigits(String(machines.length), language);
      parts.push(t('removeWarning').replace('{count}', count));
    }
    const names = machines.flatMap((m) => (m.worker ? [personName(m.worker, language)] : []));
    if (names.length > 0) parts.push(t('willNeedMachine').replace('{names}', names.join(', ')));
    setConfirm({
      title: t('remove'),
      text: parts.join(' '),
      blocked: machines.some((m) => m.code_waiting) ? t('takenOnRemove') : undefined,
      run: async () => {
        await removeMachines(machines);
        await then?.();
      },
    });
  }

  return {
    form,
    setForm,
    confirm,
    setConfirm,
    problem,
    setProblem,
    act,
    done,
    askDelete,
    askDeleteMachine,
    askRemove,
  };
}

export type LayoutActions = ReturnType<typeof useLayoutActions>;
