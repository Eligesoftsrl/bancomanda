import React from 'react';
import { StaffPermissions } from '../../services/ownerApi';
import { SECTIONS } from '../../store/permissions';
import { GroupTitle, SwitchRow } from './parts';

type Props = { value: StaffPermissions; onChange: (p: StaffPermissions) => void; idPrefix: string };

// Sezioni visibili, incassi e "segna incassi ritirati": uguale per profili e persone personalizzate
export const PermissionsFields = ({ value, onChange, idPrefix }: Props) => {
  const toggle = (id: string, on: boolean) =>
    onChange({ ...value, sections: on ? [...value.sections, id] : value.sections.filter((x) => x !== id) });
  return (
    <>
      <GroupTitle icon="eye-outline" title="Cosa può vedere" note="Le sezioni spente non compaiono nel suo menu." />
      {SECTIONS.map((sec) => (
        <SwitchRow key={sec.id} icon={`${sec.icon}-outline`} label={sec.label} value={value.sections.includes(sec.id)}
          onChange={(on) => toggle(sec.id, on)} testID={`${idPrefix}-section-${sec.id}`}
          note={sec.id === 'reports' ? 'Comprende la vista Cucina e Porzionatura' : undefined} />
      ))}
      <SwitchRow icon="cash-outline" label="Vede gli incassi" value={value.revenue} onChange={(v) => onChange({ ...value, revenue: v })}
        note="Totali, grafici, report di periodo ed esportazione Excel" testID={`${idPrefix}-revenue`} />
      <SwitchRow icon="wallet-outline" label="Segna gli incassi ritirati" value={value.cashCollect} onChange={(v) => onChange({ ...value, cashCollect: v })}
        note="Nel Report → Rider vede le consegne e segna gli incassi ritirati dalla direzione" testID={`${idPrefix}-cash`} />
    </>
  );
};
