import { androidShadow } from '../theme/androidShadow';
import type { ViewInstance } from 'react-native';
import { useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { colors, fonts } from '../theme';

export const SEARCH_RADII_KM = Array.from({ length: 10 }, (_, index) => (index + 1) * 5);

export type SearchRadius = number | null;
export const searchRadiusLabel = (radius: SearchRadius) => radius === null ? 'Any distance' : `${radius} km`;

export function RadiusDropdown({ value, onChange }: { value: SearchRadius; onChange: (value: SearchRadius) => void }) {
  const anchor = useRef<ViewInstance>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const menuHeight = Math.min(320, height - insets.top - insets.bottom - 32);
  const close = () => setPosition(undefined);
  const open = () => anchor.current?.measureInWindow((x, y, w, h) => {
    setPosition({ left: Math.max(16, Math.min(x + w - 180, width - 196)), top: Math.max(insets.top + 8, Math.min(y + h + 8, height - insets.bottom - menuHeight - 16)) });
  });
  return <>
    <View ref={anchor} collapsable={false}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Search distance: ${searchRadiusLabel(value)}`} accessibilityState={{ expanded: !!position }} onPress={open} style={styles.trigger}>
        <Image source={require('../../assets/images/location - upgrade.png')} resizeMode="contain" style={{width:18,height:18}} />
        <Text style={styles.value}>{searchRadiusLabel(value)}</Text>
        <View style={{ transform: [{ rotate: '90deg' }] }}><AppIcon name="chevronRight" size={16} color={colors.primaryBrandBlue} /></View>
      </Pressable>
    </View>
    <Modal visible={!!position} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close radius menu" />
      {position && <View accessibilityViewIsModal style={[styles.menu, { ...position, maxHeight: menuHeight }]}>
        <Text style={styles.heading}>Search radius</Text>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {[null, ...SEARCH_RADII_KM].map((radius) => <Pressable key={radius ?? 'any'} accessibilityRole="radio" accessibilityState={{ checked: radius === value }} onPress={() => { onChange(radius); close(); }} style={[styles.option, radius === value && styles.selected]}>
            <Text style={[styles.optionText, radius === value && styles.value]}>{searchRadiusLabel(radius)}</Text>
            {radius === value && <AppIcon name="check" size={18} color={colors.primaryBrandBlue} />}
          </Pressable>)}
        </ScrollView>
      </View>}
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.borderGray, borderRadius: 22, backgroundColor: colors.white },
  value: { fontFamily: fonts.medium, fontSize: 13, color: colors.primaryBrandBlue },
  menu: { position: 'absolute', width: 180, padding: 8, borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderGray, ...androidShadow(8), shadowColor: colors.primaryDark, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.12, shadowRadius: 16 },
  heading: { padding: 10, fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
  option: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 10 },
  selected: { backgroundColor: '#EDF2FF' },
  optionText: { fontFamily: fonts.regular, fontSize: 14, color: colors.textPrimary },
});
