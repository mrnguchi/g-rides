import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CAR_SPEC_CATALOG, type CarSpecId } from '../constants/carSpecs';
import { colors, fonts } from '../theme';
import type { Vehicle } from '../types/map';
import { AppIcon } from './AppIcon';

export type VehicleSpecSelection = {
  transmission?: string; fuelType?: string; seats?: number; doors?: number;
  drivetrain?: Vehicle['drivetrain']; airConditioning?: boolean;
  features?: Vehicle['features'];
};
const options: Partial<Record<CarSpecId, readonly (string | number)[]>> = {
  transmission: ['Automatic', 'Manual'],
  fuelType: ['Petrol', 'Diesel', 'Hybrid', 'Electric'],
  seats: Array.from({ length: 20 }, (_, i) => i + 1),
  doors: [2, 3, 4, 5, 6],
  drivetrain: ['FWD', 'RWD', 'AWD', '4WD'],
};

export function VehicleSpecSelector({ value, onChange }: {
  value: VehicleSpecSelection; onChange: (value: VehicleSpecSelection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<CarSpecId>();
  const values = { ...value.features, ...value };
  const selected = CAR_SPEC_CATALOG.filter(spec => {
    const v = values[spec.id as keyof typeof values];
    return v !== undefined && v !== false && v !== 'Not specified' && v !== 'unknown';
  });
  const select = (id: CarSpecId, next: string | number | boolean | undefined) => {
    if (id in options || id === 'airConditioning') onChange({ ...value, [id]: next });
    else onChange({ ...value, features: { ...value.features, [id]: Boolean(next) } });
  };
  return <View style={s.section}>
    <Text style={s.title}>Car specs</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(v => !v)} style={s.trigger}>
      <View style={s.copy}><Text style={s.name}>Select specifications</Text><Text style={s.hint}>{selected.length ? `${selected.length} selected` : 'Choose the features your car has'}</Text></View>
      <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><AppIcon name="chevronRight" size={20} color={colors.primaryBrandBlue} /></View>
    </Pressable>
    {open ? <View style={s.menu}>
      {CAR_SPEC_CATALOG.map(spec => {
        const current = values[spec.id as keyof typeof values];
        const checked = selected.some(item => item.id === spec.id);
        const choices = options[spec.id];
        return <View key={spec.id}>
          <Pressable accessibilityRole={choices ? 'button' : 'checkbox'}
            accessibilityLabel={spec.label} accessibilityState={choices ? { expanded: expanded === spec.id } : { checked }}
            onPress={() => choices ? setExpanded(expanded === spec.id ? undefined : spec.id) : select(spec.id, !checked)}
            style={[s.row, checked && s.selected]}>
            <Image source={spec.icon} style={s.icon} resizeMode="contain" />
            <Text style={s.rowName}>{spec.label}</Text>
            {choices ? <Text style={s.value}>{checked ? String(current) : 'Select'}</Text> : <View style={[s.check, checked && s.checked]}>{checked && <Text style={s.tick}>✓</Text>}</View>}
          </Pressable>
          {choices && expanded === spec.id && <View style={s.choices}>
            {['Not specified', ...choices].map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: current === option || (current === undefined && option === 'Not specified') }} onPress={() => { select(spec.id, option === 'Not specified' ? undefined : option); setExpanded(undefined); }} style={[s.choice, current === option && s.selected]}><Text style={s.value}>{option}</Text></Pressable>)}
          </View>}
        </View>;
      })}
      <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={s.done}><Text style={s.value}>Done</Text></Pressable>
    </View> : !!selected.length && <View style={s.chips}>{selected.map(spec => <View key={spec.id} style={s.chip}><Image source={spec.icon} style={s.smallIcon} resizeMode="contain" /><Text style={s.hint}>{spec.label}{options[spec.id] ? ` · ${values[spec.id as keyof typeof values]}` : ''}</Text></View>)}</View>}
  </View>;
}
const s = StyleSheet.create({
  section: { marginTop: 24 }, title: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.primaryDark, marginBottom: 12 },
  trigger: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, backgroundColor: colors.backgroundLight },
  copy: { flex: 1 }, name: { fontFamily: fonts.medium, fontSize: 14, color: colors.primaryDark }, hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  menu: { padding: 8, marginTop: 8, borderRadius: 18, backgroundColor: colors.backgroundLight },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, padding: 12, borderRadius: 14, marginBottom: 4, backgroundColor: colors.white },
  selected: { backgroundColor: colors.surfaceGray }, rowName: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.primaryDark },
  icon: { width: 25, height: 25 }, smallIcon: { width: 18, height: 18 }, value: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.primaryBrandBlue },
  check: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.surfaceGray, alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: colors.primaryBrandBlue }, tick: { color: colors.white, fontSize: 13 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 }, choice: { padding: 12, minHeight: 44, borderRadius: 14, backgroundColor: colors.white },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }, chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, padding: 9, backgroundColor: colors.backgroundLight },
  done: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
