import { type Href, useFocusEffect, useRouter } from 'expo-router';
import {
  Activity,
  BarChart3,
  ChevronRight,
  ClipboardList,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { getMySchool } from '@/features/settings/api';
import { getActiveSchoolName } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';

export default function MoreScreen() {
  const router = useRouter();
  const { user, hasPermission, logout } = useAuth();
  const [storedSchoolName, setStoredSchoolName] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const role = user?.role ?? '';
  const canViewWaste = hasPermission('view_food_waste');
  const canViewPO = hasPermission('view_purchase_orders');
  const canViewVendors = hasPermission('view_vendors');
  const canViewReports =
    role === 'Super Admin' ||
    role === 'Administrator' ||
    role === 'Nutritionist' ||
    role === 'Inventory Manager';

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        const storedName = await getActiveSchoolName();
        if (!active) return;
        if (storedName) {
          setStoredSchoolName(storedName);
          return;
        }
        if (role === 'Super Admin') {
          setStoredSchoolName(null);
          return;
        }
        if (user?.schoolName) {
          setStoredSchoolName(user.schoolName);
          return;
        }
        try {
          const res = await getMySchool();
          if (active && res.data?.name) {
            setStoredSchoolName(res.data.name);
          }
        } catch {
          // Keep fallback label if school lookup fails
        }
      })();
      return () => {
        active = false;
      };
    }, [role, user?.schoolName])
  );

  const initial = (user?.name?.trim()?.[0] ?? 'N').toUpperCase();
  const schoolLabel =
    storedSchoolName ||
    user?.schoolName ||
    (role === 'Super Admin' ? 'All Schools \u00B7 Platform Scope' : 'Assigned School');

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Sign out of NutriKitchen on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>More</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.profileBody}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name ?? 'Staff Member'}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user?.email ?? ''}
            </Text>
            <View style={styles.badgesRow}>
              <View style={styles.rolePill}>
                <ShieldCheck size={11} color={Theme.mint} />
                <Text style={styles.rolePillText}>{role || 'Staff'}</Text>
              </View>
              <Text style={styles.schoolText} numberOfLines={1}>
                {schoolLabel}
              </Text>
            </View>
          </View>
        </View>

        {notice ? (
          <View style={styles.noticeBanner}>
            <Text style={styles.noticeText}>{notice}</Text>
            <Pressable onPress={() => setNotice(null)} hitSlop={8}>
              <Text style={styles.noticeDismiss}>Dismiss</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>OPERATIONS</Text>
        <View style={styles.cardGroup}>
          <Pressable
            onPress={() => {
              if (canViewWaste) {
                setNotice(null);
                router.push('/food-waste' as Href);
              } else {
                setNotice(
                  'Your current role does not include access to Food Waste Logs.'
                );
              }
            }}
            style={({ pressed }) => [
              styles.row,
              pressed && canViewWaste && styles.rowPressed,
            ]}
          >
            <View
              style={[
                styles.iconBox,
                canViewWaste ? styles.iconBoxMint : styles.iconBoxNeutral,
              ]}
            >
              <Trash2
                size={18}
                color={canViewWaste ? Theme.mint : Theme.textMuted}
              />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Food Waste Logs</Text>
              <Text style={styles.rowSubtitle}>
                Log wasted meals, view 30d breakdown &amp; target rate
              </Text>
            </View>
            {canViewWaste ? (
              <ChevronRight size={18} color={Theme.textMuted} />
            ) : (
              <View style={styles.restrictedPill}>
                <Text style={styles.restrictedPillText}>Restricted</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              if (canViewPO) {
                setNotice(null);
                router.push('/purchase-orders' as Href);
              } else {
                setNotice(
                  'Your current role does not include access to Purchase Orders.'
                );
              }
            }}
            style={({ pressed }) => [
              styles.row,
              styles.rowBorder,
              pressed && canViewPO && styles.rowPressed,
            ]}
          >
            <View
              style={[
                styles.iconBox,
                canViewPO ? styles.iconBoxSky : styles.iconBoxNeutral,
              ]}
            >
              <ClipboardList
                size={18}
                color={canViewPO ? Theme.sky : Theme.textMuted}
              />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Purchase Orders</Text>
              <Text style={styles.rowSubtitle}>
                Create, track, and receive supplier stock orders
              </Text>
            </View>
            {canViewPO ? (
              <ChevronRight size={18} color={Theme.textMuted} />
            ) : (
              <View style={styles.restrictedPill}>
                <Text style={styles.restrictedPillText}>Restricted</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              if (canViewVendors) {
                setNotice(null);
                router.push('/vendors' as Href);
              } else {
                setNotice(
                  'Your current role does not include access to Vendors & Pricing.'
                );
              }
            }}
            style={({ pressed }) => [
              styles.row,
              styles.rowBorder,
              pressed && canViewVendors && styles.rowPressed,
            ]}
          >
            <View
              style={[
                styles.iconBox,
                canViewVendors ? styles.iconBoxWarning : styles.iconBoxNeutral,
              ]}
            >
              <Store
                size={18}
                color={canViewVendors ? Theme.warning : Theme.textMuted}
              />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Vendors &amp; Pricing</Text>
              <Text style={styles.rowSubtitle}>
                Supplier directory and linked ingredient prices
              </Text>
            </View>
            {canViewVendors ? (
              <ChevronRight size={18} color={Theme.textMuted} />
            ) : (
              <View style={styles.restrictedPill}>
                <Text style={styles.restrictedPillText}>Restricted</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              setNotice(null);
              router.push('/ai-assistant' as Href);
            }}
            style={({ pressed }) => [
              styles.row,
              styles.rowBorder,
              pressed && styles.rowPressed,
            ]}
          >
            <View style={[styles.iconBox, styles.iconBoxViolet]}>
              <Sparkles size={18} color={Theme.violet} />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>AI Assistant &amp; Waste Prevention</Text>
              <Text style={styles.rowSubtitle}>
                MCP chat, expiry rescue plans &amp; stock forecast
              </Text>
            </View>
            <ChevronRight size={18} color={Theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => {
              if (canViewReports) {
                setNotice(null);
                router.push('/reports' as Href);
              } else {
                setNotice(
                  'Your current role does not include access to Reports & Analytics.'
                );
              }
            }}
            style={({ pressed }) => [
              styles.row,
              styles.rowBorder,
              pressed && canViewReports && styles.rowPressed,
            ]}
          >
            <View
              style={[
                styles.iconBox,
                canViewReports ? styles.iconBoxSky : styles.iconBoxNeutral,
              ]}
            >
              <BarChart3
                size={18}
                color={canViewReports ? Theme.sky : Theme.textMuted}
              />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Reports &amp; Analytics</Text>
              <Text style={styles.rowSubtitle}>
                Daily, monthly &amp; yearly meals, waste &amp; spend
              </Text>
            </View>
            {canViewReports ? (
              <ChevronRight size={18} color={Theme.textMuted} />
            ) : (
              <View style={styles.restrictedPill}>
                <Text style={styles.restrictedPillText}>Restricted</Text>
              </View>
            )}
          </Pressable>
        </View>

        {role === 'Super Admin' ? (
          <>
            <Text style={styles.sectionLabel}>PLATFORM</Text>
            <View style={styles.cardGroup}>
              <Pressable
                onPress={() => {
                  setNotice(null);
                  router.push('/platform' as Href);
                }}
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.rowPressed,
                ]}
              >
                <View style={[styles.iconBox, styles.iconBoxViolet]}>
                  <Activity size={18} color={Theme.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>Platform Hub</Text>
                  <Text style={styles.rowSubtitle}>
                    Acquisition analytics (IST) &amp; feedback triage
                  </Text>
                </View>
                <ChevronRight size={18} color={Theme.textMuted} />
              </Pressable>
            </View>
          </>
        ) : null}

        <Text style={styles.sectionLabel}>ACCOUNT</Text>
        <View style={styles.cardGroup}>
          <Pressable
            onPress={() => {
              setNotice(null);
              router.push('/settings' as Href);
            }}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <View style={[styles.iconBox, styles.iconBoxNeutral]}>
              <Settings size={18} color={Theme.textSecondary} />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Settings &amp; Profile</Text>
              <Text style={styles.rowSubtitle}>
                Password, email OTP, staff &amp; school switcher
              </Text>
            </View>
            <ChevronRight size={18} color={Theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={handleSignOut}
            style={({ pressed }) => [
              styles.row,
              styles.rowBorder,
              pressed && styles.rowPressed,
            ]}
          >
            <View style={[styles.iconBox, styles.iconBoxDanger]}>
              <LogOut size={18} color={Theme.danger} />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.logoutTitle}>Sign Out</Text>
              <Text style={styles.rowSubtitle}>
                Clear session token from secure storage
              </Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  pageTitle: {
    color: Theme.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: Spacing.one,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    marginBottom: Spacing.two,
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
    fontWeight: '700',
  },
  userEmail: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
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
    fontSize: 10,
    fontWeight: '700',
  },
  schoolText: {
    color: Theme.textMuted,
    fontSize: 11,
    flexShrink: 1,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: Spacing.one,
  },
  noticeText: {
    flex: 1,
    color: Theme.warning,
    fontSize: 12,
    fontWeight: '500',
  },
  noticeDismiss: {
    color: Theme.text,
    fontSize: 11,
    fontWeight: '700',
  },
  sectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: Spacing.two,
    marginBottom: 4,
    marginLeft: 4,
  },
  cardGroup: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  rowPressed: {
    backgroundColor: Theme.surfaceElevated,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxMint: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  iconBoxSky: {
    backgroundColor: Theme.skyBg,
    borderColor: Theme.skyBorder,
  },
  iconBoxWarning: {
    backgroundColor: Theme.warningBg,
    borderColor: Theme.warningBorder,
  },
  iconBoxViolet: {
    backgroundColor: Theme.violetBg,
    borderColor: Theme.violetBorder,
  },
  iconBoxNeutral: {
    backgroundColor: Theme.neutralBg,
    borderColor: Theme.neutralBorder,
  },
  iconBoxDanger: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  logoutTitle: {
    color: Theme.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  rowSubtitle: {
    color: Theme.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  restrictedPill: {
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  restrictedPillText: {
    color: Theme.danger,
    fontSize: 10,
    fontWeight: '700',
  },
});