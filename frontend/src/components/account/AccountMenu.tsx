import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { usePermissions } from '../../store/permissions';
import { ModalSheet } from '../motion/ModalSheet';
import { PressableScale } from '../motion/PressableScale';
import { ChangePasswordModal } from '../ChangePasswordModal';
import { PasswordGate } from '../settings/PasswordGate';
import { SettingsModal } from '../settings/SettingsModal';
import { C, FONT, R, elevation } from '../../theme/tokens';

type Variant = 'pill' | 'sidebar' | 'rail';
type Step = '' | 'menu' | 'gate' | 'settings' | 'password';

const Item = ({ icon, label, onPress, testID, danger }: { icon: string; label: string; onPress: () => void; testID: string; danger?: boolean }) => (
  <PressableScale scaleTo={0.98} onPress={onPress} testID={testID} style={({ hovered }: any) => [styles.item, hovered && { backgroundColor: C.hover }, danger && styles.itemDanger]}>
    <Ionicons name={icon as any} size={20} color={danger ? '#fff' : C.text2} />
    <Text style={[styles.itemText, danger && { color: '#fff' }]}>{label}</Text>
  </PressableScale>
);

// Profilo: impostazioni del locale (titolare), cambio password, uscita
export const AccountMenu = ({ variant = 'pill' }: { variant?: Variant }) => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { isOwner } = usePermissions();
  const [step, setStep] = useState<Step>('');
  const [confirmExit, setConfirmExit] = useState(false);
  const name = user?.name || user?.tenant_name || '';
  const role = isOwner ? 'Titolare' : `Team · @${user?.username || ''}`;
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  // Una finestra alla volta: si apre la successiva quando la precedente è chiusa
  const go = (next: Step) => { setStep(''); setTimeout(() => setStep(next), 220); };

  return (
    <>
      <PressableScale scaleTo={0.96} onPress={() => { setConfirmExit(false); setStep('menu'); }} testID="account-menu-button" accessibilityLabel="Account"
        style={({ hovered }: any) => [variant === 'sidebar' ? styles.sideTrigger : styles.trigger, variant === 'rail' && { paddingRight: 3 }, hovered && { backgroundColor: C.hover }]}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{initial}</Text></View>
        {variant === 'sidebar' && (
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            <Text style={styles.role} numberOfLines={1}>{role}</Text>
          </View>
        )}
        {variant !== 'rail' && <Ionicons name="chevron-down" size={16} color={C.text2} />}
      </PressableScale>

      <Modal visible={step === 'menu'} transparent animationType="fade" onRequestClose={() => setStep('')}>
        <Pressable style={styles.overlay} onPress={() => setStep('')} testID="account-menu-overlay">
          <ModalSheet style={styles.sheet} testID="account-menu">
            <Pressable>
              <View style={styles.head}>
                <View style={[styles.avatar, styles.avatarBig]}><Text style={[styles.avatarText, { fontSize: 20 }]}>{initial}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.headName} numberOfLines={1} testID="account-menu-name">{name}</Text>
                  <Text style={styles.role} testID="account-menu-role">{role}</Text>
                  {!!user?.tenant_name && <Text style={styles.role} numberOfLines={1}>{user.tenant_name}</Text>}
                </View>
              </View>
              {isOwner && <Item icon="settings-outline" label="Impostazioni e team" onPress={() => go('gate')} testID="account-menu-settings" />}
              <Item icon="key-outline" label="Cambia la mia password" onPress={() => go('password')} testID="account-menu-password" />
              <Item icon="log-out-outline" label={confirmExit ? 'Tocca di nuovo per uscire' : 'Esci'} danger={confirmExit}
                onPress={() => (confirmExit ? logout() : setConfirmExit(true))} testID="logout-button" />
            </Pressable>
          </ModalSheet>
        </Pressable>
      </Modal>

      <ChangePasswordModal visible={step === 'password'} onClose={() => setStep('')} />
      {isOwner && <PasswordGate visible={step === 'gate'} onCancel={() => setStep('')} onUnlocked={() => go('settings')} />}
      {isOwner && step === 'settings' && <SettingsModal visible onClose={() => setStep('')} />}
    </>
  );
};

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 6, padding: 3, paddingRight: 10, minHeight: 44,
    borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
  },
  sideTrigger: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: R.lg, borderWidth: 1, borderColor: C.border },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarBig: { width: 48, height: 48, borderRadius: 24 },
  avatarText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.primary },
  name: { fontFamily: FONT, fontSize: 14, fontWeight: '800', color: C.text },
  role: { fontFamily: FONT, fontSize: 12, fontWeight: '600', color: C.muted, marginTop: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(42,53,71,0.35)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 360, backgroundColor: C.surface, borderRadius: 22, padding: 10, ...elevation(3) },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: C.border },
  headName: { fontFamily: FONT, fontSize: 17, fontWeight: '800', color: C.text },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 14, borderRadius: R.lg },
  itemDanger: { backgroundColor: C.error },
  itemText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text },
});
