'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Plus,
  Users,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldAlert,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { FilterPanel } from '@/components/shared/filter-panel';
import { EmptyState } from '@/components/shared/empty-state';
import { TableSkeleton } from '@/components/shared/loading-skeleton';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/components/ui/toast';
import { useRole } from '@/lib/auth/roles';
import { apiClient, AppApiError } from '@/lib/api/client';

import {
  useStudents,
  useStudent,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent,
} from '@/features/students/hooks';

import type {
  Student,
  StudentInput,
  StudentMeta,
  StudentStatus,
} from '@/features/students/types';

import {
  studentSchema,
  splitList,
  type StudentFormValues,
} from '@/features/students/schemas';

const GRADE_OPTIONS = [
  'K', '1', '2', '3', '4', '5', '6',
  '7', '8', '9', '10', '11', '12',
];

const CLASS_OPTIONS = ['A', 'B', 'C', 'D'];

const MEAL_ELIGIBILITY_OPTIONS = [
  { label: 'Free', value: 'free' },
  { label: 'Reduced', value: 'reduced' },
  { label: 'Paid', value: 'paid' },
  { label: 'Not eligible', value: 'not_eligible' },
];

const STATUS_OPTIONS = [
  { label: 'Active', value: 'Active' },
  { label: 'Inactive', value: 'Inactive' },
];

const MEAL_BADGE_STYLES: Record<string, string> = {
  free: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  reduced: 'border-amber-200 bg-amber-50 text-amber-800',
  paid: 'border-sky-200 bg-sky-50 text-sky-800',
  not_eligible: 'border-slate-200 bg-slate-100 text-slate-600',
};

const DEFAULT_VALUES: StudentFormValues = {
  name: '',
  studentId: '',
  grade: '',
  class: '',
  dateOfBirth: '',
  mealEligibility: 'paid',
  dietaryRestrictions: '',
  allergies: '',
  status: 'Active',
};

function extractFieldErrors(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};

  if (Array.isArray(details)) {
    for (const d of details as {
      path?: string;
      field?: string;
      message: string;
    }[]) {
      const key = (d.path ?? d.field ?? '').split('.').pop();

      if (key && !out[key]) {
        out[key] = d.message;
      }
    }
  } else if (details && typeof details === 'object') {
    for (const [key, value] of Object.entries(
      details as Record<string, unknown>
    )) {
      out[key] = Array.isArray(value)
        ? String(value[0])
        : String(value);
    }
  }

  return out;
}

