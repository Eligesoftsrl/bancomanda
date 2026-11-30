import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StaffTotal, reportsApi } from '../../services/api';
import { Appear } from '../motion/Appear';
import { C, FONT, R } from '../../theme/tokens';

type Props = { startDate: string; endDate: string; refreshKey: number; title: string };

// Lavoro di ciascuno: ordini presi e incasso per persona (titolare e team)
export const StaffWorkCard = ({ startDate, endDate, refreshKey, title }: Props) => {
  const [rows, setRows] = useState<StaffTotal[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    reportsApi.getByStaff(startDate, endDate)
      .then((r) => { if (alive) { setRows(r); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [startDate, endDate, refreshKey]);

  const people = (rows || []).filter((r) => r.id);
  const unknown = (rows || []).find((r) => !r.id);
  const max = Math.max(1, ...people.map((p) => p.totalRevenue));

  return (
    <View style={styles.card} testID="staff-work-section">
      <View style={styles.head}>
        <View style={styles.icon}><Ionicons name="people" size={20} color={C.secondary} /></View>
        <Text style={styles.title}>{title}</Text>
      </View>
      {rows === null && !failed && <ActivityIndicator color={C.secondary} style={{ marginVertical: 14 }} />}
      {failed && <Text style={styles.empty}>Impossibile caricare i dati del team</Text>}
      {rows !== null && people.length === 0 && (
        <Text style={styles.empty} testID="staff-work-empty">{'Nessun ordine con l\'autore registrato in questo periodo'}</Text>
      )}
      {people.map((p, i) => (
        <Appear key={p.id} index={i} style={styles.row} testID={`staff-work-row-${p.id}`}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(p.name || '?').trim().charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1, gap: 5 }}>
            <View style={styles.line}>
              <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
              {p.role === 'owner' && <View style={styles.badge}><Text style={styles.badgeText}>Titolare</Text></View>}
              <Text style={styles.orders} testID={`staff-work-orders-${p.id}`}>{p.totalOrders} {p.totalOrders === 1 ? 'ordine' : 'ordini'}</Text>
              <Text style={styles.revenue} testID={`staff-work-revenue-${p.id}`}>{p.totalRevenue.toFixed(2)} €</Text>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${(p.totalRevenue / max) * 100}%` }]} /></View>
          </View>
        </Appear>
      ))}
      {!!unknown && (
        <Text style={styles.unknown} testID="staff-work-unknown">
          {unknown.totalOrders} {unknown.totalOrders === 1 ? 'ordine' : 'ordini'} senza autore (presi prima di questa funzione) · {unknown.totalRevenue.toFixed(2)} €
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.xl, padding: 18, marginTop: 16, borderWidth: 1, borderColor: C.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.secondarySoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT, flex: 1, fontSize: 17, fontWeight: '700', color: C.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.secondarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.secondary },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontFamily: FONT, flexShrink: 1, fontSize: 15, fontWeight: '800', color: C.text },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill, backgroundColor: C.primarySoft },
  badgeText: { fontFamily: FONT, fontSize: 11, fontWeight: '800', color: C.primaryDark },
  orders: { fontFamily: FONT, marginLeft: 'auto', fontSize: 13, fontWeight: '700', color: C.text2 },
  revenue: { fontFamily: FONT, minWidth: 78, textAlign: 'right', fontSize: 15, fontWeight: '800', color: C.text },
  track: { height: 6, borderRadius: 3, backgroundColor: C.sunken, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.secondary },
  empty: { fontFamily: FONT, fontSize: 14, color: C.muted, textAlign: 'center', marginVertical: 12 },
  unknown: { fontFamily: FONT, fontSize: 12, color: C.muted, marginTop: 8 },
});
