import {
  AlertCircle,
  ArrowLeftRight,
  Building2,
  Check,
  CheckCircle2,
  Globe,
  Plus,
  Power,
  RefreshCw,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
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
  createSchool,
  listSchools,
  updateSchoolStatus,
} from '@/features/settings/api';
import {
  GRADE_RANGES,
  MEALS_PER_DAY_OPTIONS,
  SCHOOL_TYPES,
  type GradeRange,
  type MealsPerDay,
  type School,
  type SchoolType,
} from '@/features/settings/types';
import {
  canSwitchSchoolInPlace,
  getMonitoredSchoolId,
  switchMonitoredSchool,
} from '@/features/settings/utils/sessionBridge';
import { AppApiError, getActiveSchoolName } from '@/lib/api/client';

interface SchoolsTabProps {
  onWorkspaceChanged: () => void;
}

export function SchoolsTab({ onWorkspaceChanged }: SchoolsTabProps) {
  const [schools, setSchools] = useState<School[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeName, setActiveName] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Create School Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [country, setCountry] = useState('India');
  const [schoolType, setSchoolType] = useState<SchoolType>('Public');
  const [gradeRange, setGradeRange] = useState<GradeRange>('K-12');
  const [approxStudents, setApproxStudents] = useState('300');
  const [mealsPerDay, setMealsPerDay] = useState<MealsPerDay>('Lunch only');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const loadSchools = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [res, curId, curName] = await Promise.all([
        listSchools(),
        getMonitoredSchoolId(),
        getActiveSchoolName(),
      ]);
      setSchools(Array.isArray(res.data) ? res.data : []);
      setActiveId(curId);
      setActiveName(curName);
    } catch (err) {
      setError(
        err instanceof AppApiError ? err.message : 'Could not load client schools.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSchools(false);
  }, [loadSchools]);

  const stats = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let totalUsers = 0;
    for (const s of schools) {
      if (s.status === 'Active') active += 1;
      else suspended += 1;
      totalUsers += s.userCount ?? 0;
    }
    return { total: schools.length, active, suspended, totalUsers };
  }, [schools]);

  const handleSwitch = async (school: School | null) => {
    setError(null);
    setStatusMsg(null);
    if (!canSwitchSchoolInPlace) {
      setError(
        'Automatic X-School-Id switching is not wired to client.ts yet. Share client.ts to connect it.'
      );
      return;
    }
    const ok = await switchMonitoredSchool(
      school ? school._id : null,
      school ? school.name : null
    );
    if (ok) {
      setActiveId(school ? school._id : null);
      setActiveName(school ? school.name : null);
      setStatusMsg(
        school
          ? `Now monitoring ${school.name}.`
          : 'Switched back to All Schools (Platform Scope).'
      );
      onWorkspaceChanged();
    }
  };

  const handleToggleStatus = (school: School) => {
    const nextStatus = school.status === 'Active' ? 'Suspended' : 'Active';
    Alert.alert(
      `${nextStatus === 'Suspended' ? 'Suspend' : 'Activate'} School`,
      nextStatus === 'Suspended'
        ? `Suspend "${school.name}"? Staff workspace access may be affected.`
        : `Re-activate "${school.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextStatus === 'Suspended' ? 'Suspend' : 'Activate',
          style: nextStatus === 'Suspended' ? 'destructive' : 'default',
          onPress: () => {
            void (async () => {
              setBusyId(school._id);
              setError(null);
              setStatusMsg(null);
              try {
                const res = await updateSchoolStatus(school._id, nextStatus);
                if (res.data) {
                  setSchools((prev) =>
                    prev.map((s) =>
                      s._id === school._id ? { ...s, status: res.data.status } : s
                    )
                  );
                }
                setStatusMsg(`"${school.name}" marked ${nextStatus}.`);
              } catch (err) {
                setError(
                  err instanceof AppApiError
                    ? err.message
                    : 'Could not update school status.'
                );
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ]
    );
  };

  const resetForm = () => {
    setName('');
    setCountry('India');
    setSchoolType('Public');
    setGradeRange('K-12');
    setApproxStudents('300');
    setMealsPerDay('Lunch only');
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setFormErr(null);
  };

  const handleCreate = async () => {
    if (saving) return;
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormErr('School name must be at least 2 characters.');
      return;
    }
    const studentsNum = Number(approxStudents.trim());
    if (!Number.isInteger(studentsNum) || studentsNum < 1 || studentsNum > 100000) {
      setFormErr('Enter a whole number of students between 1 and 100,000.');
      return;
    }
    const trimmedEmail = contactEmail.trim().toLowerCase();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormErr('Enter a valid contact email or leave it blank.');
      return;
    }

    setSaving(true);
    setFormErr(null);
    try {
      const payload = {
        name: trimmedName,
        country: country.trim() || 'India',
        schoolType,
        gradeRange,
        approxStudents: studentsNum,
        mealsPerDay,
        ...(contactName.trim() ? { contactName: contactName.trim() } : {}),
        ...(trimmedEmail ? { contactEmail: trimmedEmail } : {}),
        ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
      };
      const res = await createSchool(payload);
      if (res.data) {
        setSchools((prev) => [{ ...res.data, userCount: 0, activeUserCount: 0 }, ...prev]);
      }
      setModalOpen(false);
      resetForm();
      setStatusMsg(`Created "${trimmedName}".`);
    } catch (err) {
      setFormErr(
        err instanceof AppApiError ? err.message : 'Could not create school.'
      );
    } finally {
      setSaving(false);
    }
  };

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.scopeCard}>
        <View style={styles.scopeTop}>
          <View style={styles.scopeInfo}>
            <Text style={styles.scopeLabel}>CURRENT SCOPE</Text>
            <Text style={styles.scopeTitle} numberOfLines={1}>
              {activeName || 'All Schools (Platform Scope)'}
            </Text>
          </View>
          <View style={styles.scopeActions}>
            <Pressable
              onPress={() => void loadSchools(true)}
              style={styles.iconBtn}
              accessibilityLabel="Refresh schools"
            >
              <RefreshCw size={14} color={Theme.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => {
                resetForm();
                setModalOpen(true);
              }}
              style={styles.addBtn}
            >
              <Plus size={14} color={Theme.onMint} />
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>

        {activeId || activeName ? (
          <Pressable
            onPress={() => void handleSwitch(null)}
            style={styles.resetScopeBtn}
          >
            <Globe size={13} color={Theme.violet} />
            <Text style={styles.resetScopeText}>
              Clear Selection (All Schools)
            </Text>
          </Pressable>
        ) : null}

        {!canSwitchSchoolInPlace ? (
          <Text style={styles.warnHint}>
            Note: No matching school-switcher setter was found in client.ts.
            Listing and creating schools work, and pasting client.ts will enable
            live switching.
          </Text>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={15} color={Theme.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => setError(null)} hitSlop={8}>
            <X size={15} color={Theme.danger} />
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

      <View style={styles.kpiRow}>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Schools</Text>
          <Text style={styles.kpiVal}>{stats.total}</Text>
        </View>
        <View
          style={[
            styles.kpiTile,
            { backgroundColor: Theme.mintMuted, borderColor: Theme.mintBorder },
          ]}
        >
          <Text style={styles.kpiLabel}>Active</Text>
          <Text style={[styles.kpiVal, { color: Theme.mint }]}>
            {stats.active}
          </Text>
        </View>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Suspended</Text>
          <Text
            style={[
              styles.kpiVal,
              { color: stats.suspended > 0 ? Theme.danger : Theme.textSecondary },
            ]}
          >
            {stats.suspended}
          </Text>
        </View>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Users</Text>
          <Text style={styles.kpiVal}>{stats.totalUsers}</Text>
        </View>
      </View>

      <Text style={styles.sectionLabel}>
        CLIENT SCHOOLS ({schools.length})
      </Text>
    </View>
  );

  const renderSchool = ({ item }: { item: School }) => {
    const isSelected = activeId === item._id || (!activeId && activeName === item.name);
    const isBusy = busyId === item._id;

    return (
      <View style={[styles.card, isSelected && styles.cardSelected]}>
        <View style={styles.cardTop}>
          <View style={styles.titleCol}>
            <Text style={styles.schoolName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.schoolSlug} numberOfLines={1}>
              /{item.slug}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              item.status === 'Active'
                ? styles.badgeActive
                : styles.badgeSuspended,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: item.status === 'Active' ? Theme.mint : Theme.danger },
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        <Text style={styles.metaText}>
          {item.schoolType} \u00B7 {item.gradeRange} \u00B7{' '}
          {item.approxStudents.toLocaleString('en-IN')} students \u00B7{' '}
          {item.country}
        </Text>
        <Text style={styles.metaSub}>
          {item.mealsPerDay} \u00B7 {item.activeUserCount ?? 0}/
          {item.userCount ?? 0} active users
        </Text>

        {item.contactName || item.contactEmail ? (
          <Text style={styles.contactText} numberOfLines={1}>
            {[item.contactName, item.contactEmail].filter(Boolean).join(' \u00B7 ')}
          </Text>
        ) : null}

        <View style={styles.cardActions}>
          <Pressable
            onPress={() => void handleSwitch(item)}
            disabled={isSelected}
            style={[
              styles.switchBtn,
              isSelected && styles.switchBtnActive,
            ]}
          >
            {isSelected ? (
              <>
                <Check size={13} color={Theme.mint} />
                <Text style={styles.switchBtnTextActive}>Monitoring</Text>
              </>
            ) : (
              <>
                <ArrowLeftRight size={13} color={Theme.violet} />
                <Text style={styles.switchBtnText}>Switch Scope</Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => handleToggleStatus(item)}
            disabled={isBusy}
            style={[styles.toggleBtn, isBusy && styles.disabled]}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color={Theme.textSecondary} />
            ) : (
              <>
                <Power
                  size={13}
                  color={item.status === 'Active' ? Theme.danger : Theme.mint}
                />
                <Text
                  style={[
                    styles.toggleBtnText,
                    { color: item.status === 'Active' ? Theme.danger : Theme.mint },
                  ]}
                >
                  {item.status === 'Active' ? 'Suspend' : 'Activate'}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerLoader}>
        <ActivityIndicator size="large" color={Theme.mint} />
        <Text style={styles.loaderText}>Loading client schools...</Text>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <FlatList
        data={schools}
        keyExtractor={(s) => s._id}
        renderItem={renderSchool}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadSchools(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Building2 size={24} color={Theme.textMuted} />
            <Text style={styles.emptyTitle}>No schools yet</Text>
            <Text style={styles.emptyBody}>
              Tap Add above to create a new client school workspace.
            </Text>
          </View>
        }
      />

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => { if (!saving) setModalOpen(false); }}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Client School</Text>
              <Pressable
                onPress={() => { if (!saving) setModalOpen(false); }}
                hitSlop={8}
              >
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>School Name *</Text>
                <TextInput
                  value={name}
                  onChangeText={(t) => {
                    setName(t);
                    setFormErr(null);
                  }}
                  placeholder="e.g. Vidya Mandir Public School"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.twoCol}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Country</Text>
                  <TextInput
                    value={country}
                    onChangeText={setCountry}
                    placeholder="India"
                    placeholderTextColor={Theme.textMuted}
                    style={styles.input}
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Approx. Students</Text>
                  <TextInput
                    value={approxStudents}
                    onChangeText={(t) => setApproxStudents(t.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    placeholder="300"
                    placeholderTextColor={Theme.textMuted}
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>School Type</Text>
                <View style={styles.chipsWrap}>
                  {SCHOOL_TYPES.map((st) => (
                    <Pressable
                      key={st}
                      onPress={() => setSchoolType(st)}
                      style={[
                        styles.chip,
                        schoolType === st && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          schoolType === st && styles.chipTextActive,
                        ]}
                      >
                        {st}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Grade Range</Text>
                <View style={styles.chipsWrap}>
                  {GRADE_RANGES.map((gr) => (
                    <Pressable
                      key={gr}
                      onPress={() => setGradeRange(gr)}
                      style={[
                        styles.chip,
                        gradeRange === gr && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          gradeRange === gr && styles.chipTextActive,
                        ]}
                      >
                        {gr}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Meals Per Day</Text>
                <View style={styles.chipsWrap}>
                  {MEALS_PER_DAY_OPTIONS.map((mp) => (
                    <Pressable
                      key={mp}
                      onPress={() => setMealsPerDay(mp)}
                      style={[
                        styles.chip,
                        mealsPerDay === mp && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          mealsPerDay === mp && styles.chipTextActive,
                        ]}
                      >
                        {mp}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Contact Name (optional)</Text>
                <TextInput
                  value={contactName}
                  onChangeText={setContactName}
                  placeholder="Principal or Coordinator"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Contact Email (optional)</Text>
                <TextInput
                  value={contactEmail}
                  onChangeText={(t) => {
                    setContactEmail(t);
                    setFormErr(null);
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="admin@school.edu"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Contact Phone (optional)</Text>
                <TextInput
                  value={contactPhone}
                  onChangeText={setContactPhone}
                  keyboardType="phone-pad"
                  placeholder="+91 98480 00000"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              {formErr ? <Text style={styles.inlineError}>{formErr}</Text> : null}

              <Pressable
                onPress={() => void handleCreate()}
                disabled={saving}
                style={[styles.primaryBtn, saving && styles.disabled]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <Text style={styles.primaryBtnText}>Create School</Text>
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
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 10,
  },
  headerBlock: {
    gap: 11,
    marginBottom: 4,
  },
  scopeCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 10,
  },
  scopeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  scopeInfo: {
    flex: 1,
    gap: 2,
  },
  scopeLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  scopeTitle: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  scopeActions: {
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
    gap: 4,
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
  resetScopeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.violetBorder,
    backgroundColor: Theme.violetBg,
  },
  resetScopeText: {
    color: Theme.violet,
    fontSize: 12,
    fontWeight: '700',
  },
  warnHint: {
    color: Theme.warning,
    fontSize: 11,
    lineHeight: 15,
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
  kpiRow: {
    flexDirection: 'row',
    gap: 7,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 9,
    gap: 2,
  },
  kpiLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  kpiVal: {
    color: Theme.text,
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 2,
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 7,
  },
  cardSelected: {
    borderColor: Theme.mintBorder,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  schoolName: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  schoolSlug: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  badge: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  badgeSuspended: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaText: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  metaSub: {
    color: Theme.textMuted,
    fontSize: 11.5,
  },
  contactText: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 9,
    marginTop: 2,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.violetBorder,
    backgroundColor: Theme.violetBg,
  },
  switchBtnActive: {
    borderColor: Theme.mintBorder,
    backgroundColor: Theme.mintMuted,
  },
  switchBtnText: {
    color: Theme.violet,
    fontSize: 12,
    fontWeight: '700',
  },
  switchBtnTextActive: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '700',
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 12,
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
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
  twoCol: {
    flexDirection: 'row',
    gap: 10,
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
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 10,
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