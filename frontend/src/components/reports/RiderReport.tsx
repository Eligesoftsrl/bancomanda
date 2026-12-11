import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import { RiderOrder, RiderReport as Report, ridersApi } from '../../services/ridersApi';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { Appear } from '../motion/Appear';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R, elevation } from '../../theme/tokens';

const eur = (n: number) => `€ ${n.toFixed(2).replace('.', ',')}`;
const time = (iso?: string | null) => (iso ? format(new Date(iso), 'HH:mm') : '');
const NONE = '';

const Stat = ({ label, value, sub, tone, testID, compact }: { label: string; value: string; sub?: string; tone: string; testID: string; compact: boolean }) => (
  <View style={[styles.stat, compact && styles.statCompact, { borderTopColor: tone }]} testID={testID}>
    <Text style={[styles.statLabel, compact && { fontSize: 10 }]} numberOfLines={2}>{label}</Text>
    <Text style={[styles.statValue, compact && { fontSize: 17 }, { color: tone }]} numberOfLines={1}>{value}</Text>
    {!!sub && <Text style={styles.statSub}>{sub}</Text>}
  </View>
);

const OrderRow = ({ o, showRider, canCollect, busy, onToggle }: { o: RiderOrder; showRider: boolean; canCollect: boolean; busy: boolean; onToggle: () => void }) => {
  const compact = useWindowDimensions().width < 600;
  return (
  <View style={[styles.row, compact && styles.rowCompact, o.cashCollected && styles.rowDone]} testID={`rider-order-${o.id}`}>
    <View style={[styles.rowMain, compact && { flexBasis: '100%' }]}>
    <View style={styles.num}><Text style={styles.numText}>#{o.orderNumber}</Text></View>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.cust} numberOfLines={1}>{o.customerName || 'Anonimo'}</Text>
      <Text style={styles.meta} numberOfLines={1}>
        {[o.deliveryTime ? `ore ${o.deliveryTime}` : `arrivato ${time(o.createdAt)}`, o.address, showRider ? (o.riderName || 'senza rider') : ''].filter(Boolean).join(' · ')}
      </Text>
      {o.cashCollected && !!o.cashCollectedBy && (
        <Text style={styles.done} testID={`rider-order-collected-by-${o.id}`}>Ritirato da {o.cashCollectedBy.name} alle {time(o.cashCollectedAt)}</Text>
      )}
    </View>
    </View>
    <View style={[{ alignItems: 'flex-end', gap: 4 }, compact && { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 60 }]}>
      <Text style={styles.amount} testID={`rider-order-total-${o.id}`}>{eur(o.total)}</Text>
      {!o.isPaid && <Text style={styles.unpaid}>Da pagare</Text>}
    </View>
    {canCollect ? (
      <PressableScale onPress={onToggle} disabled={busy} style={[styles.check, o.cashCollected && styles.checkOn]} testID={`rider-order-collect-${o.id}`}
        accessibilityLabel={o.cashCollected ? 'Togli ritirato' : 'Segna ritirato'}>
        {busy ? <ActivityIndicator size="small" color={o.cashCollected ? '#fff' : C.success} />
          : <Ionicons name={o.cashCollected ? 'checkmark' : 'wallet-outline'} size={18} color={o.cashCollected ? '#fff' : C.success} />}
        <Text style={[styles.checkText, o.cashCollected && { color: '#fff' }]}>{o.cashCollected ? 'Ritirato' : 'Ritira'}</Text>
      </PressableScale>
    ) : (
      <Text style={[styles.badge, o.cashCollected ? styles.badgeOn : null]} testID={`rider-order-status-${o.id}`}>{o.cashCollected ? 'Ritirato' : 'Da ritirare'}</Text>
    )}
  </View>
  );
};

