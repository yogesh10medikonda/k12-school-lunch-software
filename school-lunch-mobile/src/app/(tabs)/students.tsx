import {
  AlertCircle,
  AlertTriangle,
  Edit3,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import {
  createStudent,
  deleteStudent,
  getStudentById,
  listStudents,
  updateStudent,
} from '@/features/students/api';
import { splitList, studentSchema } from '@/features/students/schemas';
import {
  MEAL_ELIGIBILITY_OPTIONS,
  STUDENT_STATUSES,
  type MealEligibility,
  type Student,
  type StudentInput,
  type StudentStatus,
} from '@/features/students/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDisplayDate } from '@/lib/date';

type FilterChip = 'all' | 'allergies' | 'dietary' | 'active' | 'inactive';

const ALLERGY_PRESETS = ['Peanuts', 'Tree Nuts', 'Dairy', 'Eggs', 'Gluten', 'Soy'];
const DIETARY_PRESETS = ['Vegetarian', 'Vegan', 'Halal', 'Gluten-Free', 'Nut-Free'];

function toInputDate(value?: string | null): string {
  if (!value) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match ? match[1] : '';
}

function formatEligibilityLabel(value: MealEligibility): string {
  return (
    MEAL_ELIGIBILITY_OPTIONS.find((opt) => opt.value === value)?.label ?? value
  );
}

function toggleCommaTag(current: string, tag: string): string {
  const existing = splitList(current);
  const exists = existing.some((item) => item.toLowerCase() === tag.toLowerCase());
  if (exists) {
    return existing
      .filter((item) => item.toLowerCase() !== tag.toLowerCase())
      .join(', ');
  }
  return [...existing, tag].join(', ');
}

export default function StudentsScreen() {
  const { hasPermission } = useAuth();
  const canView = hasPermission('view_students');
  const canManage = hasPermission('manage_students');

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChip>('all');

  // Detail Modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Add / Edit Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formName, setFormName] = useState('');
  const [formStudentId, setFormStudentId] = useState('');
  const [formGrade, setFormGrade] = useState('');
  const [formClass, setFormClass] = useState('');
  const [formDob, setFormDob] = useState('');
  const [formEligibility, setFormEligibility] = useState<MealEligibility>('paid');
  const [formAllergies, setFormAllergies] = useState('');
  const [formDietary, setFormDietary] = useState('');
  const [formStatus, setFormStatus] = useState<StudentStatus>('Active');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);

  const mountedRef = useRef(true);

  const loadStudents = useCallback(
    async (isRefresh = false) => {
      if (!canView) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);

      try {
        const res = await listStudents({ limit: 100 });
        if (!mountedRef.current) return;
        setStudents(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        if (!mountedRef.current) return;
        setLoadError(
          err instanceof AppApiError || err instanceof Error
            ? err.message
            : 'Failed to load students.'
        );
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [canView]
  );

  useEffect(() => {
    mountedRef.current = true;
    void loadStudents(false);
    return () => {
      mountedRef.current = false;
    };
  }, [loadStudents]);

  const summary = useMemo(() => {
    let allergyCount = 0;
    let dietaryCount = 0;
    let activeCount = 0;

    for (const s of students) {
      if ((s.allergies ?? []).length > 0) allergyCount += 1;
      if ((s.dietaryRestrictions ?? []).length > 0) dietaryCount += 1;
      if (s.status === 'Active') activeCount += 1;
    }

    return {
      total: students.length,
      allergies: allergyCount,
      dietary: dietaryCount,
      active: activeCount,
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (q) {
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesId = s.studentId.toLowerCase().includes(q);
        const matchesGrade = s.grade.toLowerCase().includes(q);
        const matchesClass = s.class.toLowerCase().includes(q);
        const matchesAllergy = (s.allergies ?? []).some((a) =>
          a.toLowerCase().includes(q)
        );
        if (
          !matchesName &&
          !matchesId &&
          !matchesGrade &&
          !matchesClass &&
          !matchesAllergy
        ) {
          return false;
        }
      }

      if (activeFilter === 'allergies') {
        return (s.allergies ?? []).length > 0;
      }
      if (activeFilter === 'dietary') {
        return (s.dietaryRestrictions ?? []).length > 0;
      }
      if (activeFilter === 'active') {
        return s.status === 'Active';
      }
      if (activeFilter === 'inactive') {
        return s.status === 'Inactive';
      }
      return true;
    });
  }, [students, searchQuery, activeFilter]);

  const openDetailModal = async (student: Student) => {
    setDetailStudent(student);
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const res = await getStudentById(student._id);
      if (res.data) setDetailStudent(res.data);
    } catch {
      // Keep the list record already displayed if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingStudent(null);
    setFormName('');
    setFormStudentId('');
    setFormGrade('');
    setFormClass('');
    setFormDob('');
    setFormEligibility('paid');
    setFormAllergies('');
    setFormDietary('');
    setFormStatus('Active');
    setFieldErrors({});
    setFormApiError(null);
    setFormOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormName(student.name);
    setFormStudentId(student.studentId);
    setFormGrade(student.grade);
    setFormClass(student.class);
    setFormDob(toInputDate(student.dateOfBirth));
    setFormEligibility(student.mealEligibility ?? 'paid');
    setFormAllergies((student.allergies ?? []).join(', '));
    setFormDietary((student.dietaryRestrictions ?? []).join(', '));
    setFormStatus(student.status ?? 'Active');
    setFieldErrors({});
    setFormApiError(null);
    setFormOpen(true);
  };

  const handleSaveStudent = async () => {
    if (formSubmitting) return;
    setFieldErrors({});
    setFormApiError(null);

    const parsed = studentSchema.safeParse({
      name: formName,
      studentId: formStudentId,
      grade: formGrade,
      class: formClass,
      dateOfBirth: formDob,
      mealEligibility: formEligibility,
      dietaryRestrictions: formDietary,
      allergies: formAllergies,
      status: formStatus,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    const payload: StudentInput = {
      name: parsed.data.name,
      studentId: parsed.data.studentId,
      grade: parsed.data.grade,
      class: parsed.data.class,
      dateOfBirth: parsed.data.dateOfBirth ? parsed.data.dateOfBirth : null,
      mealEligibility: parsed.data.mealEligibility,
      dietaryRestrictions: splitList(parsed.data.dietaryRestrictions),
      allergies: splitList(parsed.data.allergies),
      status: parsed.data.status,
    };

    setFormSubmitting(true);
    try {
      if (editingStudent) {
        await updateStudent(editingStudent._id, payload);
        setActionMessage(`Updated student "${payload.name}".`);
      } else {
        await createStudent(payload);
        setActionMessage(`Added student "${payload.name}".`);
      }
      setFormOpen(false);
      await loadStudents(true);
    } catch (err) {
      if (err instanceof AppApiError) {
        if (err.details.length > 0) {
          const errs: Record<string, string> = {};
          for (const d of err.details) {
            const key = (d.field || '').split('.').pop();
            if (key && !errs[key]) errs[key] = d.message;
          }
          setFieldErrors(errs);
        }
        setFormApiError(err.message);
      } else if (err instanceof Error) {
        setFormApiError(err.message);
      } else {
        setFormApiError('Could not save student.');
      }
    } finally {
      setFormSubmitting(false);
    }
  };

  const confirmDelete = (student: Student) => {
    Alert.alert(
      'Delete Student',
      `Remove "${student.name}" (${student.studentId}) from student records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await deleteStudent(student._id);
                setDetailOpen(false);
                setActionMessage(`Deleted "${student.name}".`);
                await loadStudents(true);
              } catch (err) {
                setLoadError(
                  err instanceof AppApiError || err instanceof Error
                    ? err.message
                    : 'Could not delete student.'
                );
              }
            })();
          },
        },
      ]
    );
  };

  const renderStudentCard = ({ item }: { item: Student }) => {
    const allergies = item.allergies ?? [];
    const dietary = item.dietaryRestrictions ?? [];

    return (
      <Pressable
        onPress={() => void openDetailModal(item)}
        style={({ pressed }) => [
          styles.card,
          pressed ? styles.cardPressed : null,
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleGroup}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.cardSubtitle}>
              ID: {item.studentId} • Grade {item.grade} • Class {item.class}
            </Text>
          </View>

          <View
            style={[
              styles.pill,
              item.status === 'Active' ? styles.pillMint : styles.pillNeutral,
            ]}
          >
            <Text
              style={[
                styles.pillText,
                item.status === 'Active'
                  ? styles.pillTextMint
                  : styles.pillTextNeutral,
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        {allergies.length > 0 || dietary.length > 0 ? (
          <View style={styles.tagsWrap}>
            {allergies.map((allergy) => (
              <View
                key={`a-${allergy}`}
                style={[styles.pill, styles.pillDanger]}
              >
                <ShieldAlert size={11} color={Theme.danger} />
                <Text style={[styles.pillText, styles.pillTextDanger]}>
                  {allergy}
                </Text>
              </View>
            ))}
            {dietary.map((diet) => (
              <View key={`d-${diet}`} style={[styles.pill, styles.pillSky]}>
                <Text style={[styles.pillText, styles.pillTextSky]}>
                  {diet}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.cardFooter}>
          <View style={[styles.pill, styles.pillNeutral]}>
            <Text style={[styles.pillText, styles.pillTextNeutral]}>
              Meal: {formatEligibilityLabel(item.mealEligibility)}
            </Text>
          </View>

          {canManage ? (
            <View style={styles.actionsRow}>
              <Pressable
                onPress={() => openEditModal(item)}
                style={styles.iconBtn}
                accessibilityLabel={`Edit ${item.name}`}
              >
                <Edit3 size={14} color={Theme.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => confirmDelete(item)}
                style={styles.dangerIconBtn}
                accessibilityLabel={`Delete ${item.name}`}
              >
                <Trash2 size={14} color={Theme.danger} />
              </Pressable>
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const chips: { key: FilterChip; label: string; count?: number }[] = [
    { key: 'all', label: 'All', count: summary.total },
    { key: 'allergies', label: 'Has Allergies', count: summary.allergies },
    { key: 'dietary', label: 'Dietary', count: summary.dietary },
    { key: 'active', label: 'Active', count: summary.active },
    { key: 'inactive', label: 'Inactive' },
  ];

  const listHeader = (
    <View style={styles.headerContainer}>
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>STUDENT ROSTER</Text>
          <Text style={styles.screenTitle}>Students & Allergies</Text>
        </View>

        {canManage ? (
          <Pressable
            onPress={openCreateModal}
            style={({ pressed }) => [
              styles.addButton,
              pressed ? styles.addButtonPressed : null,
            ]}
          >
            <Plus size={16} color={Theme.onMint} />
            <Text style={styles.addButtonText}>Add Student</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Summary Strip */}
      <View style={styles.summaryStrip}>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryNum}>{summary.total}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryNum, { color: Theme.danger }]}>
            {summary.allergies}
          </Text>
          <Text style={styles.summaryLabel}>Allergies</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryNum, { color: Theme.sky }]}>
            {summary.dietary}
          </Text>
          <Text style={styles.summaryLabel}>Dietary</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryNum, { color: Theme.mint }]}>
            {summary.active}
          </Text>
          <Text style={styles.summaryLabel}>Active</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <Search size={16} color={Theme.textMuted} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search name, ID, grade, class, or allergy…"
          placeholderTextColor={Theme.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {searchQuery ? (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={16} color={Theme.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {chips.map((chip) => {
          const active = activeFilter === chip.key;
          return (
            <Pressable
              key={chip.key}
              onPress={() => setActiveFilter(chip.key)}
              style={[styles.chip, active ? styles.chipActive : null]}
            >
              <Text
                style={[styles.chipText, active ? styles.chipTextActive : null]}
              >
                {chip.count !== undefined
                  ? `${chip.label} (${chip.count})`
                  : chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {actionMessage ? (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerText}>{actionMessage}</Text>
          <Pressable onPress={() => setActionMessage(null)} hitSlop={8}>
            <X size={14} color={Theme.mint} />
          </Pressable>
        </View>
      ) : null}

      {loadError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <AlertCircle size={16} color={Theme.danger} />
          <Text style={styles.errorBannerText}>{loadError}</Text>
          <Pressable
            onPress={() => void loadStudents(false)}
            style={styles.retryChip}
          >
            <Text style={styles.retryChipText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  if (!canView) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.restrictedContainer}>
          <View style={styles.restrictedCard}>
            <View style={styles.restrictedIconBox}>
              <AlertTriangle size={24} color={Theme.warning} />
            </View>
            <Text style={styles.emptyTitle}>Students Access Restricted</Text>
            <Text style={styles.emptySubtitle}>
              Student records and allergy safeguards are restricted to School
              Administrators.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={loading ? [] : filteredStudents}
        keyExtractor={(item) => item._id}
        renderItem={renderStudentCard}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centeredEmpty}>
              <ActivityIndicator size="large" color={Theme.mint} />
              <Text style={styles.emptySubtitle}>Loading students…</Text>
            </View>
          ) : (
            <View style={styles.centeredEmpty}>
              <Users size={28} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No students found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery || activeFilter !== 'all'
                  ? 'Try clearing your search or switching filter chips.'
                  : 'Tap "Add Student" to register a student profile.'}
              </Text>
            </View>
          )
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStudents(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
      />

      {/* Student Detail Modal */}
      <Modal
        visible={detailOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailOpen(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalInner}>
            <View style={styles.modalHeader}>
              <View style={styles.flex}>
                <Text style={styles.modalTitle}>
                  {detailStudent?.name ?? 'Student Details'}
                </Text>
                <Text style={styles.cardSubtitle}>
                  ID: {detailStudent?.studentId ?? ''}
                </Text>
              </View>
              <Pressable onPress={() => setDetailOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            {detailLoading ? (
              <ActivityIndicator size="small" color={Theme.mint} />
            ) : null}

            {detailStudent ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.modalListContent}
              >
                {/* Allergy Safeguards at Top */}
                <View
                  style={[
                    styles.detailAlertCard,
                    (detailStudent.allergies ?? []).length > 0
                      ? styles.detailAlertDanger
                      : styles.detailAlertSafe,
                  ]}
                >
                  <View style={styles.detailAlertHeader}>
                    {(detailStudent.allergies ?? []).length > 0 ? (
                      <ShieldAlert size={18} color={Theme.danger} />
                    ) : (
                      <UserCheck size={18} color={Theme.mint} />
                    )}
                    <Text
                      style={[
                        styles.detailAlertTitle,
                        {
                          color:
                            (detailStudent.allergies ?? []).length > 0
                              ? Theme.danger
                              : Theme.mint,
                        },
                      ]}
                    >
                      {(detailStudent.allergies ?? []).length > 0
                        ? 'Allergy Safeguards Active'
                        : 'No Known Allergies'}
                    </Text>
                  </View>

                  {(detailStudent.allergies ?? []).length > 0 ? (
                    <View style={styles.tagsWrap}>
                      {detailStudent.allergies.map((a) => (
                        <View key={a} style={[styles.pill, styles.pillDanger]}>
                          <Text style={[styles.pillText, styles.pillTextDanger]}>
                            {a}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>

                <View style={styles.detailCard}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Grade & Class</Text>
                    <Text style={styles.detailValue}>
                      Grade {detailStudent.grade} • Class {detailStudent.class}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Meal Eligibility</Text>
                    <Text style={styles.detailValue}>
                      {formatEligibilityLabel(detailStudent.mealEligibility)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Status</Text>
                    <Text style={styles.detailValue}>
                      {detailStudent.status}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Date of Birth</Text>
                    <Text style={styles.detailValue}>
                      {formatDisplayDate(detailStudent.dateOfBirth)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Dietary Restrictions</Text>
                    <Text style={styles.detailValue}>
                      {(detailStudent.dietaryRestrictions ?? []).length > 0
                        ? detailStudent.dietaryRestrictions.join(', ')
                        : 'None'}
                    </Text>
                  </View>
                </View>

                {canManage ? (
                  <View style={styles.twoColRow}>
                    <Pressable
                      onPress={() => {
                        setDetailOpen(false);
                        openEditModal(detailStudent);
                      }}
                      style={[styles.primaryBtn, styles.flex]}
                    >
                      <Text style={styles.primaryBtnText}>Edit Student</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDelete(detailStudent)}
                      style={styles.dangerOutlineBtn}
                    >
                      <Trash2 size={16} color={Theme.danger} />
                      <Text style={styles.dangerOutlineText}>Delete</Text>
                    </Pressable>
                  </View>
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>

      {/* Add / Edit Student Modal */}
      <Modal
        visible={formOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFormOpen(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {editingStudent ? 'Edit Student' : 'Add Student'}
                  </Text>
                  <Pressable onPress={() => setFormOpen(false)} hitSlop={8}>
                    <X size={20} color={Theme.textSecondary} />
                  </Pressable>
                </View>

                {formApiError ? (
                  <View style={styles.errorBanner}>
                    <AlertCircle size={16} color={Theme.danger} />
                    <Text style={styles.errorBannerText}>{formApiError}</Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Full Name *</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formName}
                    onChangeText={setFormName}
                    placeholder="e.g. Aarav Sharma"
                    placeholderTextColor={Theme.textMuted}
                  />
                  {fieldErrors.name ? (
                    <Text style={styles.fieldError}>{fieldErrors.name}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Student ID *</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formStudentId}
                    onChangeText={setFormStudentId}
                    placeholder="e.g. STU-1042"
                    placeholderTextColor={Theme.textMuted}
                    autoCapitalize="characters"
                  />
                  {fieldErrors.studentId ? (
                    <Text style={styles.fieldError}>
                      {fieldErrors.studentId}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.twoColRow}>
                  <View style={[styles.fieldGroup, styles.flex]}>
                    <Text style={styles.fieldLabel}>Grade *</Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={formGrade}
                      onChangeText={setFormGrade}
                      placeholder="e.g. 5"
                      placeholderTextColor={Theme.textMuted}
                    />
                    {fieldErrors.grade ? (
                      <Text style={styles.fieldError}>{fieldErrors.grade}</Text>
                    ) : null}
                  </View>

                  <View style={[styles.fieldGroup, styles.flex]}>
                    <Text style={styles.fieldLabel}>Class / Section *</Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={formClass}
                      onChangeText={setFormClass}
                      placeholder="e.g. A"
                      placeholderTextColor={Theme.textMuted}
                    />
                    {fieldErrors.class ? (
                      <Text style={styles.fieldError}>{fieldErrors.class}</Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Date of Birth (YYYY-MM-DD, optional)
                  </Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formDob}
                    onChangeText={setFormDob}
                    placeholder="2016-04-12"
                    placeholderTextColor={Theme.textMuted}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Meal Eligibility</Text>
                  <View style={styles.wrapRow}>
                    {MEAL_ELIGIBILITY_OPTIONS.map((opt) => {
                      const active = formEligibility === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setFormEligibility(opt.value)}
                          style={[
                            styles.chip,
                            active ? styles.chipActive : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active ? styles.chipTextActive : null,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Allergies (comma-separated)
                  </Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formAllergies}
                    onChangeText={setFormAllergies}
                    placeholder="e.g. Peanuts, Dairy"
                    placeholderTextColor={Theme.textMuted}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.presetRow}
                  >
                    {ALLERGY_PRESETS.map((tag) => {
                      const selected = splitList(formAllergies).some(
                        (t) => t.toLowerCase() === tag.toLowerCase()
                      );
                      return (
                        <Pressable
                          key={tag}
                          onPress={() =>
                            setFormAllergies((prev) => toggleCommaTag(prev, tag))
                          }
                          style={[
                            styles.presetChip,
                            selected ? styles.presetDangerActive : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              selected ? styles.pillTextDanger : null,
                            ]}
                          >
                            {tag}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Dietary Restrictions (comma-separated)
                  </Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formDietary}
                    onChangeText={setFormDietary}
                    placeholder="e.g. Vegetarian, Gluten-Free"
                    placeholderTextColor={Theme.textMuted}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.presetRow}
                  >
                    {DIETARY_PRESETS.map((tag) => {
                      const selected = splitList(formDietary).some(
                        (t) => t.toLowerCase() === tag.toLowerCase()
                      );
                      return (
                        <Pressable
                          key={tag}
                          onPress={() =>
                            setFormDietary((prev) => toggleCommaTag(prev, tag))
                          }
                          style={[
                            styles.presetChip,
                            selected ? styles.presetSkyActive : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              selected ? styles.pillTextSky : null,
                            ]}
                          >
                            {tag}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Status</Text>
                  <View style={styles.segmentRow}>
                    {STUDENT_STATUSES.map((s) => {
                      const active = formStatus === s;
                      return (
                        <Pressable
                          key={s}
                          onPress={() => setFormStatus(s)}
                          style={[
                            styles.segmentBtn,
                            active ? styles.segmentBtnActive : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.segmentText,
                              active ? styles.segmentTextActive : null,
                            ]}
                          >
                            {s}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  onPress={handleSaveStudent}
                  disabled={formSubmitting}
                  style={[
                    styles.primaryBtn,
                    formSubmitting ? styles.disabled : null,
                  ]}
                >
                  {formSubmitting ? (
                    <ActivityIndicator size="small" color={Theme.onMint} />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {editingStudent ? 'Save Changes' : 'Register Student'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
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
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 12,
  },
  headerContainer: {
    gap: 12,
    marginBottom: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  screenTitle: {
    color: Theme.text,
    fontSize: 24,
    fontWeight: '700',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  addButtonPressed: {
    backgroundColor: Theme.mintPressed,
  },
  addButtonText: {
    color: Theme.onMint,
    fontSize: 13,
    fontWeight: '700',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryNum: {
    color: Theme.text,
    fontSize: 17,
    fontWeight: '700',
  },
  summaryLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  summaryDivider: {
    width: 1,
    height: 26,
    backgroundColor: Theme.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    color: Theme.text,
    fontSize: 14,
    paddingVertical: 10,
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  chipText: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  successBannerText: {
    flex: 1,
    color: Theme.mint,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  retryChip: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryChipText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  cardPressed: {
    borderColor: Theme.mintBorder,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleGroup: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillMint: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  pillDanger: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  pillSky: {
    backgroundColor: Theme.skyBg,
    borderColor: Theme.skyBorder,
  },
  pillNeutral: {
    backgroundColor: Theme.neutralBg,
    borderColor: Theme.neutralBorder,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pillTextMint: {
    color: Theme.mint,
  },
  pillTextDanger: {
    color: Theme.danger,
  },
  pillTextSky: {
    color: Theme.sky,
  },
  pillTextNeutral: {
    color: Theme.textSecondary,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restrictedContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.three,
  },
  restrictedCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.xl,
    padding: Spacing.four,
    alignItems: 'center',
    gap: 10,
  },
  restrictedIconBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.three,
    gap: 8,
  },
  emptyTitle: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  modalInner: {
    flex: 1,
    padding: Spacing.three,
    gap: 14,
  },
  modalScroll: {
    flexGrow: 1,
    padding: Spacing.three,
  },
  modalCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.xl,
    padding: Spacing.three,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: {
    color: Theme.text,
    fontSize: 18,
    fontWeight: '700',
  },
  modalListContent: {
    gap: 14,
    paddingBottom: Spacing.four,
  },
  detailAlertCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  detailAlertDanger: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  detailAlertSafe: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  detailAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailAlertTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  detailCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 12,
  },
  detailRow: {
    gap: 2,
  },
  detailLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  detailValue: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '600',
  },
  fieldInput: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Theme.text,
    fontSize: 14,
  },
  fieldError: {
    color: Theme.danger,
    fontSize: 12,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetRow: {
    gap: 6,
    paddingTop: 4,
  },
  presetChip: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  presetDangerActive: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  presetSkyActive: {
    backgroundColor: Theme.skyBg,
    borderColor: Theme.skyBorder,
  },
  presetChipText: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingVertical: 10,
  },
  segmentBtnActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  segmentText: {
    color: Theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    minHeight: 48,
    marginTop: 4,
  },
  primaryBtnText: {
    color: Theme.onMint,
    fontSize: 15,
    fontWeight: '700',
  },
  dangerOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 16,
    minHeight: 48,
    marginTop: 4,
  },
  dangerOutlineText: {
    color: Theme.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.65,
  },
});
