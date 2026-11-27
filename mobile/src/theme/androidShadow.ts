import { Platform, type ViewStyle } from 'react-native';

// Android elevation casts a much heavier shadow than the equivalent iOS style.
// Explicit blur/opacity keeps cards light without changing their iOS appearance.
export function androidShadow(elevation: number): ViewStyle {
  if (Platform.OS !== 'android') return { elevation };
  const floating = elevation >= 7;
  return {
    elevation: 0,
    boxShadow: floating
      ? '0px 4px 14px rgba(15, 23, 42, 0.09)'
      : '0px 2px 8px rgba(15, 23, 42, 0.055)',
  };
}
