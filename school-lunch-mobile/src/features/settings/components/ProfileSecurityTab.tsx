import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogOut,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Radius, Spacing, Theme } from '@/constants/theme';
import {
  changeOwnPassword,
  getCurrentUserProfile,
  getMySchool,
  sendEmailVerificationOtp,
  verifyEmailOtp,
} from '@/features/settings/api';
import type { SafeUser, School } from '@/features/settings/types';
import { persistNewToken } from '@/features/settings/utils/sessionBridge';
import { AppApiError, getActiveSchoolName } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDisplayDate } from '@/lib/date';

interface ProfileSecurityTabProps {
  workspaceVersion: number;
  onOpenSchoolsTab?: () => void;
}

export function ProfileSecurityTab({
  workspaceVersion,
  onOpenSchoolsTab,
}: ProfileSecurityTabProps) {
  const auth = useAuth();
  const { user, logout } = auth;
  const isSuperAdmin = user?.role === 'Super Admin';

  const [profile, setProfile] = useState<SafeUser | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [storedSchoolName, setStoredSchoolName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Email verification OTP
  const [otpCode, setOtpCode] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [otpMsg, setOtpMsg] = useState<string | null>(null);
  const [otpErr, setOtpErr] = useState<string | null>(null);

  // Change password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      const [meRes, schoolRes, cachedName] = await Promise.all([
        getCurrentUserProfile(),
        getMySchool().catch(() => ({ success: false, data: null as School | null })),
        getActiveSchoolName(),
      ]);
      setProfile(meRes.data ?? null);
      setSchool(schoolRes.data ?? null);
      setStoredSchoolName(cachedName);
    } catch (err) {
      setLoadError(
        err instanceof AppApiError
          ? err.message
          : 'Could not refresh account details.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData, workspaceVersion]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (sendingOtp || cooldown > 0) return;
    setSendingOtp(true);
    setOtpErr(null);
    setOtpMsg(null);
    try {
      const res = await sendEmailVerificationOtp();
      setOtpMsg(res.message || 'Verification code sent to your email.');
      setCooldown(60);
    } catch (err) {
      setOtpErr(
        err instanceof AppApiError
          ? err.message
          : 'Could not send verification code.'
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (verifying) return;
    const trimmed = otpCode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setOtpErr('Enter the 6-digit verification code.');
      return;
    }
    setVerifying(true);
    setOtpErr(null);
    setOtpMsg(null);
    try {
      const res = await verifyEmailOtp(trimmed);
      setOtpCode('');
      if (res.data) setProfile(res.data);
      setOtpMsg(res.message || 'Email verified successfully.');
      void auth.refreshSession?.();
    } catch (err) {
      setOtpErr(
        err instanceof AppApiError
          ? err.message
          : 'Invalid or expired verification code.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleChangePassword = async () => {
    if (changingPw) return;
    setPwErr(null);
    setPwMsg(null);
    if (!currentPassword) {
      setPwErr('Enter your current password.');
      return;
    }
    if (newPassword.length < 10) {
      setPwErr('New password must be at least 10 characters.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwErr('New password must differ from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('New passwords do not match.');
      return;
    }

    setChangingPw(true);
    try {
      const res = await changeOwnPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const updatedInPlace = res.data?.token
        ? await persistNewToken(res.data.token)
        : false;
      if (updatedInPlace) {
        setPwMsg('Password updated. Other active sessions have been signed out.');
        void auth.refreshSession?.();
      } else {
        Alert.alert(
          'Password Updated',
          'Your password was changed and prior sessions were revoked. Please sign in again with your new password.',
          [{ text: 'Sign In Again', onPress: () => void logout() }]
        );
      }
    } catch (err) {
      setPwErr(
        err instanceof AppApiError
          ? err.message
          : 'Could not update password.'
      );
    } finally {
      setChangingPw(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Sign out of NutriKitchen on this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void logout() },
    ]);
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerLoader}>
        <ActivityIndicator size="large" color={Theme.mint} />
        <Text style={styles.loaderText}>Loading profile...</Text>
      </View>
    );
  }

  const displayName = profile?.name ?? user?.name ?? 'Staff Member';
  const displayEmail = profile?.email ?? user?.email ?? '';
  const displayRole = profile?.role ?? user?.role ?? 'Staff';
  const isVerified = profile?.emailVerified ?? false;
  const initial = (displayName.trim()[0] ?? 'N').toUpperCase();

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadData(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
      >
        {loadError ? (
          <View style={styles.errorBanner}>
            <AlertCircle size={15} color={Theme.danger} />
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={styles.profileBody}>
              <Text style={styles.userName}>{displayName}</Text>
              <Text style={styles.userEmail}>{displayEmail}</Text>
              <View style={styles.badgesRow}>
                <View style={styles.rolePill}>
                  <ShieldCheck size={11} color={Theme.mint} />
                  <Text style={styles.rolePillText}>{displayRole}</Text>
                </View>
                {profile ? (
                  <View
                    style={[
                      styles.verifyPill,
                      isVerified ? styles.verifyPillOk : styles.verifyPillWarn,
                    ]}
                  >
                    <Text
                      style={[
                        styles.verifyPillText,
                        { color: isVerified ? Theme.mint : Theme.warning },
                      ]}
                    >
                      {isVerified ? 'Email Verified' : 'Unverified'}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {profile ? (
            <View style={styles.metaGrid}>
              <View style={styles.metaCell}>
                <Text style={styles.metaLabel}>Last Login</Text>
                <Text style={styles.metaVal}>
                  {profile.lastLoginAt
                    ? formatDisplayDate(profile.lastLoginAt)
                    : 'Current session'}
                </Text>
              </View>
              <View style={styles.metaCell}>
                <Text style={styles.metaLabel}>Joined</Text>
                <Text style={styles.metaVal}>
                  {profile.createdAt
                    ? formatDisplayDate(profile.createdAt)
                    : '\u2014'}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            {school ? (
              <Building2 size={16} color={Theme.sky} />
            ) : (
              <Globe size={16} color={Theme.violet} />
            )}
            <Text style={styles.sectionTitle}>School Workspace</Text>
          </View>

          {school ? (
            <View style={styles.schoolInfo}>
              <View style={styles.schoolTop}>
                <Text style={styles.schoolName}>{school.name}</Text>
                <View
                  style={[
                    styles.statusPill,
                    school.status === 'Active'
                      ? styles.statusActive
                      : styles.statusSuspended,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color:
                          school.status === 'Active'
                            ? Theme.mint
                            : Theme.danger,
                      },
                    ]}
                  >
                    {school.status}
                  </Text>
                </View>
              </View>
              <Text style={styles.schoolMeta}>
                {school.schoolType} \u00B7 {school.gradeRange} \u00B7{' '}
                {school.approxStudents.toLocaleString('en-IN')} students
              </Text>
              <Text style={styles.schoolMeta}>
                {school.mealsPerDay} \u00B7 {school.country}
              </Text>
              {school.contactName || school.contactEmail ? (
                <Text style={styles.schoolContact}>
                  {[school.contactName, school.contactEmail]
                    .filter(Boolean)
                    .join(' \u00B7 ')}
                </Text>
              ) : null}
            </View>
          ) : (
            <View style={styles.schoolInfo}>
              <Text style={styles.schoolName}>
                {storedSchoolName ||
                  (isSuperAdmin
                    ? 'All Schools (Platform Scope)'
                    : 'Assigned School')}
              </Text>
              <Text style={styles.schoolMeta}>
                {isSuperAdmin
                  ? 'Pick a specific client school in the Schools tab to monitor its menus, inventory, and staff.'
                  : 'Workspace details will appear once assigned by your administrator.'}
              </Text>
            </View>
          )}

          {isSuperAdmin && onOpenSchoolsTab ? (
            <Pressable onPress={onOpenSchoolsTab} style={styles.secondaryBtn}>
              <Globe size={13} color={Theme.violet} />
              <Text style={[styles.secondaryBtnText, { color: Theme.violet }]}>
                Manage &amp; Switch Schools
              </Text>
            </Pressable>
          ) : null}
        </View>

        {profile && profile.emailVerified === false ? (
          <View style={[styles.card, styles.verifyCard]}>
            <View style={styles.sectionHeader}>
              <Mail size={16} color={Theme.warning} />
              <Text style={styles.sectionTitle}>Verify Your Email</Text>
            </View>
            <Text style={styles.helperText}>
              Confirm ownership of {profile.email} with a 6-digit OTP code.
            </Text>

            <Pressable
              onPress={() => void handleSendOtp()}
              disabled={sendingOtp || cooldown > 0}
              style={[
                styles.otpSendBtn,
                (sendingOtp || cooldown > 0) && styles.disabled,
              ]}
            >
              {sendingOtp ? (
                <ActivityIndicator size="small" color={Theme.warning} />
              ) : (
                <Send size={13} color={Theme.warning} />
              )}
              <Text style={styles.otpSendText}>
                {cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : 'Send Verification Code'}
              </Text>
            </Pressable>

            <View style={styles.otpRow}>
              <TextInput
                value={otpCode}
                onChangeText={(t) => {
                  setOtpCode(t.replace(/\D/g, '').slice(0, 6));
                  setOtpErr(null);
                }}
                placeholder="6-digit code"
                placeholderTextColor={Theme.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                style={[styles.input, styles.otpInput]}
              />
              <Pressable
                onPress={() => void handleVerifyOtp()}
                disabled={verifying}
                style={[styles.primaryBtn, styles.otpVerifyBtn, verifying && styles.disabled]}
              >
                {verifying ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify</Text>
                )}
              </Pressable>
            </View>

            {otpMsg ? (
              <View style={styles.inlineSuccess}>
                <CheckCircle2 size={14} color={Theme.mint} />
                <Text style={styles.inlineSuccessText}>{otpMsg}</Text>
              </View>
            ) : null}
            {otpErr ? (
              <Text style={styles.inlineError}>{otpErr}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Lock size={16} color={Theme.mint} />
            <Text style={styles.sectionTitle}>Change Password</Text>
          </View>
          <Text style={styles.helperText}>
            Minimum 10 characters. Updating your password revokes all other
            active sessions.
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Current Password</Text>
            <View style={styles.pwWrap}>
              <TextInput
                value={currentPassword}
                onChangeText={(t) => {
                  setCurrentPassword(t);
                  setPwErr(null);
                  setPwMsg(null);
                }}
                secureTextEntry={!showCurrent}
                placeholder="Enter current password"
                placeholderTextColor={Theme.textMuted}
                style={[styles.input, styles.pwInput]}
              />
              <Pressable
                onPress={() => setShowCurrent((v) => !v)}
                style={styles.eyeBtn}
                hitSlop={8}
              >
                {showCurrent ? (
                  <EyeOff size={16} color={Theme.textSecondary} />
                ) : (
                  <Eye size={16} color={Theme.textSecondary} />
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>New Password</Text>
            <View style={styles.pwWrap}>
              <TextInput
                value={newPassword}
                onChangeText={(t) => {
                  setNewPassword(t);
                  setPwErr(null);
                  setPwMsg(null);
                }}
                secureTextEntry={!showNew}
                placeholder="Min 10 characters"
                placeholderTextColor={Theme.textMuted}
                style={[styles.input, styles.pwInput]}
              />
              <Pressable
                onPress={() => setShowNew((v) => !v)}
                style={styles.eyeBtn}
                hitSlop={8}
              >
                {showNew ? (
                  <EyeOff size={16} color={Theme.textSecondary} />
                ) : (
                  <Eye size={16} color={Theme.textSecondary} />
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Confirm New Password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={(t) => {
                setConfirmPassword(t);
                setPwErr(null);
                setPwMsg(null);
              }}
              secureTextEntry={!showNew}
              placeholder="Re-enter new password"
              placeholderTextColor={Theme.textMuted}
              style={styles.input}
            />
          </View>

          {pwErr ? <Text style={styles.inlineError}>{pwErr}</Text> : null}
          {pwMsg ? (
            <View style={styles.inlineSuccess}>
              <CheckCircle2 size={14} color={Theme.mint} />
              <Text style={styles.inlineSuccessText}>{pwMsg}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleChangePassword()}
            disabled={changingPw}
            style={[styles.primaryBtn, changingPw && styles.disabled]}
          >
            {changingPw ? (
              <ActivityIndicator size="small" color={Theme.onMint} />
            ) : (
              <Text style={styles.primaryBtnText}>Update Password</Text>
            )}
          </Pressable>
        </View>

        <Pressable onPress={handleSignOut} style={styles.signOutBtn}>
          <LogOut size={15} color={Theme.danger} />
          <Text style={styles.signOutText}>Sign Out of This Device</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centerLoader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderText: {
    color: Theme.textSecondary,
    fontSize: 13,
  },
  scrollContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 12,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  errorText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 12,
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 11,
  },
  verifyCard: {
    borderColor: Theme.warningBorder,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Theme.mint,
    fontSize: 20,
    fontWeight: '800',
  },
  profileBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  userName: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '800',
  },
  userEmail: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rolePillText: {
    color: Theme.mint,
    fontSize: 10.5,
    fontWeight: '700',
  },
  verifyPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  verifyPillOk: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  verifyPillWarn: {
    backgroundColor: Theme.warningBg,
    borderColor: Theme.warningBorder,
  },
  verifyPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaGrid: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 10,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  metaVal: {
    color: Theme.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  schoolInfo: {
    gap: 4,
  },
  schoolTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  schoolName: {
    flex: 1,
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  schoolMeta: {
    color: Theme.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  schoolContact: {
    color: Theme.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  statusSuspended: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.violetBorder,
    backgroundColor: Theme.violetBg,
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  helperText: {
    color: Theme.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  otpSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    backgroundColor: Theme.warningBg,
  },
  otpSendText: {
    color: Theme.warning,
    fontSize: 12.5,
    fontWeight: '700',
  },
  otpRow: {
    flexDirection: 'row',
    gap: 8,
  },
  otpInput: {
    flex: 1,
    letterSpacing: 4,
    fontWeight: '700',
  },
  otpVerifyBtn: {
    paddingHorizontal: 18,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  input: {
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 12,
    color: Theme.text,
    fontSize: 13.5,
  },
  pwWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  pwInput: {
    paddingRight: 40,
  },
  eyeBtn: {
    position: 'absolute',
    right: 11,
  },
  primaryBtn: {
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: Theme.onMint,
    fontSize: 13,
    fontWeight: '800',
  },
  inlineError: {
    color: Theme.danger,
    fontSize: 12,
    fontWeight: '500',
  },
  inlineSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  inlineSuccessText: {
    flex: 1,
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.5,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    backgroundColor: Theme.dangerBg,
    marginTop: 4,
  },
  signOutText: {
    color: Theme.danger,
    fontSize: 13.5,
    fontWeight: '700',
  },
});