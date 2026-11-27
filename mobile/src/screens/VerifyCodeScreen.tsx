import { AuthIllustration } from '../components/AuthIllustration';
import type { TextInputInstance } from 'react-native';
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PasswordRecoveryLayout } from "../components/PasswordRecoveryLayout";
import { colors, fonts } from "../theme";
import { useAuthAction } from "../hooks/useAuthAction";
import type { Channel } from "../services/auth";
import { AUTH_KEYBOARD_TOOLBAR_ID } from "../components/AuthKeyboardToolbar";

const CODE_LENGTH = 6;
const RESEND_DELAY_SECONDS = 60;

type VerifyCodeScreenProps = {
  identifier: string;
  onBack?: () => void;
  onResend: (channel?: Channel) => Promise<void>;
  onVerify: (code: string) => Promise<void> | void;
  signup?: boolean;
  channel: Channel;
  challengeId?: string;
  resendDelay?: number;
};

export function VerifyCodeScreen({
  identifier,
  onBack,
  onResend,
  onVerify,
  signup = false,
  channel,
  challengeId,
  resendDelay = RESEND_DELAY_SECONDS,
}: VerifyCodeScreenProps) {
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const [resendSeconds, setResendSeconds] = useState(
    challengeId ? resendDelay : 0,
  );
  const action = useAuthAction();
  useEffect(() => {
    setCode("");
    setResendSeconds(challengeId ? resendDelay : 0);
  }, [challengeId, resendDelay]);
  const resendDisabled = action.busy || resendSeconds > 0;

  useEffect(() => {
    if (resendSeconds === 0) return;

    const timer = setTimeout(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const handleCodeChange = (value: string) => {
    const next = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(next);
    if (next.length === CODE_LENGTH) Keyboard.dismiss();
  };

  const handleResend = (channel?: Channel) => {
    if (resendSeconds > 0 || action.busy) return;
    void action.run(async () => {
      await onResend(channel);
      setCode("");
      setResendSeconds(resendDelay);
      inputRef.current?.focus();
    });
  };

  return (
    <PasswordRecoveryLayout
      actionDisabled={
        code.length !== CODE_LENGTH || action.busy || !challengeId
      }
      actionLabel={
        action.busy ? "Please wait…" : signup ? "Verify" : "Continue"
      }
      contentStyle={styles.content}
      onAction={() => action.run(() => onVerify(code))}
      onBack={onBack}
    >
      <View style={styles.verificationContent}>
        {!signup && <AuthIllustration kind="password" />}
        <Text style={styles.title}>Verify code</Text>
        <Text style={styles.description}>
          {signup
            ? "Enter your six-digit verification code."
            : "If this contact is verified on your account, you will receive a six-digit code."}
        </Text>
        <Text style={styles.identifier}>{identifier}</Text>

        <View style={styles.codeRow}>
          <View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.codeBoxes}
          >
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <View
                key={index}
                style={[
                  styles.codeInput,
                  !!code[index] && styles.codeInputFilled,
                  focused &&
                    index === Math.min(code.length, CODE_LENGTH - 1) &&
                    styles.codeInputFocused,
                ]}
              >
                <Text style={styles.codeDigit}>{code[index] ?? ""}</Text>
              </View>
            ))}
          </View>
          {/* One native field preserves full-code paste, autofill, and normal backspace behavior. */}
          <TextInput
            ref={inputRef}
            accessibilityLabel="Six-digit verification code"
            accessibilityHint="Enter or paste your code. Tap again to replace it."
            autoComplete={
              Platform.OS === "android" ? "sms-otp" : "one-time-code"
            }
            textContentType="oneTimeCode"
            inputAccessoryViewID={
              Platform.OS === "ios" ? AUTH_KEYBOARD_TOOLBAR_ID : undefined
            }
            keyboardType="number-pad"
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            autoCorrect={false}
            spellCheck={false}
            caretHidden
            selectionColor="transparent"
            selectTextOnFocus
            editable={!action.busy}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChangeText={handleCodeChange}
            style={styles.nativeCodeInput}
            value={code}
          />
        </View>

        <View style={styles.resendContainer}>
          <Text style={styles.resendPrompt}>Didn’t receive OTP?</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: resendDisabled }}
            disabled={resendDisabled}
            hitSlop={10}
            onPress={() => handleResend()}
          >
            <Text
              style={[
                styles.resendText,
                resendDisabled && styles.resendTextDisabled,
              ]}
            >
              {resendSeconds > 0
                ? `Resend code in 0:${String(resendSeconds).padStart(2, "0")}`
                : challengeId
                  ? "Resend code"
                  : "Send code"}
            </Text>
          </Pressable>
        </View>
        {!!action.error && (
          <Text
            accessibilityRole="alert"
            style={{ color: colors.error, marginTop: 16, textAlign: "center" }}
          >
            {action.error}
          </Text>
        )}
      </View>
    </PasswordRecoveryLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 22,
  },
  verificationContent: {
    alignItems: "center",
    paddingTop: 24,
  },
  title: {
    color: colors.textPrimary,
    fontFamily: fonts.bold,
    fontSize: 27,
    fontWeight: "700",
    textAlign: "center",
  },
  description: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 20,
    marginTop: 12,
    textAlign: "center",
  },
  identifier: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 16,
    fontWeight: "600",
    marginTop: 4,
    textAlign: "center",
  },
  codeRow: {
    width: "100%",
    marginTop: 32,
    height: 52,
  },
  codeBoxes: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  codeInput: {
    flex: 1,
    maxWidth: 48,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.backgroundLight,
    alignItems: "center",
    justifyContent: "center",
  },
  codeDigit: {
    color: colors.textPrimary,
    fontFamily: fonts.medium,
    fontSize: 16,
    fontWeight: "500",
    padding: 0,
    textAlign: "center",
  },
  nativeCodeInput: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    color: "transparent",
    backgroundColor: "transparent",
    fontSize: 16,
    padding: 0,
  },
  codeInputFocused: { backgroundColor: colors.primaryBrandBlue + '12' },
  codeInputFilled: {
    backgroundColor: colors.primaryBrandBlue + '08',
  },
  resendContainer: {
    alignItems: "center",
    marginTop: 28,
  },
  resendPrompt: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  resendText: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 8,
  },
  resendTextDisabled: {
    color: colors.textSecondary,
  },
});
