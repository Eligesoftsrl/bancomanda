import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StaffMember } from '../../services/ownerApi';
import { SECTIONS } from '../../store/permissions';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';

// Una persona del team: cosa vede e se può accedere
export const StaffCard = ({ staff, onPress }: { staff: StaffMember; onPress: () => void }) => (
  <PressableScale scaleTo={0.98} onPress={onPress} style={[styles.card, staff.disabled && styles.off]} testID={`team-member-${staff.username}`}>
    <View style={[styles.avatar, staff.disabled && styles.avatarOff]}>
      <Text style={styles.avatarText}>{staff.name.trim().charAt(0).toUpperCase()}</Text>
    </View>
    <View style={{ flex: 1, gap: 6 }}>
      <View style={styles.top}>
        <Text style={styles.name} numberOfLines={1}>{staff.name}</Text>
        <Text style={styles.user}>@{staff.username}</Text>
        <View style={[styles.pill, staff.disabled ? styles.pillOff : styles.pillOn]} testID={`team-member-status-${staff.username}`}>
          <Text style={[styles.pillText, { color: staff.disabled ? C.errorFg : C.success }]}>{staff.disabled ? 'Accesso sospeso' : 'Attivo'}</Text>
        </View>
      </View>
      <View style={styles.chips}>
        <View style={[styles.chip, styles.chipProfile]} testID={`team-member-profile-${staff.username}`}>
          <Ionicons name="id-card-outline" size={13} color="#fff" />
          <Text style={[styles.chipText, { color: '#fff' }]}>{staff.profile_name || 'Personalizzato'}</Text>
        </View>
        {SECTIONS.filter((s) => staff.permissions.sections.includes(s.id)).map((s) => (
          <View key={s.id} style={styles.chip}>
            <Ionicons name={`${s.icon}-outline` as any} size={13} color={C.primaryDark} />
            <Text style={styles.chipText}>{s.label}</Text>
          </View>
        ))}
        <View style={[styles.chip, !staff.permissions.revenue && styles.chipMuted]}>
          <Ionicons name={staff.permissions.revenue ? 'cash-outline' : 'eye-off-outline'} size={13} color={staff.permissions.revenue ? C.success : C.text2} />
          <Text style={[styles.chipText, { color: staff.permissions.revenue ? C.success : C.text2 }]}>
            {staff.permissions.revenue ? 'Vede gli incassi' : 'Incassi nascosti'}
          </Text>
        </View>
        {staff.permissions.cashCollect && (
          <View style={[styles.chip, { backgroundColor: C.successSoft }]}>
            <Ionicons name="wallet-outline" size={13} color={C.success} />
            <Text style={[styles.chipText, { color: C.success }]}>Segna incassi ritirati</Text>
          </View>
        )}
      </View>
    </View>
    <Ionicons name="chevron-forward" size={18} color={C.muted} />
  </PressableScale>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: R.xl, borderWidth: 1,
    borderColor: C.border, backgroundColor: C.surface, marginBottom: 10,
  },
  off: { backgroundColor: C.hover },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarOff: { backgroundColor: C.sunken },
  avatarText: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: C.primary },
  top: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  name: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  user: { fontFamily: FONT, fontSize: 13, fontWeight: '600', color: C.muted },
  pill: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: R.pill },
  pillOn: { backgroundColor: C.successSoft },
  pillOff: { backgroundColor: C.errorSoft },
  pillText: { fontFamily: FONT, fontSize: 11, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: R.pill, backgroundColor: C.primarySoft },
  chipMuted: { backgroundColor: C.sunken },
  chipProfile: { backgroundColor: C.text },
  chipText: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: C.primaryDark },
});
