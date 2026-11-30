import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StaffMember, ownerApi } from '../../services/ownerApi';
import { Appear } from '../motion/Appear';
import { C, FONT, R } from '../../theme/tokens';
import { Btn } from './parts';
import { StaffCard } from './StaffCard';
import { StaffEditor } from './StaffEditor';

// Team del locale: elenco e scheda della persona (nella stessa finestra, niente finestre annidate)
export const TeamTab = () => {
  const [team, setTeam] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);

  const fetchTeam = useCallback(() => ownerApi.getTeam().then(setTeam).catch(() => setError(true)), []);
  const load = () => { setError(false); fetchTeam(); };
  useEffect(() => { fetchTeam(); }, [fetchTeam]);

  if (editing) {
    return <StaffEditor staff={editing === 'new' ? null : editing} onDone={() => { setEditing(null); load(); }} />;
  }

  return (
    <View testID="settings-team-tab">
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Il tuo team</Text>
          <Text style={styles.note}>Ogni persona entra con il proprio nome utente e vede solo le sezioni che scegli tu.</Text>
        </View>
        <Btn label="Aggiungi persona" icon="person-add-outline" onPress={() => setEditing('new')} testID="team-add-button" />
      </View>
      {team === null && !error && <ActivityIndicator color={C.primary} style={{ marginVertical: 24 }} />}
      {error && (
        <View style={styles.empty}>
          <Text style={styles.note}>Impossibile caricare il team.</Text>
          <Btn label="Riprova" tone="soft" onPress={load} testID="team-retry" />
        </View>
      )}
      {team?.length === 0 && (
        <View style={styles.empty} testID="team-empty">
          <Ionicons name="people-outline" size={34} color={C.muted} />
          <Text style={styles.emptyTitle}>Nessuna persona nel team</Text>
          <Text style={styles.note}>Aggiungi chi lavora con te: in sala, in cucina o alla cassa.</Text>
        </View>
      )}
      {team?.map((m, i) => (
        <Appear key={m.id} index={i}>
          <StaffCard staff={m} onPress={() => setEditing(m)} />
        </Appear>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  title: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: C.text },
  note: { fontFamily: FONT, fontSize: 13, color: C.text2, marginTop: 3, lineHeight: 19 },
  empty: { alignItems: 'center', gap: 8, padding: 28, borderRadius: R.xl, borderWidth: 1, borderStyle: 'dashed', borderColor: C.borderStrong },
  emptyTitle: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
});