export default function StudentsPage() {
  const { activeRole, hasPermission } = useRole();
  const isAdmin = activeRole === 'Administrator';
  const toast = useToast();

  const [filters, setFilters] = React.useState({
    search: '',
    grade: 'all',
    class: 'all',
    status: 'all',
    dietary: 'all',
  });

  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);

  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<'create' | 'edit'>('create');

  // Administrator-only direct lookup.
  const [lookupStudentId, setLookupStudentId] = React.useState('');
  const [lookupClass, setLookupClass] = React.useState('all');
  const [inspectedStudent, setInspectedStudent] =
    React.useState<Student | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const {
    data: listData,
    isLoading: listLoading,
    error: listError,
  } = useStudents({
    page,
    limit,
    search: filters.search || undefined,
    grade: filters.grade === 'all' ? undefined : filters.grade,
    class: filters.class === 'all' ? undefined : filters.class,
    status:
      filters.status === 'all'
        ? undefined
        : (filters.status as StudentStatus),
    dietary: filters.dietary === 'all' ? undefined : filters.dietary,
  });

  const studentQuery = useStudent(editId || undefined);
  const createMutation = useCreateStudent();
  const updateMutation = useUpdateStudent();
  const deleteMutation = useDeleteStudent();

  const students: Student[] = React.useMemo(() => {
    const raw = listData?.data;
    if (Array.isArray(raw)) return raw as unknown as Student[];
    return raw?.data ?? [];
  }, [listData]);
  const meta =
    (listData as unknown as { meta?: StudentMeta })?.meta ??
    listData?.data?.meta;

  // Full lookup list, separate from the paginated table.
  const [allLookupStudents, setAllLookupStudents] =
    React.useState<Student[]>([]);

  // Fetch lookup records once when the page loads.
  React.useEffect(() => {
    let active = true;

    apiClient<Student[]>('/students?limit=100')
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setAllLookupStudents(res.data);
        }
      })
      .catch((error) => {
        console.error('Failed to fetch students for lookup:', error);
      });

    return () => {
      active = false;
    };
  }, []);

  // Match student ID and class from the full lookup list.
  React.useEffect(() => {
    const queryId = lookupStudentId.trim().toLowerCase();

    if (!isAdmin || !queryId) {
      setInspectedStudent(null);
      return;
    }

    const pool =
      allLookupStudents.length > 0
        ? allLookupStudents
        : students;

    const match = pool.find(
      (student) =>
        student.studentId.toLowerCase() === queryId &&
        (lookupClass === 'all' ||
          student['class'] === lookupClass)
    );

    setInspectedStudent(match || null);
  }, [
    isAdmin,
    allLookupStudents,
    students,
    lookupStudentId,
    lookupClass,
  ]);

  const isEmpty = students.length === 0 && !listLoading;

  const toastRef = React.useRef(toast);
  toastRef.current = toast;

  React.useEffect(() => {
    if (listError) {
      toastRef.current.error(
        'Failed to load students',
        listError instanceof AppApiError
          ? listError.message
          : 'Unable to communicate with the lunch management server.'
      );
    }
  }, [listError]);

  const setFiltersAndResetPage = React.useCallback(
    (next: Partial<typeof filters>) => {
      setFilters((prev) => ({ ...prev, ...next }));
      setPage(1);
    },
    []
  );

  const handleFilterChange = (key: string, value: string) => {
    setFiltersAndResetPage({ [key]: value });
  };

  const handleResetFilters = () => {
    setFiltersAndResetPage({
      search: '',
      grade: 'all',
      class: 'all',
      status: 'all',
      dietary: 'all',
    });
  };

  const openCreate = () => {
    setMode('create');
    setEditId(null);
    reset(DEFAULT_VALUES);
    setOpen(true);
  };

  const openEdit = (id: string) => {
    setMode('edit');
    setEditId(id);
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    setEditId(null);
    setMode('create');
    reset(DEFAULT_VALUES);
  };

  React.useEffect(() => {
    if (editId && mode === 'edit' && studentQuery.data?.data) {
      const student = studentQuery.data.data;

      reset({
        name: student.name,
        studentId: student.studentId,
        grade: student.grade,
        class: student['class'],
        dateOfBirth: student.dateOfBirth
          ? student.dateOfBirth.slice(0, 10)
          : '',
        mealEligibility: student.mealEligibility,
        dietaryRestrictions: (student.dietaryRestrictions || []).join(', '),
        allergies: (student.allergies || []).join(', '),
        status: student.status,
      });
    }
  }, [editId, mode, studentQuery.data?.data, reset]);

  const handleSubmitError = React.useCallback(
    (error: unknown) => {
      if (error instanceof AppApiError) {
        if (error.statusCode === 400) {
          const fields = extractFieldErrors(error.details);
          const keys = Object.keys(fields);

          if (keys.length === 0) {
            toast.error('Invalid data', error.message);
            return;
          }

          keys.forEach((field) =>
            setError(field as keyof StudentFormValues, {
              type: 'server',
              message: fields[field],
            })
          );

          return;
        }

        if (error.statusCode === 409) {
          setError('studentId', {
            type: 'server',
            message:
              error.message || 'A student with this ID already exists.',
          });
          return;
        }

        if (error.statusCode === 404) {
          toast.error(
            'Not found',
            'The requested student could not be found.'
          );
          return;
        }

        toast.error(
          'Server error',
          error.message || 'Something went wrong.'
        );
        return;
      }

      toast.error(
        'Network error',
        'Unable to communicate with the lunch management server.'
      );
    },
    [setError, toast]
  );

  const onSubmit = async (data: StudentFormValues) => {
    const payload: StudentInput = {
      name: data.name,
      studentId: data.studentId,
      grade: data.grade,
      class: data.class,
      dateOfBirth: data.dateOfBirth || undefined,
      mealEligibility: data.mealEligibility,
      dietaryRestrictions: splitList(data.dietaryRestrictions),
      allergies: splitList(data.allergies),
      status: data.status,
    };

    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(payload);
      } else if (editId) {
        await updateMutation.mutateAsync({
          id: editId,
          payload,
        });
      }

      closeModal();
    } catch (error) {
      handleSubmitError(error);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete student "${name}"?`)) return;

    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // useDeleteStudent already shows the toast.
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
      {/* Unified Dark Emerald-Slate Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
              Student Roster &amp; Dietary Safety
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Student Management
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Maintain student rosters, allergy alerts, and meal eligibility programs.
            </p>
          </div>

          {hasPermission('manage_students') && (
            <Button
              type="button"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={openCreate}
              className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
            >
              Register Student
            </Button>
          )}
        </div>
      </div>

      {/* Administrator Quick Lookup */}
      {isAdmin && (
        <Card className="rounded-3xl border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 shadow-sm">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div className="shrink-0 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 p-2.5 text-emerald-800 ring-1 ring-emerald-200/80">
                  <Search className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Administrator Only • Direct Student Lookup
                  </span>
                  <h2 className="break-words text-sm font-bold text-slate-900 sm:text-base">
                    Search Student by ID &amp; Class
                  </h2>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                value={lookupStudentId}
                onChange={(event) => {
                  const value = event.target.value;

                  setLookupStudentId(value);
                  setFiltersAndResetPage({
                    search: value,
                    class: lookupClass,
                  });
                }}
                placeholder="Enter Student ID (e.g. STU-1001)"
                className="bg-white sm:col-span-2"
              />

              <Select
                value={lookupClass}
                onChange={(event) => {
                  const classValue = event.target.value;

                  setLookupClass(classValue);
                  setFiltersAndResetPage({
                    search: lookupStudentId,
                    class: classValue,
                  });
                }}
                className="bg-white"
              >
                <option value="all">All Classes</option>
                {CLASS_OPTIONS.map((classValue) => (
                  <option key={classValue} value={classValue}>
                    Class {classValue}
                  </option>
                ))}
              </Select>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLookupStudentId('');
                  setLookupClass('all');
                  setInspectedStudent(null);
                  handleResetFilters();
                }}
                className="bg-white"
              >
                Clear Lookup
              </Button>
            </div>

            {lookupStudentId.trim() && !inspectedStudent && (
              <p className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-medium text-amber-800">
                No matching student found. Check the student ID or selected class.
              </p>
            )}

            {inspectedStudent && (
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-emerald-200/90 bg-white p-4 text-xs shadow-sm sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0 space-y-1">
                  <div className="font-medium text-slate-400">Student Name &amp; ID</div>
                  <div className="break-words text-sm font-bold text-slate-900">
                    {inspectedStudent.name}
                  </div>
                  <span className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {inspectedStudent.studentId}
                  </span>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="font-medium text-slate-400">Grade &amp; Class</div>
                  <div className="font-semibold text-slate-800">
                    Grade {inspectedStudent.grade} • Class {inspectedStudent['class']}
                  </div>
                  <div className="text-slate-600 capitalize">
                    Meal eligibility:{' '}
                    {inspectedStudent.mealEligibility.replace('_', ' ')}
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="font-medium text-slate-400">Allergies &amp; Dietary</div>
                  <div className="flex flex-wrap items-center gap-1 font-semibold text-rose-700">
                    {(inspectedStudent.allergies || []).length > 0 && (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="break-words">
                      Allergies:{' '}
                      {(inspectedStudent.allergies || []).join(', ') || 'None'}
                    </span>
                  </div>
                  <div className="break-words text-slate-600">
                    Diet:{' '}
                    {(inspectedStudent.dietaryRestrictions || []).join(', ') ||
                      'Standard'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
                  <StatusBadge status={inspectedStudent.status} />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(inspectedStudent._id)}
                  >
                    Edit Record
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="min-w-0">
        <FilterPanel
          searchQuery={filters.search}
          onSearchChange={(value) =>
            setFiltersAndResetPage({ search: value })
          }
          searchPlaceholder="Search by student name or ID..."
          filters={[
            {
              key: 'grade',
              label: 'Grade',
              options: GRADE_OPTIONS.map((value) => ({
                label: `Grade ${value}`,
                value,
              })),
            },
            {
              key: 'class',
              label: 'Class',
              options: CLASS_OPTIONS.map((value) => ({
                label: `Class ${value}`,
                value,
              })),
            },
            {
              key: 'status',
              label: 'Status',
              options: STATUS_OPTIONS.map((option) => ({
                label: option.label,
                value: option.value,
              })),
            },
            {
              key: 'dietary',
              label: 'Dietary Flag',
              options: [
                { label: 'Vegetarian', value: 'veg' },
                { label: 'Gluten Free', value: 'gluten' },
                { label: 'Dairy Free', value: 'dairy' },
                { label: 'Nut Allergy', value: 'nuts' },
              ],
            },
          ]}
          selectedFilters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
        />
      </div>

      {/* Students Table */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Student Roster</span>
          </div>
          {!listLoading && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-0.5 text-xs font-medium whitespace-nowrap text-emerald-900">
              <strong className="text-emerald-950">{meta?.total ?? students.length}</strong>{' '}
              student{(meta?.total ?? students.length) === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <CardContent className="p-0">
          {listLoading ? (
            <div className="p-6">
              <TableSkeleton rows={6} columns={8} />
            </div>
          ) : isEmpty ? (
            <EmptyState
              icon={Users}
              title="No students found"
              description="No students match the current filters. Try resetting filters or register a new student."
              actionLabel="Register Student"
              onAction={openCreate}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
                  <thead className="bg-slate-50/90">
                    <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="whitespace-nowrap px-4 py-3 text-left">Name</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Student ID</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Grade</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Class</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Meal Eligibility</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Dietary / Allergies</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Status</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {students.map((student) => {
                      const mealBadgeClass =
                        MEAL_BADGE_STYLES[student.mealEligibility] ??
                        'border-slate-200 bg-slate-100 text-slate-700';

                      return (
                        <tr
                          key={student._id}
                          className="transition-colors hover:bg-emerald-50/40"
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            <div className="break-words">{student.name}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                            {student.studentId}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {student.grade}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {student['class']}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${mealBadgeClass}`}
                            >
                              {student.mealEligibility.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="max-w-[220px] px-4 py-3 text-xs text-slate-600">
                            {(student.allergies || []).length > 0 && (
                              <div className="break-words font-semibold text-rose-700">
                                Allergies: {(student.allergies || []).join(', ')}
                              </div>
                            )}
                            <div className="break-words">
                              {(student.dietaryRestrictions || []).length > 0
                                ? (student.dietaryRestrictions || []).join(', ')
                                : (student.allergies || []).length > 0
                                  ? 'No other restrictions'
                                  : 'Standard'}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <StatusBadge status={student.status} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {hasPermission('manage_students') && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openEdit(student._id)}
                                  aria-label={`Edit ${student.name}`}
                                >
                                  <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                              )}

                              {hasPermission('manage_students') && (
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  onClick={() =>
                                    handleDelete(student._id, student.name)
                                  }
                                  aria-label={`Delete ${student.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {meta && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-xs text-slate-600">
                  <div>
                    Showing{' '}
                    <span className="font-semibold text-slate-900">
                      {meta.total === 0 ? 0 : Math.min((page - 1) * limit + 1, meta.total)}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-slate-900">
                      {Math.min(page * limit, meta.total)}
                    </span>{' '}
                    of{' '}
                    <span className="font-semibold text-slate-900">
                      {meta.total}
                    </span>{' '}
                    students
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() =>
                        setPage((current) => Math.max(current - 1, 1))
                      }
                      disabled={page === 1}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>

                    <span className="whitespace-nowrap px-2 font-medium text-slate-700">
                      Page {page} of {meta.totalPages || 1}
                    </span>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() =>
                        setPage((current) =>
                          Math.min(current + 1, meta.totalPages)
                        )
                      }
                      disabled={page >= meta.totalPages}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Student Modal */}
      <Modal
        isOpen={open}
        onClose={closeModal}
        title={mode === 'create' ? 'Register Student' : 'Edit Student'}
        description={
          mode === 'create'
            ? 'Create a new student record. Allergy and dietary data is stored securely.'
            : 'Update the student record. Changes are saved to the backend.'
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Full name <span className="text-rose-500">*</span>
              </label>
              <Input
                {...register('name')}
                placeholder="e.g. Ava Johnson"
                error={errors.name?.message}
              />
              {errors.name && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Student ID <span className="text-rose-500">*</span>
              </label>
              <Input
                {...register('studentId')}
                placeholder="e.g. STU-1001"
                error={errors.studentId?.message}
              />
              {errors.studentId && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.studentId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Grade <span className="text-rose-500">*</span>
              </label>
              <Select {...register('grade')} error={errors.grade?.message}>
                <option value="" disabled>
                  Select grade
                </option>
                {GRADE_OPTIONS.map((grade) => (
                  <option key={grade} value={grade}>
                    Grade {grade}
                  </option>
                ))}
              </Select>
              {errors.grade && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.grade.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Class <span className="text-rose-500">*</span>
              </label>
              <Select {...register('class')} error={errors.class?.message}>
                <option value="" disabled>
                  Select class
                </option>
                {CLASS_OPTIONS.map((classValue) => (
                  <option key={classValue} value={classValue}>
                    Class {classValue}
                  </option>
                ))}
              </Select>
              {errors.class && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.class.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Date of birth
              </label>
              <Input
                {...register('dateOfBirth')}
                type="date"
                error={errors.dateOfBirth?.message}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Meal eligibility
              </label>
              <Select
                {...register('mealEligibility')}
                error={errors.mealEligibility?.message}
              >
                {MEAL_ELIGIBILITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Dietary restrictions
            </label>
            <p className="text-xs text-slate-500">
              Comma-separated, e.g. Vegetarian, Gluten-free
            </p>
            <Input
              {...register('dietaryRestrictions')}
              placeholder="e.g. Vegetarian, Halal"
              error={errors.dietaryRestrictions?.message}
            />
            {errors.dietaryRestrictions && (
              <p className="text-xs font-medium text-rose-600">
                {errors.dietaryRestrictions.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Allergies
            </label>
            <p className="text-xs text-slate-500">
              Comma-separated, e.g. Peanuts, Shellfish
            </p>
            <Input
              {...register('allergies')}
              placeholder="e.g. Peanuts, Tree nuts"
              error={errors.allergies?.message}
            />
            {errors.allergies && (
              <p className="text-xs font-medium text-rose-600">
                {errors.allergies.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Status
            </label>
            <Select {...register('status')} error={errors.status?.message}>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>

            <Button
              type="submit"
              isLoading={isSubmitting}
              loadingText={mode === 'create' ? 'Registering…' : 'Saving…'}
              disabled={isSubmitting}
            >
              {mode === 'create' ? 'Register Student' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
