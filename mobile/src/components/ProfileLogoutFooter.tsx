import { useProfile } from '../contexts/ProfileContext';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { useScreenBackNavigation } from '../hooks/useScreenBackNavigation';
import { colors, controlHeights, fonts, iconSizes, layout, radii, shadows, spacing, surfaces } from '../theme';

// Matches the customer Profile footer and logout confirmation.
export function ProfileLogoutFooter({ onLogout }: { onLogout: () => void }) {
  const { t } = useProfile();
  const [visible, setVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const close = () => setVisible(false);
  const handlers = useScreenBackNavigation(close, visible);
  const bottom = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  return <>
    <View style={styles.footer}><View style={styles.version}><Image source={require('../../assets/images/logo-blue.png')} resizeMode="contain" style={styles.logo} /><View><Text style={styles.brand}>G-Rides</Text><Text style={styles.versionText}>Version 1.0.0</Text></View></View><Pressable accessibilityRole="button" onPress={() => setVisible(true)} style={({ pressed }) => [styles.button, pressed && styles.pressed]}><AppIcon name="logout" size={iconSizes.inline} color={colors.error} /><Text style={styles.buttonText}>{t("Log out")}</Text></Pressable></View>
    <Modal transparent visible={visible} animationType="fade" presentationStyle="overFullScreen" statusBarTranslucent onRequestClose={close}><View style={styles.root} {...handlers}><StatusBar style="light" /><Pressable accessibilityRole="button" accessibilityLabel="Close logout confirmation" onPress={close} style={styles.backdrop} /><View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(14, bottom + 10) }]}><View style={styles.handle} /><View style={styles.icon}><AppIcon name="logout" color={colors.error} size={28} strokeWidth={1.8} /></View><Text style={styles.title}>{t("Log out of G-Rides?")}</Text><Text style={styles.description}>{t("You will need to sign in again to access your activities, messages and saved vehicles.")}</Text><View style={styles.actions}><Pressable accessibilityRole="button" onPress={close} style={({ pressed }) => [styles.stay, pressed && styles.pressed]}><Text style={styles.stayText}>{t("Stay logged in")}</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { close(); onLogout(); }} style={({ pressed }) => [styles.confirm, pressed && styles.confirmPressed]}><Text style={styles.confirmText}>{t("Log out")}</Text></Pressable></View></View></View></Modal>
  </>;
}
const styles = StyleSheet.create({
  footer: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, borderRadius: radii.lg, backgroundColor: surfaces.raised, paddingHorizontal: 14, marginTop: spacing.lg, ...shadows.soft }, version: { flexDirection: 'row', alignItems: 'center', gap: 8 }, logo: { width: 43, height: 43 }, brand: { color: colors.textPrimary, fontFamily: fonts.semiBold, fontSize: 13, fontWeight: '600' }, versionText: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 12, marginTop: 2 }, button: { height: 42, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: radii.pill, backgroundColor: surfaces.redSoft, paddingHorizontal: 13 }, buttonText: { color: colors.error, fontFamily: fonts.semiBold, fontSize: 13, fontWeight: '600' },
  root: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.55)' }, sheet: { alignItems: 'center', borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, backgroundColor: surfaces.raised, paddingHorizontal: layout.screenGutter, paddingTop: 10 }, handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.borderGray, marginBottom: 22 }, icon: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: surfaces.redSoft }, title: { color: colors.textPrimary, fontFamily: fonts.bold, fontSize: 21, fontWeight: '700', marginTop: 16 }, description: { maxWidth: 310, color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 7 }, actions: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, marginTop: 22 }, stay: { height: controlHeights.primary, flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: surfaces.muted }, stayText: { color: colors.textPrimary, fontFamily: fonts.semiBold, fontSize: 13, fontWeight: '600' }, confirm: { height: controlHeights.primary, flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.error }, confirmText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 13, fontWeight: '600' }, confirmPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] }, pressed: { opacity: 0.65 },
});
