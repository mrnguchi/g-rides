import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { AppIcon } from './AppIcon';

export function CarSearchBar({ value, onChangeText, onFilterPress, filtersExpanded, filterCount = 0, placeholder = 'Search your car', accessibilityLabel = 'Search cars', backgroundColor = colors.white }: {
  value: string; onChangeText: (value: string) => void; onFilterPress: () => void;
  filtersExpanded?: boolean; filterCount?: number;
  placeholder?: string; accessibilityLabel?: string; backgroundColor?: string;
}) {
  return <View style={[s.row, {backgroundColor}]}>
    <View style={s.search}><AppIcon name="discover" size={19} color={colors.textSecondary} /><TextInput accessibilityLabel={accessibilityLabel} placeholder={placeholder} placeholderTextColor={colors.textSecondary} value={value} onChangeText={onChangeText} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={s.input} />{!!value && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => onChangeText('')}><AppIcon name="close" size={18} /></Pressable>}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Filters${filterCount ? `, ${filterCount} active` : ''}`} accessibilityState={filtersExpanded === undefined ? undefined : { expanded: filtersExpanded }} onPress={onFilterPress} style={({ pressed }) => [s.filter, filtersExpanded && s.selected, pressed && s.pressed]}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.white} strokeWidth={1.4} strokeLinecap="round">
        <Path d="M4 8h5m4 0h7M4 16h9m4 0h3" />
        <Circle cx={11} cy={8} r={2} /><Circle cx={15} cy={16} r={2} />
      </Svg>
      {filterCount > 0 && <View style={s.dot} />}
    </Pressable>
  </View>;
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, padding: 4, paddingLeft: 15, marginBottom: 8, borderRadius: 28, backgroundColor: colors.white },
  search: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: fonts.regular, color: colors.textPrimary, fontSize: 14 },
  filter: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryDark },
  selected: { backgroundColor: colors.primaryBrandBlue },
  pressed: { opacity: 0.75 },
  dot: { position: 'absolute', top: 6, right: 6, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.orange, borderWidth: 1, borderColor: colors.white },
});
