import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FtpSettings, MenuMessages, OwnerSettings, ownerApi } from '../../services/ownerApi';
import { formatApiError } from '../../store/authStore';
import { notify } from '../../store/toastStore';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';
import { Btn, Field, GroupTitle, Row, s } from './parts';

const WEEKDAYS = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

type Props = { settings: OwnerSettings; onSaved: (s: OwnerSettings) => void };

// Messaggi del menu sul sito e accesso FTP per pubblicarlo
export const SiteTab = ({ settings, onSaved }: Props) => {
  const [menu, setMenu] = useState<MenuMessages>(settings.menu);
  const [ftp, setFtp] = useState<FtpSettings>({ ...settings.ftp, password: '' });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const setF = (k: keyof FtpSettings) => (v: string) => setFtp((f) => ({ ...f, [k]: k === 'port' ? Number(v.replace(/\D/g, '')) || 0 : v }));
  const toggleDay = (d: string) => setMenu((m) => ({
    ...m, closing_days: m.closing_days.includes(d) ? m.closing_days.filter((x) => x !== d) : [...m.closing_days, d],
  }));
  const ftpBody = () => ({ host: ftp.host, port: ftp.port || 21, user: ftp.user, directory: ftp.directory, password: ftp.password || undefined });

  const save = async () => {
    setSaving(true);
    try {
      const updated = await ownerApi.saveSettings({ company: settings.company, menu, ftp: ftpBody() });
      onSaved(updated);
      setFtp({ ...updated.ftp, password: '' });
      notify('Impostazioni del sito salvate');
    } catch (e) {
      notify(formatApiError(e, 'Salvataggio non riuscito'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      notify((await ownerApi.testFtp(ftpBody())).message || 'Collegamento riuscito');
    } catch (e) {
      notify(formatApiError(e, 'Collegamento non riuscito'), 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <View testID="settings-site-tab">
      <GroupTitle icon="calendar-outline" title="Giorni di chiusura" note="In questi giorni il sito mostra il messaggio di chiusura." />
      <View style={styles.days}>
        {WEEKDAYS.map((d) => {
          const on = menu.closing_days.includes(d);
          return (
            <PressableScale key={d} onPress={() => toggleDay(d)} style={[styles.day, on && styles.dayOn]} testID={`settings-closing-day-${d}`}>
              <Text style={[styles.dayText, on && styles.dayTextOn]}>{d}</Text>
            </PressableScale>
          );
        })}
      </View>
      <Field label="Messaggio nei giorni di chiusura" value={menu.closing_message} onChange={(v) => setMenu((m) => ({ ...m, closing_message: v }))} multiline testID="settings-closing-message" placeholder="Oggi siamo chiusi. Torna domani per il menu." />
      <Field label="Messaggio quando il menu non è ancora pronto" value={menu.pending_message} onChange={(v) => setMenu((m) => ({ ...m, pending_message: v }))} multiline testID="settings-pending-message" placeholder="Il menu del giorno non è ancora disponibile." />
      <View style={s.divider} />
      <GroupTitle icon="server-outline" title="Pubblicazione sul sito (FTP)" note="Dove viene caricato il menu del giorno. Chiedi questi dati a chi gestisce il tuo sito." />
      <Row>
        <Field half label="Server FTP" value={ftp.host} onChange={setF('host')} keyboardType="url" testID="settings-ftp-host" placeholder="ftp.miosito.it" />
        <Field half label="Porta" value={String(ftp.port || '')} onChange={setF('port')} keyboardType="number-pad" testID="settings-ftp-port" />
      </Row>
      <Row>
        <Field half label="Utente FTP" value={ftp.user} onChange={setF('user')} keyboardType="email-address" testID="settings-ftp-user" />
        <Field half label="Password FTP" value={ftp.password || ''} onChange={setF('password')} secure testID="settings-ftp-password"
          placeholder={settings.ftp.has_password ? '•••••••• (salvata)' : 'Password'}
          hint={settings.ftp.has_password ? 'Lascia vuoto per tenere quella salvata' : undefined} />
      </Row>
      <Field label="Cartella sul server" value={ftp.directory} onChange={setF('directory')} keyboardType="url" testID="settings-ftp-directory" placeholder="www/menu" />
      <View style={s.actions}>
        <Btn label="Salva" icon="checkmark" onPress={save} busy={saving} testID="settings-site-save" />
        <Btn label="Prova collegamento" icon="pulse-outline" tone="soft" onPress={test} busy={testing} testID="settings-ftp-test" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  day: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  dayOn: { backgroundColor: C.warningSoft, borderColor: '#FFDDA0' },
  dayText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.text2, textTransform: 'capitalize' },
  dayTextOn: { color: C.warningFg },
});
