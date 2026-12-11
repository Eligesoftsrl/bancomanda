import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StaffPermissions, TeamProfile, ownerApi } from '../../services/ownerApi';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { Appear } from '../motion/Appear';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';
import { Btn, Field, s } from './parts';
import { PermissionsFields } from './PermissionsFields';
import { profileSummary } from './StaffEditor';

const NEW_PERMS: StaffPermissions = { sections: ['orders'], revenue: false, cashCollect: false };

const ProfileEditor = ({ profile, onDone }: { profile: TeamProfile | null; onDone: () => void }) => {
  const [name, setName] = useState(profile?.name || '');
  const [perms, setPerms] = useState<StaffPermissions>(profile?.permissions || NEW_PERMS);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!confirmRemove) return;
    const t = setTimeout(() => setConfirmRemove(false), 4000);
    return () => clearTimeout(t);
  }, [confirmRemove]);

  const run = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      notify(ok);
      onDone();
    } catch (e) {
      notify(formatApiError(e, 'Operazione non riuscita'), 'error');
    } finally {
      setBusy(false);
    }
  };
  const save = () => {
    if (name.trim().length < 2) return notify('Scrivi il nome del profilo', 'error');
    if (!perms.sections.length) return notify('Scegli almeno una sezione da mostrare', 'error');
    const body = { name: name.trim(), permissions: perms };
    return profile
      ? run(() => ownerApi.updateProfile(profile.id, body), profile.members ? `Profilo aggiornato per ${profile.members} ${profile.members === 1 ? 'persona' : 'persone'}` : 'Profilo aggiornato')
      : run(() => ownerApi.createProfile(body), 'Profilo creato');
  };
  const remove = () => {
    if (!profile) return;
    if (!confirmRemove) return setConfirmRemove(true);
    run(() => ownerApi.removeProfile(profile.id), 'Profilo eliminato');
  };

  return (
    <View testID="profile-editor">
      <Text style={styles.title}>{profile ? `Profilo ${profile.name}` : 'Nuovo profilo'}</Text>
      <Field label="Nome del profilo" value={name} onChange={setName} testID="profile-name-input" placeholder="Es. Cassa, Sala, Responsabile" />
      {!!profile?.members && <Text style={styles.note}>Le modifiche valgono subito per le {profile.members} persone con questo profilo.</Text>}
      <PermissionsFields value={perms} onChange={setPerms} idPrefix="profile" />
      <View style={[s.actions, { marginTop: 16 }]}>
        <Btn label={profile ? 'Salva profilo' : 'Crea profilo'} icon="checkmark" onPress={save} busy={busy} testID="profile-save" />
        <Btn label="Annulla" tone="soft" onPress={onDone} testID="profile-cancel" />
        {!!profile && (
          <Btn label={confirmRemove ? 'Tocca di nuovo per eliminare' : 'Elimina profilo'} icon="trash-outline"
            tone={confirmRemove ? 'dangerSolid' : 'danger'} onPress={remove} disabled={busy} testID="profile-remove" />
        )}
      </View>
      {!!profile?.members && <Text style={[styles.note, { marginTop: 10 }]}>{'Se lo elimini, chi lo aveva tiene gli stessi permessi come "Personalizzato".'}</Text>}
    </View>
  );
};

// Profili del team (es. Banconista, Cucina, Banco): elenco e modifica
export const ProfilesView = ({ profiles, onChanged }: { profiles: TeamProfile[]; onChanged: () => void }) => {
  const [editing, setEditing] = useState<TeamProfile | 'new' | null>(null);
  if (editing) return <ProfileEditor profile={editing === 'new' ? null : editing} onDone={() => { setEditing(null); onChanged(); }} />;
  return (
    <View testID="profiles-view">
      <View style={styles.head}>
        <Text style={[styles.note, { flex: 1 }]}>Ogni profilo decide cosa vede chi lo ha. Puoi cambiarli o crearne di nuovi.</Text>
        <Btn label="Nuovo profilo" icon="add" onPress={() => setEditing('new')} testID="profile-add-button" />
      </View>
      {profiles.map((p, i) => (
        <Appear key={p.id} index={i}>
          <PressableScale scaleTo={0.98} onPress={() => setEditing(p)} style={styles.card} testID={`profile-card-${p.name}`}>
            <View style={styles.icon}><Ionicons name="id-card-outline" size={20} color={C.primary} /></View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.name}>{p.name}</Text>
              <Text style={styles.note} numberOfLines={2}>{profileSummary(p.permissions)}</Text>
            </View>
            <Text style={styles.members} testID={`profile-members-${p.name}`}>{p.members} {p.members === 1 ? 'persona' : 'persone'}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </PressableScale>
        </Appear>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  title: { fontFamily: FONT, fontSize: 19, fontWeight: '800', color: C.text, marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 },
  note: { fontFamily: FONT, fontSize: 13, color: C.text2, lineHeight: 19 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: R.xl, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, marginBottom: 10 },
  icon: { width: 42, height: 42, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  members: { fontFamily: FONT, fontSize: 13, fontWeight: '700', color: C.text2 },
});
