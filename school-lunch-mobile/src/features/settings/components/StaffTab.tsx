import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Radius, Spacing, Theme } from '@/constants/theme';
import {
  createStaffUser,
  listStaffUsers,
  updateStaffUser,
} from '@/features/settings/api';
import {
  USER_ROLES,
  type SafeUser,
  type UpdateStaffPayload,
  type UserRole,
} from '@/features/settings/types';
import { getMonitoredSchoolId } from '@/features/settings/utils/sessionBridge';
import { AppApiError, getActiveSchoolName } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDisplayDate } from '@/lib/date';

const STATUS_FILTERS = ['All', 'Active', 'Inactive'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

function rolePalette(role: string) {
  switch (role) {
    case 'Super Admin':
      return { bg: Theme.violetBg, border: Theme.violetBorder, color: Theme.violet };
    case 'Administrator':
      return { bg: Theme.mintMuted, border: Theme.mintBorder, color: Theme.mint };
    case 'Nutritionist':
      return { bg: Theme.skyBg, border: Theme.skyBorder, color: Theme.sky };
    case 'Inventory Manager':
      return { bg: Theme.skyBg, border: Theme.skyBorder, color: Theme.sky };
    default:
      return { bg: Theme.warningBg, border: Theme.warningBorder, color: Theme.warning };
  }
}

interface StaffTabProps {
  workspaceVersion: number;
}

export function StaffTab({ workspaceVersion }: StaffTabProps) {
  const { user, hasPermission } = useAuth();
  const isSuperAdmin = user?.role === 'Super Admin';
  const canManage = isSuperAdmin || user?.role === 'Administrator' || hasPermission('manage_settings');
  const assignableRoles = useMemo(
    () => (isSuperAdmin ? USER_ROLES : USER_ROLES.filter((r) => r !== 'Super Admin')),
    [isSuperAdmin]
  );

  const [staff, setStaff] = useState<SafeUser[]>([]);
  const [schoolScopeName, setSchoolScopeName] = useState<string | null>(null);
  const [schoolScopeId, setSchoolScopeId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('All');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Add/Edit Modal
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<SafeUser | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Kitchen Staff');
  const [formActive, setFormActive] = useState(true);
  const [formPassword, setFormPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const loadUsers = useCallback(
    async (isRefresh = false) => {
      if (!canManage) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [res, sId, sName] = await Promise.all([
          listStaffUsers(),
          getMonitoredSchoolId(),
          getActiveSchoolName(),
        ]);
        setStaff(Array.isArray(res.data) ? res.data : []);
        setSchoolScopeId(sId);
        setSchoolScopeName(sName);
      } catch (err) {
        setError(
          err instanceof AppApiError ? err.message : 'Could not load staff accounts.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canManage]
  );

  useEffect(() => {
    void loadUsers(false);
  }, [loadUsers, workspaceVersion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((u) => {
      if (filter === 'Active' && !u.isActive) return false;
      if (filter === 'Inactive' && u.isActive) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [staff, search, filter]);

  const openCreate = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormRole('Kitchen Staff');
    setFormActive(true);
    setFormPassword('');
    setShowPw(false);
    setFormErr(null);
    setModalMode('create');
  };

  const openEdit = (target: SafeUser) => {
    setEditingUser(target);
    setFormName(target.name);
    setFormEmail(target.email);
    setFormRole(
      (USER_ROLES.includes(target.role as UserRole)
        ? target.role
        : 'Kitchen Staff') as UserRole
    );
    setFormActive(target.isActive);
    setFormPassword('');
    setShowPw(false);
    setFormErr(null);
    setModalMode('edit');
  };

  const handleSave = async () => {
    if (saving || !modalMode) return;
    setFormErr(null);

    const trimmedName = formName.trim();
    if (trimmedName.length < 2) {
      setFormErr('Name must be at least 2 characters.');
      return;
    }

    if (modalMode === 'create') {
      const trimmedEmail = formEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setFormErr('Enter a valid email address.');
        return;
      }
      if (formPassword.length < 10) {
        setFormErr('Initial password must be at least 10 characters.');
        return;
      }

      setSaving(true);
      try {
        const res = await createStaffUser({
          name: trimmedName,
          email: trimmedEmail,
          role: formRole,
          password: formPassword,
          ...(isSuperAdmin
            ? { schoolId: formRole === 'Super Admin' ? null : schoolScopeId }
            : {}),
        });
        if (res.data) setStaff((prev) => [res.data, ...prev]);
        setModalMode(null);
        setStatusMsg(`Created account for ${trimmedEmail}.`);
      } catch (err) {
        setFormErr(
          err instanceof AppApiError ? err.message : 'Could not create staff user.'
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!editingUser) return;
    if (formPassword && formPassword.length < 10) {
      setFormErr('New password must be at least 10 characters.');
      return;
    }

    const isSelf = editingUser.id === user?.id;
    const payload: UpdateStaffPayload = {
      name: trimmedName,
    };
    if (!isSelf) {
      payload.role = formRole;
      payload.isActive = formActive;
    }
    if (formPassword) {
      payload.password = formPassword;
    }

    setSaving(true);
    try {
      const res = await updateStaffUser(editingUser.id, payload);
      if (res.data) {
        setStaff((prev) =>
          prev.map((u) => (u.id === editingUser.id ? res.data : u))
        );
      }
      setModalMode(null);
      setStatusMsg(`Updated ${trimmedName}.`);
    } catch (err) {
      setFormErr(
        err instanceof AppApiError ? err.message : 'Could not update staff user.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!canManage) {
    return (
      <View style={styles.restrictedWrap}>
        <View style={styles.restrictedCard}>
          <ShieldAlert size={28} color={Theme.warning} />
          <Text style={styles.restrictedTitle}>Access Restricted</Text>
          <Text style={styles.restrictedBody}>
            Staff account management requires Administrator access.
          </Text>
        </View>
      </View>
    );
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.topCard}>
        <View style={styles.topRow}>
          <View style={styles.titleCol}>
            <Text style={styles.cardTitle}>Staff Accounts</Text>
            <Text style={styles.cardSub} numberOfLines={1}>
              {isSuperAdmin
                ? schoolScopeName
                  ? `Scoped to ${schoolScopeName}`
                  : 'Showing all platform users'
                : 'Accounts inside your school workspace'}
            </Text>
          </View>
          <View style={styles.topActions}>
            <Pressable
              onPress={() => void loadUsers(true)}
              style={styles.iconBtn}
              accessibilityLabel="Refresh staff"
            >
              <RefreshCw size={14} color={Theme.textSecondary} />
            </Pressable>
            <Pressable onPress={openCreate} style={styles.addBtn}>
              <UserPlus size={13} color={Theme.onMint} />
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, email, or role..."
          placeholderTextColor={Theme.textMuted}
          style={styles.searchInput}
        />

        <View style={styles.filterRow}>
          {STATUS_FILTERS.map((f) => {
            const active = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={15} color={Theme.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void loadUsers(true)} hitSlop={8}>
            <Text style={styles.retryLink}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {statusMsg ? (
        <View style={styles.successBanner}>
          <CheckCircle2 size={15} color={Theme.mint} />
          <Text style={styles.successText}>{statusMsg}</Text>
          <Pressable onPress={() => setStatusMsg(null)} hitSlop={8}>
            <X size={15} color={Theme.mint} />
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>ACCOUNTS ({filtered.length})</Text>
    </View>
  );

  const renderUser = ({ item }: { item: SafeUser }) => {
    const pal = rolePalette(item.role);
    const isSelf = item.id === user?.id;
    const locked = item.role === 'Super Admin' && !isSuperAdmin;

    return (
      <View style={styles.userCard}>
        <View style={styles.userTop}>
          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {item.name}
              </Text>
              {isSelf ? (
                <View style={styles.youPill}>
                  <Text style={styles.youPillText}>You</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.userEmail} numberOfLines={1}>
              {item.email}
            </Text>
          </View>
          <Pressable
            onPress={() => openEdit(item)}
            disabled={locked}
            style={[styles.editBtn, locked && styles.disabled]}
          >
            {locked ? (
              <Lock size={13} color={Theme.textMuted} />
            ) : (
              <>
                <Pencil size={12} color={Theme.textSecondary} />
                <Text style={styles.editBtnText}>Edit</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.badgesRow}>
          <View
            style={[
              styles.badge,
              { backgroundColor: pal.bg, borderColor: pal.border },
            ]}
          >
            <Text style={[styles.badgeText, { color: pal.color }]}>
              {item.role}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              item.isActive ? styles.badgeOk : styles.badgeOff,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: item.isActive ? Theme.mint : Theme.textMuted },
              ]}
            >
              {item.isActive ? 'Active' : 'Inactive'}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              item.emailVerified ? styles.badgeOk : styles.badgeWarn,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: item.emailVerified ? Theme.mint : Theme.warning },
              ]}
            >
              {item.emailVerified ? 'Verified' : 'Unverified'}
            </Text>
          </View>
        </View>

        <Text style={styles.lastLoginText}>
          {item.lastLoginAt
            ? `Last login: ${formatDisplayDate(item.lastLoginAt)}`
            : 'Never signed in'}
        </Text>
      </View>
    );
  };

  const isEditingSelf = modalMode === 'edit' && editingUser?.id === user?.id;

  if (loading && !refreshing) {
    return (
      <View style={styles.centerLoader}>
        <ActivityIndicator size="large" color={Theme.mint} />
        <Text style={styles.loaderText}>Loading staff accounts...</Text>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <FlatList
        data={filtered}
        keyExtractor={(u) => u.id}
        renderItem={renderUser}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadUsers(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Users size={24} color={Theme.textMuted} />
            <Text style={styles.emptyTitle}>No matching accounts</Text>
            <Text style={styles.emptyBody}>
              Try adjusting your search/filter or tap Add to create a staff login.
            </Text>
          </View>
        }
      />

      <Modal
        visible={modalMode !== null}
        transparent
        animationType="slide"
        onRequestClose={() => { if (!saving) setModalMode(null); }}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modalMode === 'create' ? 'Add Staff Account' : 'Edit Staff Account'}
              </Text>
              <Pressable onPress={() => { if (!saving) setModalMode(null); }} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Full Name *</Text>
                <TextInput
                  value={formName}
                  onChangeText={(t) => {
                    setFormName(t);
                    setFormErr(null);
                  }}
                  placeholder="Staff full name"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              {modalMode === 'create' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Work Email *</Text>
                  <TextInput
                    value={formEmail}
                    onChangeText={(t) => {
                      setFormEmail(t);
                      setFormErr(null);
                    }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="staff@school.edu"
                    placeholderTextColor={Theme.textMuted}
                    style={styles.input}
                  />
                </View>
              ) : (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Work Email</Text>
                  <Text style={styles.readOnlyText}>{formEmail}</Text>
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  Role{isEditingSelf ? ' (cannot change own role)' : ''}
                </Text>
                <View style={styles.chipsWrap}>
                  {assignableRoles.map((r) => {
                    const active = formRole === r;
                    return (
                      <Pressable
                        key={r}
                        disabled={isEditingSelf}
                        onPress={() => setFormRole(r)}
                        style={[
                          styles.chip,
                          active && styles.chipActive,
                          isEditingSelf && styles.disabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {r}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {modalMode === 'edit' ? (
                <View style={styles.switchRow}>
                  <View style={styles.switchCol}>
                    <Text style={styles.fieldLabel}>Account Active</Text>
                    <Text style={styles.switchSub}>
                      {isEditingSelf
                        ? 'You cannot deactivate your own account.'
                        : formActive
                          ? 'User can sign in normally.'
                          : 'Deactivating revokes active sessions.'}
                    </Text>
                  </View>
                  <Switch
                    value={formActive}
                    disabled={isEditingSelf}
                    onValueChange={setFormActive}
                    trackColor={{
                      false: Theme.neutralBorder,
                      true: Theme.mintBorder,
                    }}
                    thumbColor={formActive ? Theme.mint : Theme.textSecondary}
                  />
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {modalMode === 'create'
                    ? 'Initial Password * (min 10 chars)'
                    : 'Reset Password (optional, min 10 chars)'}
                </Text>
                <View style={styles.pwWrap}>
                  <TextInput
                    value={formPassword}
                    onChangeText={(t) => {
                      setFormPassword(t);
                      setFormErr(null);
                    }}
                    secureTextEntry={!showPw}
                    placeholder={
                      modalMode === 'create'
                        ? 'Min 10 characters'
                        : 'Leave blank to keep current password'
                    }
                    placeholderTextColor={Theme.textMuted}
                    style={[styles.input, styles.pwInput]}
                  />
                  <Pressable
                    onPress={() => setShowPw((v) => !v)}
                    style={styles.eyeBtn}
                    hitSlop={8}
                  >
                    {showPw ? (
                      <EyeOff size={16} color={Theme.textSecondary} />
                    ) : (
                      <Eye size={16} color={Theme.textSecondary} />
                    )}
                  </Pressable>
                </View>
              </View>

              {formErr ? <Text style={styles.inlineError}>{formErr}</Text> : null}

              <Pressable
                onPress={() => void handleSave()}
                disabled={saving}
                style={[styles.primaryBtn, saving && styles.disabled]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {modalMode === 'create' ? 'Create Account' : 'Save Changes'}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
  restrictedWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  restrictedCard: {
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.lg,
    padding: 24,
    gap: 10,
  },
  restrictedTitle: {
    color: Theme.text,
    fontSize: 17,
    fontWeight: '800',
  },
  restrictedBody: {
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 10,
  },
  headerBlock: {
    gap: 11,
    marginBottom: 4,
  },
  topCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 1,
  },
  cardTitle: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  cardSub: {
    color: Theme.textMuted,
    fontSize: 11.5,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    paddingHorizontal: 11,
  },
  addBtnText: {
    color: Theme.onMint,
    fontSize: 12.5,
    fontWeight: '800',
  },
  searchInput: {
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 11,
    color: Theme.text,
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  chipText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Theme.mint,
    fontWeight: '700',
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
  retryLink: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  successText: {
    flex: 1,
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '600',
  },
  sectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 2,
  },
  userCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 8,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  youPill: {
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  youPillText: {
    color: Theme.warning,
    fontSize: 9.5,
    fontWeight: '700',
  },
  userEmail: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  editBtnText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeOk: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  badgeOff: {
    backgroundColor: Theme.neutralBg,
    borderColor: Theme.neutralBorder,
  },
  badgeWarn: {
    backgroundColor: Theme.warningBg,
    borderColor: Theme.warningBorder,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  lastLoginText: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  disabled: {
    opacity: 0.45,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 24,
    gap: 8,
  },
  emptyTitle: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  emptyBody: {
    color: Theme.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: Theme.surface,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderTopWidth: 1,
    borderColor: Theme.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
  },
  modalTitle: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '800',
  },
  modalBody: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  readOnlyText: {
    color: Theme.textMuted,
    fontSize: 13.5,
    paddingVertical: 6,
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
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Theme.border,
    paddingVertical: 10,
  },
  switchCol: {
    flex: 1,
    gap: 2,
  },
  switchSub: {
    color: Theme.textMuted,
    fontSize: 11,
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
  inlineError: {
    color: Theme.danger,
    fontSize: 12,
    fontWeight: '500',
  },
  primaryBtn: {
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: Theme.onMint,
    fontSize: 13.5,
    fontWeight: '800',
  },
});