import { AuthIllustration } from '../components/AuthIllustration';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthTextField } from '../components/AuthTextField';
import { PasswordRecoveryLayout } from '../components/PasswordRecoveryLayout';
import { colors, fonts } from '../theme';
import { useAuthAction } from '../hooks/useAuthAction';
import { normalizeIdentifier, normalizePhone } from '../utils/authInput';

type ForgotPasswordScreenProps = {
  onBack?: () => void;
  onContinue: (identifier: string) => Promise<void>;
};

function isValidIdentifier(value: string) {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (value.includes('@')) return emailPattern.test(value);
  try { normalizePhone(value); return true; } catch { return false; }
}

export function ForgotPasswordScreen({
  onBack,
  onContinue,
}: ForgotPasswordScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const action = useAuthAction();

  const handleContinue = () => {
    const normalizedIdentifier = identifier.trim();

    if (!isValidIdentifier(normalizedIdentifier)) {
      setError('Enter a valid email address or phone number.');
      return;
    }

    setError('');
    void action.run(() => onContinue(normalizeIdentifier(normalizedIdentifier)));
  };

  return (
    <PasswordRecoveryLayout
      actionLabel={action.busy ? 'Sending…' : 'Send code'}
      actionDisabled={action.busy}
      onAction={handleContinue}
      onBack={onBack}
    >
      <View style={styles.copy}>
        <AuthIllustration kind="password" />
        <Text style={styles.title}>Forgot password?</Text>
        <Text style={styles.description}>
          Enter the email address or phone number linked to your account. We’ll
          send you a verification code.
        </Text>
      </View>

      <View style={styles.form}>
        <AuthTextField
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          label="Email or phone"
          onChangeText={(value) => {
            setIdentifier(value);
            if (error) setError('');
          }}
          onSubmitEditing={handleContinue}
          placeholder="Enter your email or phone"
          returnKeyType="send"
          textContentType="username"
          editable={!action.busy}
          value={identifier}
        />
        <Text style={styles.contactHint}>Cameroon phone numbers use +237 automatically.</Text>
        {!!(error || action.error) && <Text accessibilityRole="alert" style={styles.error}>{error || action.error}</Text>}
      </View>
    </PasswordRecoveryLayout>
  );
}

const styles = StyleSheet.create({
  copy: {
    alignItems: 'center',
    marginTop: 20,
  },
  title: {
    color: colors.textPrimary,
    fontFamily: fonts.bold,
    fontSize: 27,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    maxWidth: 335,
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 12,
    textAlign: 'center',
  },
  form: {
    marginTop: 28,
  },
  contactHint: {fontFamily:fonts.regular,fontSize:11,lineHeight:17,color:colors.textSecondary,marginTop:-6,marginBottom:16},
  error: {
    color: colors.error,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: -10,
  },
});
