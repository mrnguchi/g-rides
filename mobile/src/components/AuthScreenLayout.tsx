import { AuthIllustration } from './AuthIllustration';
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "../theme";
import { AuthKeyboardToolbar } from "./AuthKeyboardToolbar";

const illustrations = {
  welcome: require("../../assets/images/auth-login-blue.png"),
};

type AuthScreenLayoutProps = {
  children: ReactNode;
  title: string;
  description?: string;
  variant: "welcome" | "signUp" | "login";
};

export function AuthScreenLayout({
  children,
  title,
  description,
  variant,
}: AuthScreenLayoutProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.screen}
      >
        {/* The illustration and form scroll together so keyboards never hide fields. */}
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
        >
          <View
            style={[styles.page, variant === "welcome" && styles.welcomePage]}
          >
            <View
              style={[styles.header, variant === "login" && styles.loginHeader]}
            >
              {variant === 'welcome' ? <>
              <View
                style={[
                  styles.illustrationStage,
                  variant === "welcome" && styles.welcomeStage,
                ]}
              >
                <View
                  style={[
                    styles.halo,
                    variant === "welcome" && styles.welcomeHalo,
                  ]}
                />
                <Image
                  source={illustrations[variant]}
                  resizeMode="contain"
                  accessible={false}
                  style={[
                    styles.illustration,
                    variant === "welcome" && styles.welcomeIllustration,
                  ]}
                />
              </View>
              </> : <AuthIllustration kind={variant === 'signUp' ? 'signup' : 'login'} />}
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
              {!!description && (
                <Text style={styles.description}>{description}</Text>
              )}
            </View>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <AuthKeyboardToolbar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 12,
    paddingBottom: 24,
  },
  page: { flexGrow: 1, width: "100%", maxWidth: 440, alignSelf: "center" },
  welcomePage: { justifyContent: "center", paddingTop: 28 },
  header: { alignItems: "center", marginBottom: 26 },
  loginHeader: { paddingTop: 24, marginBottom: 36 },
  illustrationStage: {
    width: 140,
    height: 126,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  halo: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#F4F6FB",
  },
  illustration: { width: 150, height: 150 },
  welcomeStage: { width: 240, height: 220, marginBottom: 24 },
  welcomeHalo: { width: 200, height: 200, borderRadius: 100 },
  welcomeIllustration: { width: 252, height: 252 },
  title: {
    color: colors.primaryDark,
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 34,
    textAlign: "center",
  },
  description: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center",
    maxWidth: 300,
  },
});
