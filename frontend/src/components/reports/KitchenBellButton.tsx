import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useKitchenBell } from '../../services/kitchenBell';
import { notify } from '../../store/toastStore';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';

// Acceso solo su questo dispositivo: suona a ogni nuovo piatto per la cucina
export const KitchenBellButton = () => {
  const enabled = useKitchenBell((s) => s.enabled);
  const toggle = useKitchenBell((s) => s.toggle);
  const onPress = () => {
    toggle();
    notify(enabled ? 'Campanello spento su questo dispositivo' : 'Campanello acceso: suonerà a ogni nuovo piatto per la cucina');
  };
  return (
    <PressableScale onPress={onPress} style={[styles.btn, enabled && styles.on]} testID="kitchen-bell-toggle"
      accessibilityLabel={enabled ? 'Spegni campanello' : 'Accendi campanello'} accessibilityState={{ checked: enabled }}>
      <Ionicons name={enabled ? 'notifications' : 'notifications-off-outline'} size={18} color={enabled ? '#fff' : C.text2} />
      <Text style={[styles.text, enabled && { color: '#fff' }]} testID="kitchen-bell-state">{enabled ? 'Campanello' : 'Muto'}</Text>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: R.pill,
    backgroundColor: C.sunken, borderWidth: 1, borderColor: C.border,
  },
  on: { backgroundColor: C.warning, borderColor: C.warning },
  text: { fontFamily: FONT, fontSize: 13, fontWeight: '800', color: C.text2 },
});
