import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OwnerSettings, ownerApi } from '../../services/ownerApi';
import { ModalSheet } from '../motion/ModalSheet';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R, elevation } from '../../theme/tokens';
import { CompanyTab } from './CompanyTab';
import { SiteTab } from './SiteTab';
import { TeamTab } from './TeamTab';
import { RidersTab } from './RidersTab';
import { Btn } from './parts';

type Tab = 'company' | 'team' | 'riders' | 'site';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'company', label: 'Azienda', icon: 'business' },
  { id: 'team', label: 'Team', icon: 'people' },
  { id: 'riders', label: 'Rider', icon: 'bicycle' },
  { id: 'site', label: 'Sito e FTP', icon: 'globe' },
];

// Impostazioni del titolare: dati del locale, team, sito
export const SettingsModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
  const [tab, setTab] = useState<Tab>('company');
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [error, setError] = useState(false);
  const phone = useWindowDimensions().width < 700;

  const fetchSettings = () => ownerApi.getSettings().then(setSettings).catch(() => setError(true));
  const load = () => { setError(false); fetchSettings(); };
  useEffect(() => { fetchSettings(); }, []);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={[styles.overlay, phone && styles.overlayPhone]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ModalSheet style={[styles.card, phone && styles.cardPhone]} testID="settings-modal">
          <View style={styles.header}>
            <View style={styles.headIcon}><Ionicons name="settings" size={20} color={C.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Impostazioni</Text>
              {!!settings && <Text style={styles.subtitle} numberOfLines={1}>{settings.name}</Text>}
            </View>
            <PressableScale onPress={onClose} style={styles.close} testID="settings-close" accessibilityLabel="Chiudi">
              <Ionicons name="close" size={22} color={C.text2} />
            </PressableScale>
          </View>
          <View style={styles.tabs}>
            {TABS.map((t) => {
              const on = tab === t.id;
              return (
                <PressableScale key={t.id} containerStyle={{ flex: phone && !on ? 0.6 : 1 }} accessibilityLabel={t.label} onPress={() => setTab(t.id)} style={[styles.tab, on && styles.tabOn]} testID={`settings-tab-${t.id}`}>
                  <Ionicons name={(on ? t.icon : `${t.icon}-outline`) as any} size={17} color={on ? C.primary : C.text2} />
                  {(!phone || on) && <Text style={[styles.tabText, on && styles.tabTextOn]} numberOfLines={1}>{t.label}</Text>}
                </PressableScale>
              );
            })}
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyInner} keyboardShouldPersistTaps="handled">
            {tab === 'team' && <TeamTab />}
            {tab === 'riders' && <RidersTab />}
            {(tab === 'company' || tab === 'site') && !settings && !error && <ActivityIndicator color={C.primary} style={{ marginVertical: 40 }} />}
            {(tab === 'company' || tab === 'site') && error && (
              <View style={{ alignItems: 'center', gap: 10, marginVertical: 30 }}>
                <Text style={styles.subtitle}>Impossibile caricare le impostazioni.</Text>
                <Btn label="Riprova" tone="soft" onPress={load} testID="settings-retry" />
              </View>
            )}
            {tab === 'company' && settings && <CompanyTab settings={settings} onSaved={setSettings} />}
            {tab === 'site' && settings && <SiteTab settings={settings} onSaved={setSettings} />}
          </ScrollView>
        </ModalSheet>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(42,53,71,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  overlayPhone: { padding: 0, justifyContent: 'flex-end' },
  card: { width: '100%', maxWidth: 820, height: '92%', backgroundColor: C.surface, borderRadius: 24, overflow: 'hidden', ...elevation(3) },
  cardPhone: { height: '96%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 12 },
  headIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT, fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.4 },
  subtitle: { fontFamily: FONT, fontSize: 13, fontWeight: '600', color: C.muted },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.sunken, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 6, marginHorizontal: 22, padding: 4, borderRadius: R.pill, backgroundColor: C.sunken },
  tab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 42, borderRadius: R.pill, paddingHorizontal: 8 },
  tabOn: { backgroundColor: C.surface, ...elevation(1) },
  tabText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.text2 },
  tabTextOn: { color: C.primary },
  body: { flex: 1 },
  bodyInner: { padding: 22, paddingBottom: 40 },
});
