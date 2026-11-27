import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CAR_SPEC_CATALOG } from '../constants/carSpecs';
import { colors, fonts } from '../theme';
import type { Vehicle } from '../types/map';

type SpecVehicle = Pick<Vehicle, 'id' | 'features' | 'seats' | 'doors' | 'drivetrain' | 'airConditioning'> & {
  transmission?: string;
  fuelType?: string;
};

export function CarSpecs({ vehicle, textColor = colors.textPrimary }: { vehicle: SpecVehicle; textColor?: string }) {
  const [visibleCount, setVisibleCount] = useState(6);
  useEffect(() => { setVisibleCount(6); }, [vehicle.id]);
  const values: Record<string, string | number | boolean | undefined> = {
    ...vehicle.features,
    transmission: vehicle.transmission,
    fuelType: vehicle.fuelType,
    seats: vehicle.seats,
    doors: vehicle.doors,
    drivetrain: vehicle.drivetrain,
    airConditioning: vehicle.airConditioning,
  };
  const specs = CAR_SPEC_CATALOG.filter(({ id }) => values[id] !== undefined && values[id] !== false);

  return <View style={styles.section}>
    <Text style={[styles.heading, { color: textColor }]}>Car specs</Text>
    {specs.length ? <View style={styles.grid}>
      {specs.slice(0, visibleCount).map(({ id, label, icon }) => <View key={id} style={styles.card}>
        <Image source={icon} resizeMode="contain" style={styles.icon} />
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, { color: textColor }]}>{values[id] === true ? 'Included' : String(values[id])}</Text>
      </View>)}
    </View> : <Text style={styles.empty}>Specifications have not been added yet.</Text>}
    {visibleCount < specs.length && <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${Math.min(3, specs.length - visibleCount)} more car specs`}
      onPress={() => setVisibleCount(count => count + 3)}
      style={({ pressed }) => [styles.moreButton, pressed && { opacity: 0.65 }]}
    ><Text style={styles.moreText}>View more</Text></Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  section: { marginBottom: 26 },
  heading: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.textPrimary, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '31%', flexGrow: 1, maxWidth: '48%', backgroundColor: '#F7F7F8', borderRadius: 16, padding: 13, minHeight: 108 },
  icon: { width: 24, height: 24, marginBottom: 8 },
  label: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary, marginBottom: 5 },
  value: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.textPrimary },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  moreButton: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, marginTop: 8 },
  moreText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.primaryBrandBlue },
});
