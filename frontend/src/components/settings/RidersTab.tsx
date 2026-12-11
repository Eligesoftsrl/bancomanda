import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Rider, ownerApi } from '../../services/ownerApi';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { Appear } from '../motion/Appear';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';
import { Btn, Field, GroupTitle, Row } from './parts';

const RiderRow = ({ rider, onSaved }: { rider: Rider; onSaved: () => void }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(rider.name);
  const [phone, setPhone] = useState(rider.phone);
  const [busy, setBusy] = useState(false);
  const save = async (body: Partial<Rider>, ok: string) => {
    setBusy(true);
    try {
      await ownerApi.updateRider(rider.id, body);
      notify(ok);
      setOpen(false);
      onSaved();
    } catch (e) {
      notify(formatApiError(e, 'Salvataggio non riuscito'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.card, !rider.active && styles.off]} testID={`rider-row-${rider.id}`}>
      <View style={styles.row}>
        <PressableScale containerStyle={{ flex: 1 }} onPress={() => setOpen((o) => !o)} style={styles.rowMain} testID={`rider-open-${rider.id}`}>
          <View style={styles.icon}><Ionicons name="bicycle" size={20} color={rider.active ? C.secondary : C.muted} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{rider.name}</Text>
            <Text style={styles.note}>{rider.phone || 'Nessun telefono'}{rider.active ? '' : ' · non disponibile'}</Text>
          </View>
        </PressableScale>
        <Switch value={rider.active} disabled={busy} onValueChange={(v) => save({ active: v }, v ? 'Rider di nuovo disponibile' : 'Rider tolto dalla scelta')}
          trackColor={{ true: C.secondary, false: C.borderStrong }} thumbColor="#fff" testID={`rider-active-${rider.id}`} />
      </View>
      {open && (
        <View style={{ marginTop: 12 }}>
          <Row>
            <Field half label="Nome" value={name} onChange={setName} testID={`rider-edit-name-${rider.id}`} />
            <Field half label="Telefono" value={phone} onChange={setPhone} keyboardType="phone-pad" testID={`rider-edit-phone-${rider.id}`} />
          </Row>
          <Btn label="Salva" icon="checkmark" onPress={() => save({ name: name.trim(), phone: phone.trim() }, 'Rider aggiornato')} busy={busy} testID={`rider-save-${rider.id}`} />
        </View>
      )}
    </View>
  );
};

// Rider: elenco di nomi (senza accesso all'app) da assegnare agli ordini da consegnare
export const RidersTab = () => {
  const [riders, setRiders] = useState<Rider[] | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [showOff, setShowOff] = useState(false);
  const fetchRiders = useCallback(() => ownerApi.getRiders().then(setRiders).catch(() => setRiders([])), []);
  useEffect(() => { fetchRiders(); }, [fetchRiders]);

  const add = async () => {
    if (name.trim().length < 2) return notify('Scrivi il nome del rider', 'error');
    setAdding(true);
    try {
      await ownerApi.createRider({ name: name.trim(), phone: phone.trim() });
      setName(''); setPhone('');
      notify('Rider aggiunto');
      fetchRiders();
    } catch (e) {
      notify(formatApiError(e, 'Impossibile aggiungere il rider'), 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <View testID="settings-riders-tab">
      <GroupTitle icon="bicycle-outline" title="I tuoi rider" note="Li scegli sugli ordini da consegnare. Non entrano nell'app." />
      <Row>
        <Field half label="Nome" value={name} onChange={setName} testID="rider-name-input" placeholder="Es. Luca" />
        <Field half label="Telefono (facoltativo)" value={phone} onChange={setPhone} keyboardType="phone-pad" testID="rider-phone-input" />
      </Row>
      <View style={{ flexDirection: 'row', marginBottom: 18 }}>
        <Btn label="Aggiungi rider" icon="add" onPress={add} busy={adding} testID="rider-add-button" />
      </View>
      {riders === null && <ActivityIndicator color={C.secondary} />}
      {riders?.length === 0 && <Text style={[styles.note, { textAlign: 'center' }]} testID="riders-empty">Nessun rider ancora</Text>}
      {riders?.filter((r) => r.active).map((r, i) => (
        <Appear key={r.id} index={i}><RiderRow rider={r} onSaved={fetchRiders} /></Appear>
      ))}
      {!!riders?.some((r) => !r.active) && (
        <PressableScale onPress={() => setShowOff((v) => !v)} style={styles.offToggle} testID="riders-inactive-toggle">
          <Ionicons name={showOff ? 'chevron-up' : 'chevron-down'} size={16} color={C.text2} />
          <Text style={styles.note}>Non disponibili ({riders.filter((r) => !r.active).length})</Text>
        </PressableScale>
      )}
      {showOff && riders?.filter((r) => !r.active).map((r) => <RiderRow key={r.id} rider={r} onSaved={fetchRiders} />)}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { padding: 12, borderRadius: R.xl, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, marginBottom: 10 },
  off: { backgroundColor: C.hover },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 42, height: 42, borderRadius: 12, backgroundColor: C.secondarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  note: { fontFamily: FONT, fontSize: 13, color: C.text2 },
  offToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, alignSelf: 'flex-start' },
});
