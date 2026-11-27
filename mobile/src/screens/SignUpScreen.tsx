import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthScreenLayout, AuthTextField } from "../components";
import { colors, fonts } from "../theme";
import { authStyles as s } from "../theme/auth";
import { useAuthAction } from "../hooks/useAuthAction";
import { normalizePhone } from "../utils/authInput";
import type { Registration } from "../services/auth";
import type { UserRole } from "../types/user";

type SignUpScreenProps = {
  role: UserRole;
  onChangeRole: () => void;
  onLogin?: () => void;
  onSignUp: (input: Omit<Registration, "role">) => Promise<void>;
};

export function SignUpScreen({
  role,
  onChangeRole,
  onLogin,
  onSignUp,
}: SignUpScreenProps) {
  const [fullName, setFullName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const { busy, error, run } = useAuthAction();
  const roleLabel =
    role === "owner" ? "Car owner" : role === "driver" ? "Driver" : "Renter";

  const submit = () =>
    run(async () => {
      if (!fullName.trim()) throw new Error("Enter your full name.");
      const contact = identifier.trim();
      const channel = contact.includes('@') ? 'email' : 'phone';
      let email: string | undefined;
      let phone: string | undefined;
      if (channel === 'email') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) throw new Error('Enter a valid email address.');
        email = contact.toLowerCase();
      } else {
        phone = normalizePhone(contact);
        if (!/^\+237\d{9}$/.test(phone)) throw new Error('Enter your nine-digit Cameroon phone number.');
      }
      if (password.length < 8 || password.length > 128)
        throw new Error("Use a password with 8–128 characters.");
      if (!hasAcceptedTerms)
        throw new Error("Please accept the terms and conditions to continue.");
      await onSignUp({
        fullName: fullName.trim(),
        ...(email ? {email} : {phone}),
        password,
        channel,
      });
    });

  return (
    <AuthScreenLayout
      variant="signUp"
      title="Create your account"
    >
      <View style={styles.roleRow}>
        <Text style={s.muted}>
          Joining as a{" "}
          <Text style={styles.roleLabel}>{roleLabel.toLowerCase()}</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          hitSlop={8}
          onPress={onChangeRole}
        >
          <Text style={s.link}>Change</Text>
        </Pressable>
      </View>
      <AuthTextField
        label="Full name"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        placeholder="Enter your full name"
        value={fullName}
        onChangeText={setFullName}
        editable={!busy}
        maxLength={120}
      />
      <AuthTextField
        label="Email or phone"
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        placeholder="Email address or phone number"
        value={identifier}
        onChangeText={setIdentifier}
        editable={!busy}
      />
      <AuthTextField
        label="Password"
        password
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder="At least 8 characters"
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        maxLength={128}
      />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: hasAcceptedTerms, disabled: busy }}
        disabled={busy}
        onPress={() => setHasAcceptedTerms((value) => !value)}
        style={styles.terms}
      >
        <View style={[styles.checkbox, hasAcceptedTerms && styles.checked]}>
          {hasAcceptedTerms && (
            <Ionicons name="checkmark" color={colors.white} size={13} />
          )}
        </View>
        <Text style={styles.termsText}>
          I agree to the <Text style={s.link}>Terms & conditions</Text>
        </Text>
      </Pressable>
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || !hasAcceptedTerms, busy }}
        disabled={busy || !hasAcceptedTerms}
        onPress={submit}
        style={({ pressed }) => [
          s.button,
          (busy || !hasAcceptedTerms) && s.disabled,
          pressed && s.pressed,
        ]}
      >
        <Text style={s.buttonText}>
          {busy ? "Creating account…" : "Create account"}
        </Text>
      </Pressable>
      <View style={s.footer}>
        <Text style={s.muted}>Already have an account?</Text>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          hitSlop={8}
          onPress={onLogin}
        >
          <Text style={s.link}>Log in</Text>
        </Pressable>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  roleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  roleLabel: { color: colors.textPrimary, fontFamily: fonts.medium },
  terms: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 },
  checkbox: {
    height: 18,
    width: 18,
    borderWidth: 1,
    borderColor: "#CBD2DE",
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: {
    backgroundColor: colors.primaryBrandBlue,
    borderColor: colors.primaryBrandBlue,
  },
  termsText: { ...s.muted, flex: 1, fontSize: 12 },
});
