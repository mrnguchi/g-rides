import { useState } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { vehicleImages } from '../constants/vehicleImages.generated';
import { developmentVehicleImages } from '../constants/developmentVehicleImages.generated';

/** Enlarge the car within padded cutout assets, keeping card layouts consistent. */
export function CarCardImage({ source, style, maxScale = 1.8 }: { source: ImageSourcePropType; style?: StyleProp<ViewStyle>; maxScale?: number }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const asset = Image.resolveAssetSource(source);
  const aspect = asset?.width && asset?.height ? asset.width / asset.height : 1;
  const containedWidth = Math.min(size.width, size.height * aspect);
  // Read the registries at render time: Fast Refresh can briefly expose an older
  // generated module without its newly added exports. Do not crash at import time.
  const isDedicated = developmentVehicleImages?.includes(source)
    || vehicleImages?.some(item => item.image === source);
  const scale = isDedicated && containedWidth > 0
    ? Math.max(1, Math.min(maxScale, (size.width - 12) / containedWidth)) : 1;
  return <View style={[styles.frame, style]} onLayout={event => setSize(event.nativeEvent.layout)}>
    <Image source={source} resizeMode="contain" style={[styles.image, { transform: [{ scale }] }]} />
  </View>;
}
const styles = StyleSheet.create({
  frame: { width: '100%', height: 215, marginVertical: 8, overflow: 'hidden', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
});
