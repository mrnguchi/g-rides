import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { AuthScreenLayout } from "../components/AuthScreenLayout";
import { authStyles as s } from "../theme/auth";
import { colors, fonts } from "../theme";

const providers = [
  { name: "Google", image: require("../../assets/images/google-icon.png") },
  { name: "Apple", image: require("../../assets/images/apple-icon.png") },
] as const;

type WelcomeScreenProps = { onLogin?: () => void; onSignUp?: () => void };

export function WelcomeScreen({ onLogin, onSignUp }: WelcomeScreenProps) {
  return (
    <AuthScreenLayout
      variant="welcome"
      title="Welcome to G-Rides"
      description="Find your next ride. Rent, share your car, or drive with us."
    >
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onSignUp}
          style={({ pressed }) => [s.button, pressed && s.pressed]}
        >
          <Text style={s.buttonText}>Get started</Text>
        </Pressable>
      </View>
      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>Or</Text>
        <View style={styles.dividerLine} />
      </View>
      <View style={styles.socialButtons}>
        {providers.map(provider => (
          <Pressable
            key={provider.name}
            accessibilityRole="button"
            accessibilityLabel={`Continue with ${provider.name}`}
            onPress={() => Alert.alert(
              `${provider.name} sign-in`,
              "This sign-in option is coming soon. Please create an account or log in with your email or phone for now.",
            )}
            style={({ pressed }) => [styles.socialButton, pressed && s.pressed]}
          >
            <Image source={provider.image} resizeMode="contain" style={styles.socialIcon} />
            <Text style={styles.socialText}>Continue with {provider.name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[s.footer, styles.footer]}>
        <Text style={s.muted}>Already have an account?</Text>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onLogin}>
          <Text style={s.link}>Log in</Text>
        </Pressable>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  actions: { marginTop: 6 },
  divider: { flexDirection: "row", alignItems: "center", gap: 14, marginVertical: 26 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#ECEEF2" },
  dividerText: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 12 },
  socialButtons: { gap: 10 },
  socialButton: { minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: "#E7EAF0", backgroundColor: colors.white, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 20, paddingVertical: 12 },
  socialIcon: { width: 20, height: 20 },
  socialText: { color: colors.textPrimary, fontFamily: fonts.regular, fontSize: 13 },
  footer: { marginTop: 24 },
});
