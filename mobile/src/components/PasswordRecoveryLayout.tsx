import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import {
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useScreenBackNavigation } from "../hooks/useScreenBackNavigation";
import { colors, fonts } from "../theme";
import { BackButton } from "./BackButton";
import { AuthKeyboardToolbar } from "./AuthKeyboardToolbar";

type PasswordRecoveryLayoutProps = {
  actionDisabled?: boolean;
  actionLabel: string;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  onAction?: () => void;
  onBack?: () => void;
  showBackButton?: boolean;
};

export function PasswordRecoveryLayout({
  actionDisabled = false,
  actionLabel,
  children,
  contentStyle,
  onAction,
  onBack,
  showBackButton = true,
}: PasswordRecoveryLayoutProps) {
  const backGestureHandlers = useScreenBackNavigation(onBack, showBackButton);

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={styles.safeArea}
      {...backGestureHandlers}
    >
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          {showBackButton && (
            <BackButton
              onPress={() => {
                Keyboard.dismiss();
                onBack?.();
              }}
            />
          )}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: actionDisabled }}
            disabled={actionDisabled}
            onPress={() => {
              Keyboard.dismiss();
              onAction?.();
            }}
            style={({ pressed }) => [
              styles.actionButton,
              actionDisabled && styles.actionButtonDisabled,
              pressed && styles.actionButtonPressed,
            ]}
          >
            <Text style={styles.actionLabel}>{actionLabel}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      <AuthKeyboardToolbar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.white,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    minHeight: 64,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 8,
  },
  scroll: { flex: 1, minHeight: 0 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingBottom: 24,
  },
  footer: {
    flexShrink: 0,
    backgroundColor: colors.white,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 16,
  },
  actionButton: {
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryBrandBlue,
  },
  actionButtonDisabled: {
    opacity: 0.45,
  },
  actionButtonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }],
  },
  actionLabel: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 18,
    fontWeight: "600",
  },
});
