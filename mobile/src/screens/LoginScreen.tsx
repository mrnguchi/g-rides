import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthScreenLayout, AuthTextField } from "../components";
import { useAuthAction } from "../hooks/useAuthAction";
import { normalizeIdentifier } from "../utils/authInput";
import { authStyles as s } from "../theme/auth";

type LoginScreenProps = {
  onForgotPassword?: () => void;
  onLogin: (identifier: string, password: string) => Promise<void>;
  onSignUp?: () => void;
};

export function LoginScreen({
  onForgotPassword,
  onLogin,
  onSignUp,
}: LoginScreenProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAuthAction();
  const submit = () =>
    run(async () => {
      if (!identifier.trim() || !password)
        throw new Error("Enter your email or phone and password.");
      await onLogin(normalizeIdentifier(identifier), password);
    });

  return (
    <AuthScreenLayout
      variant="login"
      title="Welcome back"
      description="Log in to pick up where you left off."
    >
      <AuthTextField
        label="Email or phone"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        placeholder="Email address or phone number"
        value={identifier}
        onChangeText={setIdentifier}
        editable={!busy}
      />
      <Text style={styles.phoneHint}>
        Cameroon numbers use +237 automatically.
      </Text>
      <AuthTextField
        label="Password"
        password
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        placeholder="Enter your password"
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        onSubmitEditing={submit}
        returnKeyType="go"
      />
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onForgotPassword}
        style={styles.forgot}
        hitSlop={8}
      >
        <Text style={s.link}>Forgot password?</Text>
      </Pressable>
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={submit}
        style={({ pressed }) => [
          s.button,
          busy && s.disabled,
          pressed && s.pressed,
        ]}
      >
        <Text style={s.buttonText}>{busy ? "Signing in…" : "Log in"}</Text>
      </Pressable>
      <View style={s.footer}>
        <Text style={s.muted}>New to G-Rides?</Text>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onSignUp}
          hitSlop={8}
        >
          <Text style={s.link}>Create an account</Text>
        </Pressable>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: "flex-end" },
  phoneHint: { ...s.muted, fontSize: 11, marginTop: -8, marginBottom: 18 },
});
