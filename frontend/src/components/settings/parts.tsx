import React from 'react';
import { ActivityIndicator, KeyboardTypeOptions, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '../motion/PressableScale';
import { C, FONT, R } from '../../theme/tokens';

type FieldProps = {
  label: string; value: string; onChange: (v: string) => void; testID: string; placeholder?: string;
  secure?: boolean; keyboardType?: KeyboardTypeOptions; multiline?: boolean; hint?: string; editable?: boolean; half?: boolean;
};

export const Field = ({ label, value, onChange, testID, placeholder, secure, keyboardType, multiline, hint, editable = true, half }: FieldProps) => (
  <View style={[s.field, half && s.half]}>
    <Text style={s.label}>{label}</Text>
    <TextInput
      style={[s.input, multiline && s.multiline, !editable && s.readOnly]}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={C.muted}
      secureTextEntry={secure}
      keyboardType={keyboardType}
      multiline={multiline}
      editable={editable}
      autoCapitalize={secure || keyboardType === 'email-address' ? 'none' : 'sentences'}
      autoCorrect={false}
      testID={testID}
    />
    {!!hint && <Text style={s.hint}>{hint}</Text>}
  </View>
);

export const Row = ({ children }: { children: React.ReactNode }) => <View style={s.row}>{children}</View>;

export const GroupTitle = ({ icon, title, note }: { icon: string; title: string; note?: string }) => (
  <View style={s.group}>
    <View style={s.groupIcon}><Ionicons name={icon as any} size={18} color={C.primary} /></View>
    <View style={{ flex: 1 }}>
      <Text style={s.groupTitle}>{title}</Text>
      {!!note && <Text style={s.groupNote}>{note}</Text>}
    </View>
  </View>
);

export const SwitchRow = ({ label, note, value, onChange, testID, icon }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void; testID: string; icon?: string }) => (
  <PressableScale scaleTo={0.98} onPress={() => onChange(!value)} style={[s.switchRow, value && s.switchRowOn]} testID={`${testID}-row`}>
    {!!icon && <Ionicons name={icon as any} size={20} color={value ? C.primary : C.text2} />}
    <View style={{ flex: 1 }}>
      <Text style={s.switchLabel}>{label}</Text>
      {!!note && <Text style={s.groupNote}>{note}</Text>}
    </View>
    <Switch value={value} onValueChange={onChange} trackColor={{ true: C.primary, false: C.borderStrong }} thumbColor="#fff" testID={testID} />
  </PressableScale>
);

type BtnProps = { label: string; icon?: string; onPress: () => void; busy?: boolean; disabled?: boolean; tone?: 'primary' | 'soft' | 'danger' | 'dangerSolid'; testID: string };

export const Btn = ({ label, icon, onPress, busy, disabled, tone = 'primary', testID }: BtnProps) => {
  const t = TONES[tone];
  return (
    <PressableScale onPress={onPress} disabled={busy || disabled} testID={testID}
      style={[s.btn, { backgroundColor: t.bg }, (busy || disabled) && { opacity: 0.55 }]}>
      {busy ? <ActivityIndicator size="small" color={t.fg} /> : !!icon && <Ionicons name={icon as any} size={17} color={t.fg} />}
      <Text style={[s.btnText, { color: t.fg }]}>{label}</Text>
    </PressableScale>
  );
};

const TONES = {
  primary: { bg: C.primary, fg: '#fff' },
  soft: { bg: C.primarySoft, fg: C.primaryDark },
  danger: { bg: C.errorSoft, fg: C.errorFg },
  dangerSolid: { bg: C.error, fg: '#fff' },
};

export const s = StyleSheet.create({
  field: { marginBottom: 14 },
  half: { flexGrow: 1, flexBasis: 220 },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 },
  label: { fontFamily: FONT, fontSize: 13, fontWeight: '700', color: C.text2, marginBottom: 6 },
  input: {
    fontFamily: FONT, fontSize: 15, color: C.text, backgroundColor: C.sunken, borderWidth: 1, borderColor: C.border,
    borderRadius: R.md, paddingHorizontal: 14, minHeight: 46, paddingVertical: 10,
  },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  readOnly: { color: C.text2, backgroundColor: C.hover },
  hint: { fontFamily: FONT, fontSize: 12, color: C.muted, marginTop: 5 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginBottom: 14 },
  groupIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  groupTitle: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  groupNote: { fontFamily: FONT, fontSize: 12, color: C.muted, marginTop: 2 },
  switchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderRadius: R.lg,
    borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, marginBottom: 8,
  },
  switchRowOn: { borderColor: '#B3E2FF', backgroundColor: C.primarySoft },
  switchLabel: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 20, borderRadius: R.pill },
  btnText: { fontFamily: FONT, fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 18 },
});
