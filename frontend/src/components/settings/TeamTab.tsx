import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StaffMember, TeamProfile, ownerApi } from '../../services/ownerApi';
import { Appear } from '../motion/Appear';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';
import { Btn } from './parts';
import { StaffCard } from './StaffCard';
import { StaffEditor } from './StaffEditor';
import { ProfilesView } from './ProfilesView';

type View_ = 'people' | 'profiles';

// Team del locale: persone e profili (nella stessa finestra, niente finestre annidate)
export const TeamTab = () => {
  const [view, setView] = useState<View_>('people');
  const [team, setTeam] = useState<StaffMember[] | null>(null);
  const [profiles, setProfiles] = useState<TeamProfile[]>([]);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);

  const fetchAll = useCallback(() => Promise.all([ownerApi.getTeam(), ownerApi.getProfiles()])
    .then(([t, p]) => { setTeam(t); setProfiles(p); })
    .catch(() => setError(true)), []);
  const load = () => { setError(false); fetchAll(); };
  useEffect(() => { fetchAll(); }, [fetchAll]);

  if (editing) {
    return <StaffEditor staff={editing === 'new' ? null : editing} profiles={profiles} onDone={() => { setEditing(null); load(); }} />;
  }

  return (
    <View testID="settings-team-tab">
      <View style={styles.switcher}>
        {([['people', 'Persone', 'people-outline'], ['profiles', 'Profili', 'id-card-outline']] as const).map(([id, label, icon]) => (
          <PressableScale key={id} onPress={() => setView(id)} style={[styles.switch, view === id && styles.switchOn]} testID={`team-view-${id}`}>
            <Ionicons name={icon} size={16} color={view === id ? '#fff' : C.text2} />
            <Text style={[styles.switchText, view === id && { color: '#fff' }]}>{label}</Text>
          </PressableScale>
        ))}
      </View>
      {team === null && !error && <ActivityIndicator color={C.primary} style={{ marginVertical: 24 }} />}
      {error && (
        <View style={styles.empty}>
          <Text style={styles.note}>Impossibile caricare il team.</Text>
          <Btn label="Riprova" tone="soft" onPress={load} testID="team-retry" />
        </View>
      )}
      {team !== null && view === 'profiles' && <ProfilesView profiles={profiles} onChanged={load} />}
      {team !== null && view === 'people' && (
        <>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Il tuo team</Text>
              <Text style={styles.note}>Ogni persona entra con il proprio nome utente e vede solo ciò che prevede il suo profilo.</Text>
            </View>
            <Btn label="Aggiungi persona" icon="person-add-outline" onPress={() => setEditing('new')} testID="team-add-button" />
          </View>
          {team.length === 0 && (
            <View style={styles.empty} testID="team-empty">
              <Ionicons name="people-outline" size={34} color={C.muted} />
              <Text style={styles.emptyTitle}>Nessuna persona nel team</Text>
              <Text style={styles.note}>Aggiungi chi lavora con te: al banco, in cucina o alla cassa.</Text>
            </View>
          )}
          {team.map((m, i) => (
            <Appear key={m.id} index={i}>
              <StaffCard staff={m} onPress={() => setEditing(m)} />
            </Appear>
          ))}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, minHeight: 40, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  switchOn: { backgroundColor: C.text, borderColor: C.text },
  switchText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.text2 },
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  title: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: C.text },
  note: { fontFamily: FONT, fontSize: 13, color: C.text2, marginTop: 3, lineHeight: 19 },
  empty: { alignItems: 'center', gap: 8, padding: 28, borderRadius: R.xl, borderWidth: 1, borderStyle: 'dashed', borderColor: C.borderStrong },
  emptyTitle: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
});
