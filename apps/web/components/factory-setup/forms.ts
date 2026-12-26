// apps/web/components/factory-setup/forms.ts
//
// The boxes to fill in: which questions each one asks, and what saving it does.

import type { FactoryMachine, FactoryWorker, Floor, MachineType } from '@garmentpulse/shared';
import type { FormRequest } from '../LayoutDialogs';
import { layoutApi } from '../../data/layoutApi';
import type { Layout } from '../../data/layoutApi';
import { hintText } from '../../language/hintText';
import { machineName, personName } from '../../language/localNames';
import { screenText } from '../../language/screenText';
import { floorLabel, keptNameBn } from './names';
import type { useLayoutText } from './useLayoutText';

type Words = ReturnType<typeof useLayoutText>;

export const floorForm = ({ t, language }: Words, floor?: Floor): FormRequest => ({
  title: floor ? `${t('floor')} ${floor.number}` : t('addFloor'),
  fields: [
    ...(floor
      ? []
      : [
          {
            key: 'number',
            label: t('floorNumber'),
            value: '',
            number: true,
            hint: hintText('floorNumber', language),
          },
        ]),
    {
      key: 'name',
      label: t('nameOptional'),
      value: floor?.name ?? '',
      maxLength: 40,
      hint: hintText('floorName', language),
    },
  ],
  save: (v) =>
    floor
      ? layoutApi.renameFloor(floor.number, v.name)
      : layoutApi.addFloor(Number(v.number) || 0, v.name),
});

export const typeForm = ({ t, language }: Words, type?: MachineType): FormRequest => ({
  title: type ? t('change') : t('addType'),
  fields: [
    {
      key: 'name',
      label: t('name'),
      value: type?.name ?? '',
      maxLength: 40,
      hint: hintText('typeName', language),
    },
  ],
  save: (v) =>
    type
      ? layoutApi.renameMachineType(type.id, v.name, keptNameBn(type, v.name))
      : layoutApi.addMachineType(v.name, null),
});

export const machineForm = (
  { t, language }: Words,
  data: Layout,
  machine?: FactoryMachine,
): FormRequest => ({
  title: machine ? t('change') : t('addMachine'),
  fields: [
    {
      key: 'name',
      label: t('name'),
      value: machine?.name ?? '',
      maxLength: 80,
      hint: hintText('machineName', language),
    },
    {
      key: 'type',
      label: t('type'),
      hint: hintText('machineType', language),
      value: machine?.type?.id ?? '',
      options: [
        { value: '', label: screenText('chooseOne', language) },
        ...data.types.map((x) => ({ value: x.id, label: machineName(x, language) })),
      ],
    },
    {
      key: 'floor',
      label: t('floor'),
      hint: hintText('machineFloor', language),
      value: String(machine?.floor ?? ''),
      options: [
        { value: '', label: screenText('chooseOne', language) },
        ...data.floors.map((x) => ({ value: String(x.number), label: floorLabel(x) })),
      ],
    },
    {
      key: 'code',
      label: t('code'),
      value: machine?.code ?? '',
      maxLength: 20,
      hint: hintText('machineCode', language),
    },
    {
      key: 'seat',
      label: t('seat'),
      value: machine?.seat ?? '',
      maxLength: 3,
      hint: hintText('machineSeat', language),
    },
  ],
  save: (v) => {
    const input = {
      name: v.name,
      machineTypeId: v.type,
      floorNumber: Number(v.floor),
      code: v.code || null,
      seat: v.seat || null,
      nameBn: keptNameBn(machine, v.name),
    };
    return machine ? layoutApi.updateMachine(machine.id, input) : layoutApi.addMachine(input);
  },
});

export const workerForm = (
  { t, language }: Words,
  data: Layout,
  worker: FactoryWorker,
): FormRequest => {
  // Only machines that are free, plus the one this worker has now.
  const free = data.machines.filter(
    (m) => m.id === worker.machine?.id || (!m.worker && !m.code_waiting),
  );
  return {
    title: personName(worker, language),
    fields: [
      {
        key: 'machine',
        label: t('machine'),
        hint: hintText('assignMachine', language),
        value: worker.machine?.id ?? '',
        options: [
          { value: '', label: t('noMachine') },
          ...free.map((m) => ({ value: m.id, label: machineName(m, language) })),
        ],
      },
    ],
    save: (v) => layoutApi.setWorkerMachine(worker.id, v.machine || null),
  };
};
