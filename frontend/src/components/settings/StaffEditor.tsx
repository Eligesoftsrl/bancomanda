import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StaffMember, StaffPermissions, ownerApi } from '../../services/ownerApi';
import { SECTIONS } from '../../store/permissions';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { C, FONT } from '../../theme/tokens';
import { Btn, Field, GroupTitle, Row, SwitchRow, s } from './parts';

type Props = { staff: StaffMember | null; onDone: () => void };

const NEW_PERMS: StaffPermissions = { sections: ['orders'], revenue: false };

// Nuova persona o modifica: accesso, sezioni visibili, incassi
export const StaffEditor = ({ staff, onDone }: Props) => {
  const [name, setName] = useState(staff?.name || '');
  const [username, setUsername] = useState(staff?.username || '');
  const [password, setPassword] = useState('');
  const [perms, setPerms] = useState<StaffPermissions>(staff?.permissions || NEW_PERMS);
  const [active, setActive] = useState(!staff?.disabled);
  const [busy, setBusy] = useState<'' | 'save' | 'password' | 'remove'>('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!confirmRemove) return;
    const t = setTimeout(() => setConfirmRemove(false), 4000);
    return () => clearTimeout(t);
  }, [confirmRemove]);

  const toggleSection = (id: string, on: boolean) =>
    setPerms((p) => ({ ...p, sections: on ? [...p.sections, id] : p.sections.filter((x) => x !== id) }));

  const run = async (kind: 'save' | 'password' | 'remove', fn: () => Promise<any>, ok: string, close = true) => {
    setBusy(kind);
    try {
      await fn();
      notify(ok);
      if (close) onDone();
    } catch (e) {
      notify(formatApiError(e, 'Operazione non riuscita'), 'error');
    } finally {
      setBusy('');
    }
  };

  const save = () => {
    if (name.trim().length < 2) return notify('Scrivi il nome della persona', 'error');
    if (!perms.sections.length) return notify('Scegli almeno una sezione da mostrare', 'error');
    if (!staff) {
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username.trim().toLowerCase())) {
        return notify('Nome utente: almeno 3 caratteri tra lettere, numeri, punto o trattino, senza spazi', 'error');
      }
      if (password.length < 8) return notify('La password deve avere almeno 8 caratteri', 'error');
      return run('save', () => ownerApi.createStaff({ name: name.trim(), username: username.trim().toLowerCase(), password, permissions: perms }), 'Persona aggiunta al team');
    }
    return run('save', () => ownerApi.updateStaff(staff.id, { name: name.trim(), permissions: perms, disabled: !active }), 'Modifiche salvate');
  };

  const resetPassword = () => {
    if (!staff) return;
    if (password.length < 8) return notify('La nuova password deve avere almeno 8 caratteri', 'error');
    run('password', () => ownerApi.resetStaffPassword(staff.id, password), 'Nuova password impostata: comunicala alla persona', false)
      .then(() => setPassword(''));
  };

  const remove = () => {
    if (!staff) return;
    if (!confirmRemove) return setConfirmRemove(true);
    run('remove', () => ownerApi.removeStaff(staff.id), 'Accesso eliminato');
  };

  return (
    <View testID="staff-editor">
      <Text style={styles.title}>{staff ? `Modifica ${staff.name}` : 'Nuova persona del team'}</Text>
      <GroupTitle icon="person-outline" title="Accesso" note="Entrerà in Bancomanda con questo nome utente e password." />
      <Field label="Nome e cognome" value={name} onChange={setName} testID="staff-name-input" placeholder="Es. Mario Rossi" />
      <Row>
        <Field half label="Nome utente" value={username} onChange={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))} editable={!staff}
          keyboardType="email-address" testID="staff-username-input" placeholder="es. mario" hint={staff ? 'Il nome utente non si può cambiare' : 'Senza spazi, es. mario o sala.1'} />
        <Field half label={staff ? 'Nuova password' : 'Password'} value={password} onChange={setPassword} secure testID="staff-password-input"
          placeholder="Almeno 8 caratteri" hint={staff ? 'Scrivila e tocca "Imposta password"' : undefined} />
      </Row>
      {!!staff && (
        <View style={[s.actions, { marginTop: -4, marginBottom: 8 }]}>
          <Btn label="Imposta password" icon="key-outline" tone="soft" onPress={resetPassword} busy={busy === 'password'} disabled={!password} testID="staff-password-reset" />
        </View>
      )}
      <View style={s.divider} />
      <GroupTitle icon="eye-outline" title="Cosa può vedere" note="Le sezioni spente non compaiono nel suo menu." />
      {SECTIONS.map((sec) => (
        <SwitchRow key={sec.id} icon={`${sec.icon}-outline`} label={sec.label} value={perms.sections.includes(sec.id)}
          onChange={(on) => toggleSection(sec.id, on)} testID={`staff-section-${sec.id}`}
          note={sec.id === 'reports' ? 'Comprende la vista Cucina e Porzionatura' : undefined} />
      ))}
      <SwitchRow icon="cash-outline" label="Vede gli incassi" value={perms.revenue} onChange={(v) => setPerms((p) => ({ ...p, revenue: v }))}
        note="Totali, grafici, report di periodo ed esportazione Excel" testID="staff-revenue" />
      {!!staff && (
        <>
          <View style={s.divider} />
          <SwitchRow icon="log-in-outline" label="Può accedere" value={active} onChange={setActive}
            note="Spento: viene scollegato subito da tutti i dispositivi" testID="staff-active" />
        </>
      )}
      <View style={[s.actions, { marginTop: 16 }]}>
        <Btn label={staff ? 'Salva modifiche' : 'Aggiungi al team'} icon="checkmark" onPress={save} busy={busy === 'save'} testID="staff-save" />
        <Btn label="Annulla" tone="soft" onPress={onDone} testID="staff-cancel" />
        {!!staff && (
          <Btn label={confirmRemove ? 'Tocca di nuovo per eliminare' : 'Elimina accesso'} icon="trash-outline"
            tone={confirmRemove ? 'dangerSolid' : 'danger'} onPress={remove} busy={busy === 'remove'} testID="staff-remove" />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  title: { fontFamily: FONT, fontSize: 19, fontWeight: '800', color: C.text, marginBottom: 14 },
});
