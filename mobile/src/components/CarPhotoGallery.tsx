import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { colors, fonts } from '../theme';

type Props = { photos: ImageSourcePropType[]; carName: string; selected: number; onSelect: (index: number) => void; textColor?: string };

export function CarPhotoGallery({ photos, carName, selected, onSelect, textColor = colors.textPrimary }: Props) {
  const [contentWidth, setContentWidth] = useState(0);
  const currentIndex = Math.min(selected, Math.max(0, photos.length - 1));
  const thumbnailSize = Math.max(0, (contentWidth - 24) / 4);

  return <View onLayout={event => setContentWidth(event.nativeEvent.layout.width)}>
    <View style={styles.header}>
      <Text style={[styles.title, { color: textColor }]}>Gallery</Text>
      <Text style={styles.count}>{photos.length} {photos.length === 1 ? 'photo' : 'photos'}</Text>
    </View>
    {photos.length ? <>
      <View style={styles.grid}>
        {photos.map((source, index) => <Pressable key={index}
          accessibilityRole="button" accessibilityState={{ selected: currentIndex === index }}
          accessibilityLabel={`Show ${carName}, photo ${index + 1}`}
          onPress={() => onSelect(index)}
          style={({ pressed }) => [styles.thumbnail, { width: thumbnailSize, height: thumbnailSize },
            currentIndex === index && styles.selected, pressed && { opacity: 0.7 }]}>
          <Image source={source} resizeMode="cover" style={styles.image} />
        </Pressable>)}
      </View>
    </> : <Text style={styles.count}>No owner photos yet</Text>}
  </View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.textPrimary },
  count: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  image: { width: '100%', height: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbnail: { borderRadius: 11, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surfaceGray },
  selected: { borderColor: colors.primaryBrandBlue },
});
