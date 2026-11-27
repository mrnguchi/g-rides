import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../theme';

/** Never substitute another person's photo when a profile has no usable image. */
export function BookingProfilePhoto({ uri, name }: { uri?: string | null; name: string }) {
  const [failedUri, setFailedUri] = useState<string>();
  return uri && uri !== failedUri
    ? <Image source={{ uri }} accessibilityLabel={`${name}'s profile photo`} style={styles.photo} onError={() => setFailedUri(uri)} />
    : <View style={[styles.photo, styles.fallback]}><Ionicons name="person-outline" size={24} color={colors.primaryBrandBlue} /></View>;
}

const styles = StyleSheet.create({
  photo: { width: 48, height: 48, borderRadius: 24 },
  fallback: { backgroundColor: colors.surfaceGray, alignItems: 'center', justifyContent: 'center' },
});
