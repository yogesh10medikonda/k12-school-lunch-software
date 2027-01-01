import { useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { apiClient, AppApiError } from '@/lib/api/client';

type Step = 'request' | 'reset' | 'done';

export default function ForgotPasswordScreen() {
  const router = useRouter();

  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestCode = async () => {
    if (isSubmitting) return;

    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid work email address.');
      return;
    }

    setError(null);
    setInfo(null);
    setIsSubmitting(true);
    try {
      const res = await apiClient<unknown>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
        skipAuthExpiredEvent: true,
      });
      setEmail(trimmed);
      setInfo(
        res.message ||
          'If an active account exists for that email, a 6-digit verification code has been sent.'
      );
      setCooldown(60);
      setStep('reset');
    } catch (err) {
      setError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not request a verification code.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (resending || cooldown > 0) return;

    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid work email address first.');
      return;
    }

    setError(null);
    setResending(true);
    try {
      const res = await apiClient<unknown>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
        skipAuthExpiredEvent: true,
      });
      setCode('');
      setInfo(
        res.message ||
          'If an active account exists for that email, a fresh 6-digit code has been sent.'
      );
      setCooldown(60);
    } catch (err) {
      setError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not resend verification code.'
      );
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async () => {
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedCode = code.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid work email address.');
      return;
    }
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }
    if (newPassword.length < 10 || newPassword.length > 200) {
      setError('New password must be between 10 and 200 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const res = await apiClient<unknown>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: trimmedEmail,
          code: trimmedCode,
          newPassword,
        }),
        skipAuthExpiredEvent: true,
      });
      setInfo(
        res.message || 'Password updated successfully. You can now sign in.'
      );
      setStep('done');
    } catch (err) {
      setError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not reset password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={10}
          >
            <ArrowLeft size={18} color={Theme.textSecondary} />
            <Text style={styles.backText}>Back to Sign In</Text>
          </Pressable>

          <View style={styles.header}>
            <View style={styles.iconBadge}>
              <KeyRound size={22} color={Theme.mint} />
            </View>
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              {step === 'request' &&
                'We will send a 6-digit verification code to your work email.'}
              {step === 'reset' &&
                'Enter the 6-digit code and choose a new password (10+ characters).'}
              {step === 'done' && 'Your password has been updated.'}
            </Text>
          </View>

          <View style={styles.card}>
            {error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <AlertCircle size={18} color={Theme.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {info ? (
              <View style={styles.infoBanner}>
                <CheckCircle2 size={18} color={Theme.mint} />
                <Text style={styles.infoText}>{info}</Text>
              </View>
            ) : null}

            {step === 'request' ? (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Work Email</Text>
                  <View style={styles.inputWrapper}>
                    <Mail size={18} color={Theme.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={email}
                      onChangeText={setEmail}
                      placeholder="chef@school.edu"
                      placeholderTextColor={Theme.textMuted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={handleRequestCode}
                      editable={!isSubmitting}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={handleRequestCode}
                  disabled={isSubmitting}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && !isSubmitting
                      ? styles.primaryButtonPressed
                      : null,
                    isSubmitting ? styles.disabled : null,
                  ]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color={Theme.onMint} />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      Send Verification Code
                    </Text>
                  )}
                </Pressable>
              </>
            ) : null}

            {step === 'reset' ? (
              <>
                <View style={styles.fieldGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>6-Digit Code</Text>
                    <Pressable
                      onPress={handleResendCode}
                      disabled={resending || cooldown > 0}
                      style={styles.resendRow}
                    >
                      <RefreshCw size={13} color={Theme.mint} />
                      <Text style={styles.resendText}>
                        {cooldown > 0 ? `Resend (${cooldown}s)` : 'Resend code'}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={styles.inputWrapper}>
                    <KeyRound size={18} color={Theme.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={code}
                      onChangeText={setCode}
                      placeholder="123456"
                      placeholderTextColor={Theme.textMuted}
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!isSubmitting}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>New Password</Text>
                  <View style={styles.inputWrapper}>
                    <Lock size={18} color={Theme.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="Minimum 10 characters"
                      placeholderTextColor={Theme.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!isSubmitting}
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={10}
                    >
                      {showPassword ? (
                        <EyeOff size={18} color={Theme.textSecondary} />
                      ) : (
                        <Eye size={18} color={Theme.textSecondary} />
                      )}
                    </Pressable>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Confirm Password</Text>
                  <View style={styles.inputWrapper}>
                    <Lock size={18} color={Theme.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Re-enter new password"
                      placeholderTextColor={Theme.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={handleResetPassword}
                      editable={!isSubmitting}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={handleResetPassword}
                  disabled={isSubmitting}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && !isSubmitting
                      ? styles.primaryButtonPressed
                      : null,
                    isSubmitting ? styles.disabled : null,
                  ]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color={Theme.onMint} />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      Update Password
                    </Text>
                  )}
                </Pressable>
              </>
            ) : null}

            {step === 'done' ? (
              <Pressable
                onPress={() => router.replace('/(auth)/login')}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed ? styles.primaryButtonPressed : null,
                ]}
              >
                <Text style={styles.primaryButtonText}>Return to Sign In</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginBottom: Spacing.four,
  },
  backText: {
    color: Theme.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.four,
  },
  iconBadge: {
    width: 50,
    height: 50,
    borderRadius: Radius.lg,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  title: {
    color: Theme.text,
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    color: Theme.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 310,
    lineHeight: 20,
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.xl,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    padding: 12,
  },
  infoText: {
    flex: 1,
    color: Theme.text,
    fontSize: 13,
    lineHeight: 18,
  },
  fieldGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '600',
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  resendText: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '600',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  input: {
    flex: 1,
    color: Theme.text,
    fontSize: 15,
    paddingVertical: 12,
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    minHeight: 50,
    marginTop: Spacing.one,
  },
  primaryButtonPressed: {
    backgroundColor: Theme.mintPressed,
  },
  primaryButtonText: {
    color: Theme.onMint,
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.65,
  },
});
