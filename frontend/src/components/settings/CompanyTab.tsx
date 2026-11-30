import React, { useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { CompanyInfo, OwnerSettings, ownerApi } from '../../services/ownerApi';
import { API_URL } from '../../services/config';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { C, FONT, R } from '../../theme/tokens';
import { Btn, Field, GroupTitle, Row, s } from './parts';

type Props = { settings: OwnerSettings; onSaved: (s: OwnerSettings) => void };

const ftpBody = (st: OwnerSettings) => ({ host: st.ftp.host, port: st.ftp.port, user: st.ftp.user, directory: st.ftp.directory });

// Dati dell'azienda e logo (stampa del menu e sito)
export const CompanyTab = ({ settings, onSaved }: Props) => {
  const [form, setForm] = useState<CompanyInfo>(settings.company);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const set = (k: keyof CompanyInfo) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      onSaved(await ownerApi.saveSettings({ company: form, menu: settings.menu, ftp: ftpBody(settings) }));
      notify('Dati aziendali salvati');
    } catch (e) {
      notify(formatApiError(e, 'Salvataggio non riuscito'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;
    setLogoBusy(true);
    try {
      const updated = await ownerApi.uploadLogo({
        uri: asset.uri, name: asset.fileName || 'logo.png', type: asset.mimeType || 'image/png',
        webFile: Platform.OS === 'web' ? (asset as any).file : undefined,
      });
      onSaved(updated);
      notify('Logo aggiornato');
    } catch (e) {
      notify(formatApiError(e, 'Caricamento del logo non riuscito'), 'error');
    } finally {
      setLogoBusy(false);
    }
  };

  const removeLogo = async () => {
    setLogoBusy(true);
    try {
      onSaved(await ownerApi.deleteLogo());
      notify('Logo rimosso');
    } catch (e) {
      notify(formatApiError(e, 'Impossibile rimuovere il logo'), 'error');
    } finally {
      setLogoBusy(false);
    }
  };

  return (
    <View testID="settings-company-tab">
      <GroupTitle icon="image-outline" title="Logo del locale" note="Compare sul menu stampato. PNG, JPG o WEBP, massimo 5 MB." />
      <View style={styles.logoRow}>
        <View style={styles.logoBox} testID="settings-logo-preview">
          {settings.logo_url
            ? <Image source={{ uri: `${API_URL}${settings.logo_url}` }} style={styles.logo} resizeMode="contain" />
            : <Ionicons name="storefront-outline" size={34} color={C.muted} />}
        </View>
        <View style={{ gap: 8, flex: 1 }}>
          <Text style={styles.logoName}>{settings.name}</Text>
          <View style={s.actions}>
            <Btn label={settings.logo_url ? 'Cambia logo' : 'Carica logo'} icon="cloud-upload-outline" tone="soft" onPress={pickLogo} busy={logoBusy} testID="settings-logo-upload" />
            {!!settings.logo_url && <Btn label="Rimuovi" icon="trash-outline" tone="danger" onPress={removeLogo} disabled={logoBusy} testID="settings-logo-remove" />}
          </View>
        </View>
      </View>
      <View style={s.divider} />
      <GroupTitle icon="business-outline" title="Dati aziendali" note="Ragione sociale, partita IVA e contatti del locale." />
      <Field label="Ragione sociale" value={form.legal_name} onChange={set('legal_name')} testID="settings-company-legal-name" />
      <Row>
        <Field half label="Partita IVA" value={form.vat_number} onChange={set('vat_number')} testID="settings-company-vat" />
        <Field half label="Telefono" value={form.phone} onChange={set('phone')} keyboardType="phone-pad" testID="settings-company-phone" />
      </Row>
      <Field label="Indirizzo" value={form.address} onChange={set('address')} testID="settings-company-address" />
      <Field label="Email del locale" value={form.email} onChange={set('email')} keyboardType="email-address" testID="settings-company-email" />
      <View style={s.actions}>
        <Btn label="Salva dati aziendali" icon="checkmark" onPress={save} busy={saving} testID="settings-company-save" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  logoBox: {
    width: 96, height: 96, borderRadius: R.xl, backgroundColor: C.sunken, borderWidth: 1, borderColor: C.border,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  logo: { width: 84, height: 84 },
  logoName: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
});
