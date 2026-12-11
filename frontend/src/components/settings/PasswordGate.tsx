import React, { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../services/api';
import { formatApiError, useAuthStore } from '../../store/authStore';
import { ModalSheet } from '../motion/ModalSheet';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';

// Prima delle impostazioni il titolare riconferma la sua password (il tablet può essere usato da altri)
export const PasswordGate = ({ visible, onCancel, onUnlocked }: { visible: boolean; onCancel: () => void; onUnlocked: () => void }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const user = useAuthStore((st) => st.user);

  const close = () => { setPassword(''); setError(''); onCancel(); };
  const submit = async () => {
    if (!password) return setError('Scrivi la tua password');
    setBusy(true);
    try {
      await authApi.verifyPassword(password);
      setPassword(''); setError('');
      onUnlocked();
    } catch (e) {
      setError(formatApiError(e, 'Password non corretta'));
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <ModalSheet zoom style={styles.card} testID="settings-password-modal">
          <View style={styles.icon}><Ionicons name="lock-closed" size={26} color={C.primary} /></View>
          <Text style={styles.title}>Area del titolare</Text>
          <Text style={styles.note}>Conferma la password con cui accedi a Bancomanda</Text>
          {/* Nome utente nascosto: Chrome abbina la password a questo campo invece di riempire la ricerca sotto la finestra */}
          <TextInput value={user?.username || user?.email || ''} editable={false} autoComplete="username" style={styles.hiddenUser}
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...({ tabIndex: -1, 'aria-hidden': true } as any)}
            testID="settings-password-username" />
          <TextInput style={styles.input} value={password} onChangeText={setPassword} onSubmitEditing={submit} secureTextEntry autoFocus
            autoComplete="current-password" placeholder="Password" placeholderTextColor={C.muted} testID="settings-password-input" />
          {!!error && <Text style={styles.error} testID="settings-password-error">{error}</Text>}
          <View style={styles.row}>
            <PressableScale containerStyle={{ flex: 1 }} style={[styles.btn, styles.cancel]} onPress={close} testID="settings-password-cancel">
              <Text style={[styles.btnText, { color: C.text2 }]}>Annulla</Text>
            </PressableScale>
            <PressableScale containerStyle={{ flex: 1 }} style={[styles.btn, styles.ok]} onPress={submit} disabled={busy} testID="settings-password-submit">
              {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={[styles.btnText, { color: '#fff' }]}>Apri</Text>}
            </PressableScale>
          </View>
        </ModalSheet>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(42,53,71,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, backgroundColor: C.surface, borderRadius: 24, padding: 24, alignItems: 'center' },
  icon: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  title: { fontFamily: FONT, fontSize: 19, fontWeight: '800', color: C.text },
  note: { fontFamily: FONT, fontSize: 13, color: C.text2, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  input: {
    alignSelf: 'stretch', fontFamily: FONT, fontSize: 16, color: C.text, backgroundColor: C.sunken, borderWidth: 1,
    borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, minHeight: 48,
  },
  hiddenUser: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', left: 0, top: 0 },
  error: { fontFamily: FONT, fontSize: 13, fontWeight: '600', color: C.errorFg, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 18 },
  btn: { minHeight: 46, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  cancel: { backgroundColor: C.sunken },
  ok: { backgroundColor: C.primary },
  btnText: { fontFamily: FONT, fontSize: 15, fontWeight: '700' },
});
