import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '../theme';
import { AppIcon } from './AppIcon';

type BackButtonProps = {
  accessibilityLabel?: string;
  onPress?: () => void;
};

export function BackButton({
  accessibilityLabel = 'Go back',
  onPress,
}: BackButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      hitSlop={12}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <AppIcon name="arrowForward" size={20} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#EBECF0',
  },
  icon: {
    transform: [{ rotate: '180deg' }],
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});