// Consegne del giorno per rider: importi dei singoli ordini, totale e incasso ritirato dalla direzione
export const RiderReport = ({ date, canCollect, reloadKey }: { date: string; canCollect: boolean; reloadKey: number }) => {
  const [riderId, setRiderId] = useState<string | undefined>(undefined);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const compact = useWindowDimensions().width < 600;

  const load = useCallback(() => ridersApi.report(date, riderId)
    .then((r) => { setReport(r); setError(false); })
    .catch(() => setError(true)), [date, riderId]);
  useEffect(() => { load(); }, [load, reloadKey]);

  const toggle = async (o: RiderOrder) => {
    setBusy(o.id);
    try {
      await ridersApi.setCashCollected(o.id, !o.cashCollected);
      await load();
    } catch (e) {
      notify(formatApiError(e, 'Operazione non riuscita'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const filters = [{ id: undefined as string | undefined, label: 'Tutti', count: report?.riders.reduce((n, r) => n + r.orders, 0) || 0 },
    ...(report?.riders || []).map((r) => ({ id: r.riderId || NONE, label: r.riderName || 'Senza rider', count: r.orders }))];
  const t = report?.totals;

  return (
    <View style={styles.wrap} testID="rider-report">
      <View style={styles.head}>
        <View style={styles.headIcon}><Ionicons name="bicycle" size={22} color={C.secondary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Consegne per rider</Text>
          <Text style={styles.sub}>{format(parseISO(date), 'EEEE d MMMM yyyy', { locale: it })}</Text>
        </View>
      </View>
      {!report && !error && <ActivityIndicator color={C.secondary} style={{ marginVertical: 30 }} />}
      {error && <Text style={styles.sub} testID="rider-report-error">Impossibile caricare le consegne. Tira giù per riprovare.</Text>}
      {report && (
        <>
          <View style={styles.filters}>
            {filters.map((f) => {
              const on = f.id === riderId;
              return (
                <PressableScale key={f.id ?? 'all'} onPress={() => setRiderId(f.id)} style={[styles.filter, on && styles.filterOn]} testID={`rider-filter-${f.id === undefined ? 'all' : f.id || 'none'}`}>
                  <Text style={[styles.filterText, on && { color: '#fff' }]}>{f.label}</Text>
                  <View style={[styles.count, on && { backgroundColor: 'rgba(255,255,255,0.25)' }]}><Text style={[styles.countText, on && { color: '#fff' }]}>{f.count}</Text></View>
                </PressableScale>
              );
            })}
          </View>
          <View style={styles.stats}>
            <Stat label={compact ? 'Totale' : 'Totale consegne'} value={eur(t!.total)} sub={`${t!.orders} ${t!.orders === 1 ? 'ordine' : 'ordini'}`} tone={C.text} testID="rider-total" compact={compact} />
            <Stat label={compact ? 'Ritirato' : 'Ritirato dalla direzione'} value={eur(t!.collected)} tone={C.success} testID="rider-collected" compact={compact} />
            <Stat label="Da ritirare" value={eur(t!.toCollect)} tone={t!.toCollect > 0 ? C.warningFg : C.text2} testID="rider-to-collect" compact={compact} />
          </View>
          {report.orders.length === 0 ? (
            <View style={styles.empty} testID="rider-report-empty">
              <Ionicons name="bicycle-outline" size={30} color={C.muted} />
              <Text style={styles.sub}>Nessun ordine da consegnare per questa scelta</Text>
            </View>
          ) : report.orders.map((o, i) => (
            <Appear key={o.id} index={i}>
              <OrderRow o={o} showRider={riderId === undefined} canCollect={canCollect} busy={busy === o.id} onToggle={() => toggle(o)} />
            </Appear>
          ))}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { backgroundColor: C.surface, borderRadius: R.xl, padding: 18, gap: 14, ...elevation(1) },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.secondarySoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: C.text },
  sub: { fontFamily: FONT, fontSize: 13, color: C.text2, textTransform: 'capitalize' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 6, minHeight: 40, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  filterOn: { backgroundColor: C.secondary, borderColor: C.secondary },
  filterText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.text },
  count: { minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { fontFamily: FONT, fontSize: 12, fontWeight: '800', color: C.text2 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexGrow: 1, flexBasis: 160, padding: 14, borderRadius: R.lg, backgroundColor: C.hover, borderTopWidth: 3, gap: 2 },
  statCompact: { flexBasis: 0, padding: 10 },
  statLabel: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: C.text2, textTransform: 'uppercase', letterSpacing: 0.3 },
  statValue: { fontFamily: FONT, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  statSub: { fontFamily: FONT, fontSize: 12, color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, marginBottom: 8 },
  rowCompact: { flexWrap: 'wrap', rowGap: 10 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowDone: { backgroundColor: C.successSoft, borderColor: C.successSoft },
  num: { minWidth: 48, height: 36, borderRadius: 10, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  numText: { fontFamily: FONT, fontSize: 14, fontWeight: '800', color: C.text },
  cust: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.text },
  meta: { fontFamily: FONT, fontSize: 12, color: C.text2 },
  done: { fontFamily: FONT, fontSize: 12, fontWeight: '600', color: C.success },
  amount: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  unpaid: { fontFamily: FONT, fontSize: 11, fontWeight: '800', color: C.errorFg },
  check: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: R.pill, borderWidth: 1.5, borderColor: C.success, backgroundColor: C.surface },
  checkOn: { backgroundColor: C.success },
  checkText: { fontFamily: FONT, fontSize: 13, fontWeight: '800', color: C.success },
  badge: { fontFamily: FONT, fontSize: 12, fontWeight: '800', color: C.warningFg, backgroundColor: C.warningSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, overflow: 'hidden' },
  badgeOn: { color: C.success, backgroundColor: C.successSoft },
  empty: { alignItems: 'center', gap: 8, padding: 26, borderRadius: R.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: C.borderStrong },
});
