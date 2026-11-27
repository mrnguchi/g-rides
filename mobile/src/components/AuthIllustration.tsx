import { Image, StyleSheet } from 'react-native';

export const AUTH_ILLUSTRATION_SIZE = 160;
const images = {
  login: require('../../assets/images/auth-login-blue.png'),
  signup: require('../../assets/images/auth-signup-blue.png'),
  password: require('../../assets/images/auth-password-orange.png'),
};

export function AuthIllustration({ kind }: { kind: keyof typeof images }) {
  return <Image source={images[kind]} resizeMode="contain" accessible={false} style={styles.image} />;
}
const styles = StyleSheet.create({
  image: { width: AUTH_ILLUSTRATION_SIZE, height: AUTH_ILLUSTRATION_SIZE, marginBottom: 16, alignSelf: 'center' },
});
