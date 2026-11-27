import { AuthIllustration } from '../components/AuthIllustration';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthTextField } from '../components/AuthTextField';
import { PasswordRecoveryLayout } from '../components/PasswordRecoveryLayout';
import { colors, fonts } from '../theme';
import { useAuthAction } from '../hooks/useAuthAction';

type ResetPasswordScreenProps = {
  onBack?: () => void;
  onResetPassword: (password: string) => Promise<void>;
};

export function ResetPasswordScreen({
  onBack,
  onResetPassword,
}: ResetPasswordScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmedPassword, setConfirmedPassword] = useState('');
  const [error, setError] = useState('');
  const action = useAuthAction();

  const handleResetPassword = () => {
    if (password.length < 8 || password.length > 128) {
      setError('Your password must contain 8–128 characters.');
      return;
    }

    if (password !== confirmedPassword) {
      setError('The passwords do not match.');
      return;
    }

    setError('');
    void action.run(() => onResetPassword(password));
  };

  const handlePasswordChange = (value: string, isConfirmation = false) => {
    if (isConfirmation) setConfirmedPassword(value);
    else setPassword(value);
    if (error) setError('');
  };

  return (
    <PasswordRecoveryLayout
      actionLabel={action.busy ? 'Updating…' : 'Reset password'}
      actionDisabled={action.busy}
      onAction={handleResetPassword}
      onBack={onBack}
    >
      <View style={styles.copy}>
        <AuthIllustration kind="password" />
        <Text style={styles.title}>Create new password</Text>
        <Text style={styles.description}>
          Choose a secure password that you haven’t used before.
        </Text>
      </View>

      <View style={styles.form}>
        <AuthTextField
          autoCapitalize="none"
          autoComplete="new-password"
          label="New Password"
          onChangeText={(value) => handlePasswordChange(value)}
          onSubmitEditing={handleResetPassword}
          password
          placeholder="Enter your new password"
          textContentType="newPassword"
          value={password}
        />
        <AuthTextField
          autoCapitalize="none"
          autoComplete="new-password"
          label="Confirm New Password"
          onChangeText={(value) => handlePasswordChange(value, true)}
          onSubmitEditing={handleResetPassword}
          password
          placeholder="Re-enter your new password"
          returnKeyType="done"
          textContentType="newPassword"
          value={confirmedPassword}
        />
        {!!(error || action.error) ? (
          <Text accessibilityRole="alert" style={styles.error}>{error || action.error}</Text>
        ) : (
          <Text style={styles.hint}>Use 8–128 characters. Your code is checked when you reset your password.</Text>
        )}
      </View>
    </PasswordRecoveryLayout>
  );
}

const styles = StyleSheet.create({
  copy: {
    alignItems: 'center',
    marginTop: 8,
  },
  title: {
    color: colors.textPrimary,
    fontFamily: fonts.bold,
    fontSize: 27,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    maxWidth: 320,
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
  hint: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: -8,
  },
  error: {
    color: colors.error,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: -8,
  },
});
