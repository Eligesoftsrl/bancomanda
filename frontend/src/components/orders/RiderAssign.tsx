import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Order } from '../../types';
import { RiderOption, ridersApi } from '../../services/ridersApi';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { usePermissions } from '../../store/permissions';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';

// Rider dell'ordine da consegnare: tocca per sceglierlo dall'elenco
export const RiderAssign = ({ order, onUpdated }: { order: Order; onUpdated: (o: Order) => void }) => {
  const [open, setOpen] = useState(false);
  const [riders, setRiders] = useState<RiderOption[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { isOwner } = usePermissions();

  const toggle = () => {
    setOpen((o) => !o);
    if (!riders) ridersApi.list().then(setRiders).catch(() => setRiders([]));
  };
  const choose = async (riderId: string | null) => {
    setBusy(riderId || 'none');
    try {
      const updated = await ridersApi.assign(order.id, riderId);
      onUpdated(updated);
      setOpen(false);
      notify(riderId ? `Consegna affidata a ${updated.riderName}` : 'Rider tolto dall\'ordine');
    } catch (e) {
      notify(formatApiError(e, 'Impossibile assegnare il rider'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap} testID="order-rider-assign">
      <PressableScale scaleTo={0.98} onPress={toggle} style={[styles.tile, !order.riderName && styles.tileEmpty]} testID="order-rider-toggle">
        <View style={styles.icon}><Ionicons name="bicycle" size={19} color={order.riderName ? C.success : C.warning} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Rider</Text>
          <Text style={[styles.value, { color: order.riderName ? C.text : C.warningFg }]} testID="order-rider-name">
            {order.riderName || 'Da assegnare'}
          </Text>
        </View>
        <Text style={styles.action}>{order.riderName ? 'Cambia' : 'Assegna'}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={C.text2} />
      </PressableScale>
      {open && (
        <View style={styles.list} testID="order-rider-options">
          {riders === null && <ActivityIndicator color={C.primary} />}
          {riders?.length === 0 && (
            <Text style={styles.empty} testID="order-rider-empty">
              {isOwner ? 'Nessun rider: aggiungili in Impostazioni → Rider' : 'Nessun rider: chiedi al titolare di aggiungerli'}
            </Text>
          )}
          {riders?.map((r) => {
            const on = r.id === order.riderId;
            return (
              <PressableScale key={r.id} onPress={() => choose(r.id)} disabled={!!busy} style={[styles.chip, on && styles.chipOn]} testID={`order-rider-option-${r.id}`}>
                {busy === r.id ? <ActivityIndicator size="small" color={on ? '#fff' : C.primary} /> : <Ionicons name="bicycle-outline" size={15} color={on ? '#fff' : C.text2} />}
                <Text style={[styles.chipText, on && { color: '#fff' }]}>{r.name}</Text>
              </PressableScale>
            );
          })}
          {!!order.riderId && (
            <PressableScale onPress={() => choose(null)} disabled={!!busy} style={[styles.chip, styles.chipClear]} testID="order-rider-option-none">
              <Ionicons name="close" size={15} color={C.errorFg} />
              <Text style={[styles.chipText, { color: C.errorFg }]}>Nessun rider</Text>
            </PressableScale>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { flexBasis: '100%', gap: 8 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: R.md, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: C.successSoft },
  tileEmpty: { backgroundColor: C.warningSoft },
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONT, fontSize: 11, fontWeight: '700', color: C.text2, textTransform: 'uppercase', letterSpacing: 0.4 },
  value: { fontFamily: FONT, fontSize: 15, fontWeight: '800' },
  action: { fontFamily: FONT, fontSize: 13, fontWeight: '800', color: C.primary },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { fontFamily: FONT, fontSize: 13, color: C.text2, paddingVertical: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 40, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  chipOn: { backgroundColor: C.success, borderColor: C.success },
  chipClear: { borderColor: C.errorSoft, backgroundColor: C.errorSoft },
  chipText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.text },
});
