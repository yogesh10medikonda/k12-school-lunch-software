// src/app/settings/page.tsx
'use client';

import * as React from 'react';
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  Database,
  AlertTriangle,
  Loader2,
  KeyRound,
  Sparkles,
  Eye,
  EyeOff,
  UserPlus,
  Lock,
  X,
  Mail,
  RefreshCw,
  Building2,
  Send,
  Clock,
  Trash2,
  Globe,
} from 'lucide-react';

import { apiClient, AppApiError, getActiveSchoolId, setActiveSchoolId } from '@/lib/api/client';
import {
  useRole,
  USER_ROLES,
  ROLE_METADATA,
  type UserRole,
  type BackendUser,
} from '@/lib/auth/roles';
import {
  listOnboardingRequests,
  updateOnboardingStatus,
  approveOnboardingRequest,
  resendOnboardingInvite,
  type OnboardingRequestRecord,
  type OnboardingStatus,
  type EditableOnboardingStatus,
} from '@/features/onboarding/api';
import { logProductEvent } from '@/lib/analytics';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const ROLE_ACCENTS: Record<UserRole, string> = {
  'Super Admin':
    'text-violet-700 bg-gradient-to-br from-violet-50 to-purple-100/80 ring-1 ring-violet-200/70',
  Administrator:
    'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
  Nutritionist:
    'text-teal-700 bg-gradient-to-br from-teal-50 to-cyan-100/80 ring-1 ring-teal-200/70',
  'Inventory Manager':
    'text-sky-700 bg-gradient-to-br from-sky-50 to-indigo-100/70 ring-1 ring-sky-200/70',
  'Kitchen Staff':
    'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
};

const EDITABLE_ONBOARDING_STATUSES: EditableOnboardingStatus[] = [
  'New',
  'Contacted',
  'Done',
  'Rejected',
];

const ONBOARDING_STATUS_BADGES: Record<OnboardingStatus, string> = {
  New: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
  Contacted: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  Approved: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  Done: 'bg-teal-50 text-teal-800 ring-1 ring-teal-200',
  Rejected: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
};

type ManagedUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  emailVerified?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string | null;
};

type UserDraft = {
  name: string;
  role: UserRole;
  isActive: boolean;
  newPassword: string;
};

type SchoolRecord = {
  _id: string;
  name: string;
  slug?: string;
  country?: string;
  schoolType?: string;
  gradeRange?: string;
  approxStudents?: number;
  status: 'Active' | 'Suspended';
  userCount?: number;
  activeUserCount?: number;
  createdAt?: string;
};

type SeedResult = {
  resource: string;
  success: boolean;
  message?: string;
};

function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function makePoPrefix(): string {
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `PO-${timePart}${randPart}`;
}

export default function SettingsPage() {
  const { currentUser, hasPermission, refreshSession, applyAuthSession } = useRole();
  const canManageUsers = hasPermission('manage_settings');
  const isSuperAdmin = currentUser?.role === 'Super Admin';
  const assignableRoles = React.useMemo(
    () =>
      isSuperAdmin
        ? USER_ROLES
        : USER_ROLES.filter((r) => r !== 'Super Admin'),
    [isSuperAdmin]
  );

  // Staff account management state (backed by /api/auth/users)
  const [users, setUsers] = React.useState<ManagedUser[]>([]);
  const [drafts, setDrafts] = React.useState<Record<string, UserDraft>>({});
  const [loadingUsers, setLoadingUsers] = React.useState(false);
  const [usersError, setUsersError] = React.useState('');
  const [savingUserId, setSavingUserId] = React.useState<string | null>(null);
  const [savedUserId, setSavedUserId] = React.useState<string | null>(null);
  const [userErrors, setUserErrors] = React.useState<Record<string, string>>({});
  const [visiblePasswords, setVisiblePasswords] = React.useState<Record<string, boolean>>({});

  // Create new staff user form
  const [newUser, setNewUser] = React.useState<{
    name: string;
    email: string;
    role: UserRole;
    password: string;
  }>({
    name: '',
    email: '',
    role: 'Kitchen Staff',
    password: '',
  });
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [creatingUser, setCreatingUser] = React.useState(false);
  const [createUserError, setCreateUserError] = React.useState('');
  const [createUserSuccess, setCreateUserSuccess] = React.useState('');

  // Current user change-password form
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [nextPassword, setNextPassword] = React.useState('');
  const [confirmNextPassword, setConfirmNextPassword] = React.useState('');
  const [changingPassword, setChangingPassword] = React.useState(false);
  const [changePasswordError, setChangePasswordError] = React.useState('');
  const [changePasswordSuccess, setChangePasswordSuccess] = React.useState('');

  // Email verification OTP state
  const [verifyCode, setVerifyCode] = React.useState('');
  const [sendingVerifyOtp, setSendingVerifyOtp] = React.useState(false);
  const [verifyingEmail, setVerifyingEmail] = React.useState(false);
  const [verifyOtpMessage, setVerifyOtpMessage] = React.useState('');
  const [verifyOtpError, setVerifyOtpError] = React.useState('');
  const [verifyCooldown, setVerifyCooldown] = React.useState(0);
  const [emailJustVerified, setEmailJustVerified] = React.useState(false);

  // School onboarding requests state
  const [onboardingRequests, setOnboardingRequests] = React.useState<
    OnboardingRequestRecord[]
  >([]);
  const [loadingOnboarding, setLoadingOnboarding] = React.useState(false);
  const [onboardingError, setOnboardingError] = React.useState('');
  const [onboardingNotice, setOnboardingNotice] = React.useState<{
    kind: 'success' | 'warning';
    text: string;
  } | null>(null);
  const [confirmApproveId, setConfirmApproveId] = React.useState<string | null>(
    null
  );
  const [confirmDeleteOnboardingId, setConfirmDeleteOnboardingId] =
    React.useState<string | null>(null);
  const [actingOnboardingId, setActingOnboardingId] = React.useState<
    string | null
  >(null);
  const [onboardingRowError, setOnboardingRowError] = React.useState<
    Record<string, string>
  >({});

  // Super Admin schools management & monitoring switcher state
  const [schools, setSchools] = React.useState<SchoolRecord[]>([]);
  const [loadingSchools, setLoadingSchools] = React.useState(false);
  const [schoolsError, setSchoolsError] = React.useState('');
  const [activeSchoolId, setActiveSchoolIdState] = React.useState('');
  const [actingSchoolId, setActingSchoolId] = React.useState<string | null>(null);

  // Sample data seed modal state (used by runSampleDataSeed below)
  const [confirmSeedOpen, setConfirmSeedOpen] = React.useState(false);
  const cancelSeedBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const [seeding, setSeeding] = React.useState(false);
  const [seedDone, setSeedDone] = React.useState(false);
  const [seedResults, setSeedResults] = React.useState<SeedResult[]>([]);
  const [seedError, setSeedError] = React.useState('');

  const syncDraftsFromUsers = React.useCallback((list: ManagedUser[]) => {
    const next: Record<string, UserDraft> = {};
    for (const u of list) {
      next[u.id] = {
        name: u.name,
        role: u.role,
        isActive: u.isActive,
        newPassword: '',
      };
    }
    setDrafts(next);
  }, []);

  const loadUsers = React.useCallback(async () => {
    if (!canManageUsers) return;
    setLoadingUsers(true);
    setUsersError('');
    try {
      const res = await apiClient<ManagedUser[]>('/auth/users');
      const list = Array.isArray(res.data) ? res.data : [];
      setUsers(list);
      syncDraftsFromUsers(list);
    } catch (err) {
      setUsersError(
        err instanceof Error ? err.message : 'Unable to load staff accounts.'
      );
    } finally {
      setLoadingUsers(false);
    }
  }, [canManageUsers, syncDraftsFromUsers]);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const loadOnboardingRequests = React.useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingOnboarding(true);
    setOnboardingError('');
    try {
      const res = await listOnboardingRequests();
      setOnboardingRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setOnboardingError(
        err instanceof Error
          ? err.message
          : 'Unable to load school onboarding requests.'
      );
    } finally {
      setLoadingOnboarding(false);
    }
  }, [isSuperAdmin]);

  React.useEffect(() => {
    void loadOnboardingRequests();
  }, [loadOnboardingRequests]);

  const loadSchools = React.useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingSchools(true);
    setSchoolsError('');
    try {
      const res = await apiClient<SchoolRecord[]>('/schools');
      setSchools(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setSchoolsError(
        err instanceof Error ? err.message : 'Unable to load schools.'
      );
    } finally {
      setLoadingSchools(false);
    }
  }, [isSuperAdmin]);

  React.useEffect(() => {
    setActiveSchoolIdState(getActiveSchoolId());
    void loadSchools();
  }, [loadSchools]);

  const handleSelectMonitoredSchool = (schoolId: string | null) => {
    setActiveSchoolId(schoolId);
    setActiveSchoolIdState(schoolId || '');
    void loadUsers();
  };

  const handleToggleSchoolStatus = async (school: SchoolRecord) => {
    const nextStatus = school.status === 'Active' ? 'Suspended' : 'Active';
    setActingSchoolId(school._id);
    setSchoolsError('');
    try {
      const res = await apiClient<SchoolRecord>(`/schools/${school._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.data) {
        setSchools((prev) =>
          prev.map((s) => (s._id === school._id ? { ...s, ...res.data } : s))
        );
      }
    } catch (err) {
      setSchoolsError(
        err instanceof Error ? err.message : 'Could not update school status.'
      );
    } finally {
      setActingSchoolId(null);
    }
  };

  React.useEffect(() => {
    if (verifyCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setVerifyCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [verifyCooldown]);

  const handleSendVerificationOtp = async () => {
    if (sendingVerifyOtp || verifyCooldown > 0) return;
    setSendingVerifyOtp(true);
    setVerifyOtpError('');
    setVerifyOtpMessage('');
    try {
      const res = await apiClient<unknown>('/auth/send-verification-otp', {
        method: 'POST',
      });
      setVerifyOtpMessage(
        res.message || `Verification code sent to ${currentUser?.email ?? 'your email'}.`
      );
      setVerifyCooldown(60);
    } catch (err) {
      setVerifyOtpError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not send verification code.'
      );
    } finally {
      setSendingVerifyOtp(false);
    }
  };

  const handleVerifyEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    if (verifyingEmail) return;
    const trimmed = verifyCode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setVerifyOtpError('Enter the 6-digit verification code.');
      return;
    }
    setVerifyingEmail(true);
    setVerifyOtpError('');
    setVerifyOtpMessage('');
    try {
      const res = await apiClient<BackendUser>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ code: trimmed }),
      });
      setVerifyCode('');
      setEmailJustVerified(true);
      setVerifyOtpMessage(res.message || 'Email verified successfully.');
      await refreshSession();
      if (canManageUsers) {
        void loadUsers();
      }
    } catch (err) {
      setVerifyOtpError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Invalid or expired verification code.'
      );
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleOnboardingStatusChange = async (
    requestId: string,
    status: EditableOnboardingStatus
  ) => {
    setActingOnboardingId(requestId);
    setOnboardingRowError((prev) => ({ ...prev, [requestId]: '' }));
    setOnboardingNotice(null);
    try {
      const res = await updateOnboardingStatus(requestId, status);
      if (res.data) {
        setOnboardingRequests((prev) =>
          prev.map((r) => (r._id === requestId ? res.data : r))
        );
      }
    } catch (err) {
      setOnboardingRowError((prev) => ({
        ...prev,
        [requestId]:
          err instanceof Error ? err.message : 'Could not update status.',
      }));
    } finally {
      setActingOnboardingId(null);
    }
  };

  const handleApproveOnboarding = async (requestId: string) => {
    setActingOnboardingId(requestId);
    setOnboardingRowError((prev) => ({ ...prev, [requestId]: '' }));
    setOnboardingNotice(null);
    try {
      const res = await approveOnboardingRequest(requestId);
      setConfirmApproveId(null);
      if (res.data?.request) {
        setOnboardingRequests((prev) =>
          prev.map((r) => (r._id === requestId ? res.data.request : r))
        );
      }
      setOnboardingNotice({
        kind: res.data?.emailSent ? 'success' : 'warning',
        text:
          res.data?.emailNote ||
          res.message ||
          'Account provisioned and onboarding request approved.',
      });
      void loadUsers();
    } catch (err) {
      setOnboardingRowError((prev) => ({
        ...prev,
        [requestId]:
          err instanceof Error ? err.message : 'Could not approve request.',
      }));
    } finally {
      setActingOnboardingId(null);
    }
  };

  const handleResendOnboardingInvite = async (requestId: string) => {
    setActingOnboardingId(requestId);
    setOnboardingRowError((prev) => ({ ...prev, [requestId]: '' }));
    setOnboardingNotice(null);
    try {
      const res = await resendOnboardingInvite(requestId);
      setOnboardingNotice({
        kind: res.data?.emailSent ? 'success' : 'warning',
        text: res.data?.emailNote || res.message || 'Setup invite sent.',
      });
    } catch (err) {
      setOnboardingRowError((prev) => ({
        ...prev,
        [requestId]:
          err instanceof Error ? err.message : 'Could not resend setup invite.',
      }));
    } finally {
      setActingOnboardingId(null);
    }
  };

  const handleDeleteOnboardingRequest = async (requestId: string) => {
    setActingOnboardingId(requestId);
    setOnboardingRowError((prev) => ({ ...prev, [requestId]: '' }));
    setOnboardingNotice(null);
    try {
      await apiClient<unknown>(`/onboarding/requests/${requestId}`, {
        method: 'DELETE',
      });
      setConfirmDeleteOnboardingId(null);
      setOnboardingRequests((prev) => prev.filter((r) => r._id !== requestId));
      setOnboardingNotice({
        kind: 'success',
        text: 'Onboarding request deleted.',
      });
    } catch (err) {
      setOnboardingRowError((prev) => ({
        ...prev,
        [requestId]:
          err instanceof Error ? err.message : 'Could not delete request.',
      }));
    } finally {
      setActingOnboardingId(null);
    }
  };

  React.useEffect(() => {
    if (!confirmSeedOpen) return;
    cancelSeedBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !seeding) {
        setConfirmSeedOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmSeedOpen, seeding]);

  const handleDraftChange = <K extends keyof UserDraft>(
    userId: string,
    field: K,
    value: UserDraft[K]
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        [field]: value,
      },
    }));
    if (savedUserId === userId) setSavedUserId(null);
    if (userErrors[userId]) {
      setUserErrors((prev) => ({ ...prev, [userId]: '' }));
    }
  };

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creatingUser) return;

    const name = newUser.name.trim();
    const email = newUser.email.trim().toLowerCase();
    if (name.length < 2) {
      setCreateUserError('Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCreateUserError('Enter a valid email address.');
      return;
    }
    if (newUser.password.length < 10) {
      setCreateUserError('Initial password must be at least 10 characters.');
      return;
    }

    setCreatingUser(true);
    setCreateUserError('');
    setCreateUserSuccess('');
    try {
      const res = await apiClient<ManagedUser>('/auth/users', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          role: newUser.role,
          password: newUser.password,
        }),
      });
      if (res.data) {
        setUsers((prev) => [res.data, ...prev]);
        setDrafts((prev) => ({
          ...prev,
          [res.data.id]: {
            name: res.data.name,
            role: res.data.role,
            isActive: res.data.isActive,
            newPassword: '',
          },
        }));
      }
      setNewUser({ name: '', email: '', role: 'Kitchen Staff', password: '' });
      setCreateUserSuccess(`Created account for ${email}.`);
    } catch (err) {
      setCreateUserError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not create user.'
      );
    } finally {
      setCreatingUser(false);
    }
  };

  const handleSaveUser = async (target: ManagedUser) => {
    const draft = drafts[target.id];
    if (!draft) return;

    const trimmedName = draft.name.trim();
    if (trimmedName.length < 2) {
      setUserErrors((prev) => ({
        ...prev,
        [target.id]: 'Name must be at least 2 characters.',
      }));
      return;
    }
    if (draft.newPassword && draft.newPassword.length < 10) {
      setUserErrors((prev) => ({
        ...prev,
        [target.id]: 'New password must be at least 10 characters.',
      }));
      return;
    }

    const payload: Record<string, unknown> = {
      name: trimmedName,
      role: draft.role,
      isActive: draft.isActive,
    };
    if (draft.newPassword) {
      payload.password = draft.newPassword;
    }

    setSavingUserId(target.id);
    setSavedUserId(null);
    setUserErrors((prev) => ({ ...prev, [target.id]: '' }));
    try {
      const res = await apiClient<ManagedUser>(`/auth/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (res.data) {
        setUsers((prev) =>
          prev.map((u) => (u.id === target.id ? res.data : u))
        );
        setDrafts((prev) => ({
          ...prev,
          [target.id]: {
            name: res.data.name,
            role: res.data.role,
            isActive: res.data.isActive,
            newPassword: '',
          },
        }));
      }
      if (target.id === currentUser?.id) {
        await refreshSession();
      }
      setSavedUserId(target.id);
    } catch (err) {
      setUserErrors((prev) => ({
        ...prev,
        [target.id]:
          err instanceof Error ? err.message : 'Could not update user.',
      }));
    } finally {
      setSavingUserId(null);
    }
  };

  const handleChangeOwnPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (changingPassword) return;

    if (!currentPassword) {
      setChangePasswordError('Enter your current password.');
      return;
    }
    if (nextPassword.length < 10) {
      setChangePasswordError('New password must be at least 10 characters.');
      return;
    }
    if (nextPassword !== confirmNextPassword) {
      setChangePasswordError('New passwords do not match.');
      return;
    }

    setChangingPassword(true);
    setChangePasswordError('');
    setChangePasswordSuccess('');
    try {
      const res = await apiClient<{
        token?: string;
        user?: BackendUser;
      }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          newPassword: nextPassword,
        }),
      });
      if (res.data?.token && res.data?.user) {
        applyAuthSession(res.data.token, res.data.user);
      }
      setCurrentPassword('');
      setNextPassword('');
      setConfirmNextPassword('');
      setChangePasswordSuccess(
        'Your password has been updated. Other active sessions have been signed out.'
      );
    } catch (err) {
      setChangePasswordError(
        err instanceof Error ? err.message : 'Could not update password.'
      );
    } finally {
      setChangingPassword(false);
    }
  };
  const runSampleDataSeed = async () => {
    if (seeding) return;

    setConfirmSeedOpen(false);
    setSeeding(true);
    setSeedDone(false);
    setSeedError('');
    setSeedResults([]);

    try {
      const { apiClient, AppApiError } = await import('@/lib/api/client');

      type PoUnit = 'g' | 'ml' | 'piece';
      type VendorLite = { _id?: string; id?: string; name?: string };
      type IngredientLite = { _id?: string; id?: string; name?: string; unit?: string };
      type StudentLite = { studentId?: string };
      type FoodItemLite = { _id: string; name?: string; servingSize?: number };
      type MenuLite = { date?: string; mealType?: string };
      type PoLite = { notes?: string };
      type WasteLite = { date?: string; mealType?: string; foodName?: string };
      type TrackedSeedResult = SeedResult & { kind: 'created' | 'skipped' | 'failed' };

      const toPoUnit = (raw?: string, fallback: PoUnit = 'g'): PoUnit =>
        raw === 'g' || raw === 'ml' || raw === 'piece' ? raw : fallback;

      const dateKeyOf = (raw?: string): string => (raw ? raw.slice(0, 10) : '');

      const isConflict = (err: unknown): boolean =>
        err instanceof AppApiError && err.statusCode === 409;

      const today = new Date();
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
      const inFourDays = new Date(today.getTime() + 4 * 24 * 60 * 60 * 1000);
      const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
      const todayStr = formatLocalDate(today);
      const tomorrowStr = formatLocalDate(tomorrow);
      const inFourDaysStr = formatLocalDate(inFourDays);

      // Prefetch existing records so repeat runs stay idempotent and reuse ObjectIds
      const [
        vendorsRes,
        studentsRes,
        inventoryRes,
        foodItemsRes,
        menusRes,
        posRes,
        wasteRes,
      ] = await Promise.all([
        apiClient<VendorLite[]>('/vendors?limit=100').catch(() => ({ success: false, data: [] as VendorLite[] })),
        apiClient<StudentLite[]>('/students?limit=100').catch(() => ({ success: false, data: [] as StudentLite[] })),
        apiClient<IngredientLite[]>('/inventory?limit=100').catch(() => ({ success: false, data: [] as IngredientLite[] })),
        apiClient<FoodItemLite[]>('/nutrition/food-items?limit=100').catch(() => ({ success: false, data: [] as FoodItemLite[] })),
        apiClient<MenuLite[]>(`/menus?dateFrom=${todayStr}&dateTo=${inFourDaysStr}&limit=100`).catch(() => ({ success: false, data: [] as MenuLite[] })),
        apiClient<PoLite[]>('/purchase-orders?limit=100').catch(() => ({ success: false, data: [] as PoLite[] })),
        apiClient<WasteLite[]>(`/food-waste?dateFrom=${todayStr}&dateTo=${todayStr}&limit=100`).catch(() => ({ success: false, data: [] as WasteLite[] })),
      ]);

      const allResults: TrackedSeedResult[] = [];

      // 1. Vendor (create or reuse existing)
      const vendorPayload = {
        name: 'FreshHarvest Agro Foods',
        contactPerson: 'Rajesh Kumar',
        email: 'orders@freshharvest.in',
        phone: '+91 98480 11223',
        status: 'Active' as const,
      };
      const vendorNameKey = vendorPayload.name.toLowerCase();
      const existingVendors = Array.isArray(vendorsRes.data) ? vendorsRes.data : [];
      const matchedVendor = existingVendors.find(
        (v) => (v.name ?? '').trim().toLowerCase() === vendorNameKey
      );

      let vendorId = matchedVendor?._id ?? matchedVendor?.id;

      if (vendorId) {
        allResults.push({
          resource: `Vendor: ${vendorPayload.name} (existing)`,
          success: true,
          message: 'Already exists — reused',
          kind: 'skipped',
        });
      } else {
        try {
          const createdVendor = await apiClient<VendorLite>('/vendors', {
            method: 'POST',
            body: JSON.stringify(vendorPayload),
          });
          vendorId = createdVendor.data?._id ?? createdVendor.data?.id;
          allResults.push({
            resource: `Vendor: ${vendorPayload.name}`,
            success: true,
            message: 'Created',
            kind: 'created',
          });
        } catch (err) {
          if (isConflict(err)) {
            const lookup = await apiClient<VendorLite[]>(
              `/vendors?search=${encodeURIComponent(vendorPayload.name)}&limit=10`
            ).catch(() => ({ success: false, data: [] as VendorLite[] }));
            const found = (Array.isArray(lookup.data) ? lookup.data : []).find(
              (v) => (v.name ?? '').trim().toLowerCase() === vendorNameKey
            );
            vendorId = found?._id ?? found?.id;
            allResults.push({
              resource: `Vendor: ${vendorPayload.name} (existing)`,
              success: Boolean(vendorId),
              message: vendorId ? 'Already exists — reused' : 'Already exists but ID could not be loaded',
              kind: vendorId ? 'skipped' : 'failed',
            });
          } else {
            allResults.push({
              resource: `Vendor: ${vendorPayload.name}`,
              success: false,
              message: err instanceof Error ? err.message : 'Vendor request failed',
              kind: 'failed',
            });
          }
        }
      }

      // 2. Students (array dietaryRestrictions + idempotent studentId check)
      const existingStudentIds = new Set(
        (Array.isArray(studentsRes.data) ? studentsRes.data : [])
          .map((s) => (s.studentId ?? '').trim().toLowerCase())
          .filter(Boolean)
      );

      const allergyStudents = [
        {
          name: 'Kavya Menon',
          studentId: 'STU-1031',
          grade: '6',
          class: 'A',
          mealEligibility: 'free',
          allergies: ['Peanuts'],
          dietaryRestrictions: ['Vegetarian'],
          status: 'Active',
        },
        {
          name: 'Arjun Patel',
          studentId: 'STU-1032',
          grade: '7',
          class: 'B',
          mealEligibility: 'reduced',
          allergies: ['Lactose'],
          dietaryRestrictions: ['Dairy-free'],
          status: 'Active',
        },
        {
          name: 'Meera Krishnan',
          studentId: 'STU-1033',
          grade: '8',
          class: 'A',
          mealEligibility: 'paid',
          allergies: ['Tree nuts'],
          dietaryRestrictions: ['Vegetarian'],
          status: 'Active',
        },
      ];

      const studentResults = await Promise.all(
        allergyStudents.map(async (student): Promise<TrackedSeedResult> => {
          const label = `Allergy Student: ${student.name} (${student.allergies[0]})`;
          if (existingStudentIds.has(student.studentId.toLowerCase())) {
            return {
              resource: `${label} (existing)`,
              success: true,
              message: 'Already exists — skipped',
              kind: 'skipped',
            };
          }
          try {
            await apiClient('/students', {
              method: 'POST',
              body: JSON.stringify(student),
            });
            return { resource: label, success: true, message: 'Created', kind: 'created' };
          } catch (err) {
            if (isConflict(err)) {
              return {
                resource: `${label} (existing)`,
                success: true,
                message: 'Already exists — skipped',
                kind: 'skipped',
              };
            }
            return {
              resource: label,
              success: false,
              message: err instanceof Error ? err.message : 'Student request failed',
              kind: 'failed',
            };
          }
        })
      );
      allResults.push(...studentResults);

      // 3. Inventory / Ingredients (minStockLevel + capture _id and unit for POs)
      const ingredientMap = new Map<string, { id: string; unit: PoUnit }>();
      for (const ing of Array.isArray(inventoryRes.data) ? inventoryRes.data : []) {
        const key = (ing.name ?? '').trim().toLowerCase();
        const id = ing._id ?? ing.id;
        if (key && id) {
          ingredientMap.set(key, { id, unit: toPoUnit(ing.unit, 'g') });
        }
      }

      const inventoryItems: Array<{
        name: string;
        category: string;
        unit: PoUnit;
        quantity: number;
        minStockLevel: number;
        expiryDate: string;
        vendor: string | null;
        status: 'Active';
      }> = [
        {
          name: 'Fresh Paneer Cubes',
          category: 'Dairy',
          unit: 'g',
          quantity: 2500,
          minStockLevel: 1000,
          expiryDate: tomorrowStr,
          vendor: vendorId ?? null,
          status: 'Active',
        },
        {
          name: 'Toned Milk',
          category: 'Dairy',
          unit: 'ml',
          quantity: 1500,
          minStockLevel: 5000,
          expiryDate: tomorrowStr,
          vendor: vendorId ?? null,
          status: 'Active',
        },
        {
          name: 'Organic Spinach',
          category: 'Vegetables',
          unit: 'g',
          quantity: 1200,
          minStockLevel: 2500,
          expiryDate: inFourDaysStr,
          vendor: vendorId ?? null,
          status: 'Active',
        },
        {
          name: 'Toor Dal',
          category: 'Pulses',
          unit: 'g',
          quantity: 900,
          minStockLevel: 3000,
          expiryDate: formatLocalDate(nextMonth),
          vendor: vendorId ?? null,
          status: 'Active',
        },
        {
          name: 'Whole Wheat Atta',
          category: 'Grains',
          unit: 'g',
          quantity: 18000,
          minStockLevel: 5000,
          expiryDate: formatLocalDate(nextMonth),
          vendor: vendorId ?? null,
          status: 'Active',
        },
        {
          name: 'Basmati Rice',
          category: 'Grains',
          unit: 'g',
          quantity: 22000,
          minStockLevel: 6000,
          expiryDate: formatLocalDate(nextMonth),
          vendor: vendorId ?? null,
          status: 'Active',
        },
      ];

      const inventoryResults = await Promise.all(
        inventoryItems.map(async (item): Promise<TrackedSeedResult> => {
          const key = item.name.toLowerCase();
          if (ingredientMap.has(key)) {
            return {
              resource: `Inventory: ${item.name} (existing)`,
              success: true,
              message: 'Already exists — reused',
              kind: 'skipped',
            };
          }
          try {
            const res = await apiClient<IngredientLite>('/inventory', {
              method: 'POST',
              body: JSON.stringify(item),
            });
            const id = res.data?._id ?? res.data?.id;
            if (id) {
              ingredientMap.set(key, { id, unit: toPoUnit(res.data?.unit, item.unit) });
            }
            return {
              resource: `Inventory: ${item.name}`,
              success: true,
              message: 'Created',
              kind: 'created',
            };
          } catch (err) {
            if (isConflict(err)) {
              const lookup = await apiClient<IngredientLite[]>(
                `/inventory?search=${encodeURIComponent(item.name)}&limit=10`
              ).catch(() => ({ success: false, data: [] as IngredientLite[] }));
              const found = (Array.isArray(lookup.data) ? lookup.data : []).find(
                (i) => (i.name ?? '').trim().toLowerCase() === key
              );
              const id = found?._id ?? found?.id;
              if (id) {
                ingredientMap.set(key, { id, unit: toPoUnit(found?.unit, item.unit) });
              }
              return {
                resource: `Inventory: ${item.name} (existing)`,
                success: Boolean(id),
                message: id ? 'Already exists — reused' : 'Already exists but ID could not be loaded',
                kind: id ? 'skipped' : 'failed',
              };
            }
            return {
              resource: `Inventory: ${item.name}`,
              success: false,
              message: err instanceof Error ? err.message : 'Inventory request failed',
              kind: 'failed',
            };
          }
        })
      );
      allResults.push(...inventoryResults);

      // 4. Menus (expectedServings + valid FoodItem ObjectIds when available)
      const foodItems = Array.isArray(foodItemsRes.data) ? foodItemsRes.data : [];
      const firstIngredient = ingredientMap.values().next().value;
      const sampleMenuItems =
        foodItems.length > 0
          ? [
              {
                foodItem: foodItems[0]._id,
                servingSize:
                  Number(foodItems[0].servingSize) > 0
                    ? Number(foodItems[0].servingSize)
                    : 100,
                ...(firstIngredient
                  ? {
                      ingredients: [
                        {
                          ingredient: firstIngredient.id,
                          quantityPerServing: 50,
                          unit: firstIngredient.unit,
                        },
                      ],
                    }
                  : {}),
              },
            ]
          : [];

      const existingMenuKeys = new Set(
        (Array.isArray(menusRes.data) ? menusRes.data : [])
          .map((m) => `${dateKeyOf(m.date)}|${m.mealType ?? ''}`)
      );

      const menuPayloads = [
        {
          label: `Menu: Today's Lunch (${todayStr})`,
          body: {
            date: todayStr,
            mealType: 'Lunch',
            expectedServings: 240,
            items: sampleMenuItems,
          },
        },
        {
          label: `Menu: Tomorrow's Lunch (${tomorrowStr})`,
          body: {
            date: tomorrowStr,
            mealType: 'Lunch',
            expectedServings: 250,
            items: sampleMenuItems,
          },
        },
      ];

      const menuResults = await Promise.all(
        menuPayloads.map(async (menu): Promise<TrackedSeedResult> => {
          const menuKey = `${menu.body.date}|${menu.body.mealType}`;
          if (existingMenuKeys.has(menuKey)) {
            return {
              resource: `${menu.label} (existing)`,
              success: true,
              message: 'Already exists — skipped',
              kind: 'skipped',
            };
          }
          try {
            await apiClient('/menus', {
              method: 'POST',
              body: JSON.stringify(menu.body),
            });
            return { resource: menu.label, success: true, message: 'Created (Draft)', kind: 'created' };
          } catch (err) {
            return {
              resource: menu.label,
              success: false,
              message: err instanceof Error ? err.message : 'Menu request failed',
              kind: 'failed',
            };
          }
        })
      );
      allResults.push(...menuResults);

      // 5. Purchase Orders (valid ObjectIds, valid status, sequential to avoid poNumber ms collision)
      const existingPoNotes = new Set(
        (Array.isArray(posRes.data) ? posRes.data : [])
          .map((po) => (po.notes ?? '').trim())
          .filter(Boolean)
      );

      const milk = ingredientMap.get('toned milk');
      const dal = ingredientMap.get('toor dal');
      const spinach = ingredientMap.get('organic spinach');
      const paneer = ingredientMap.get('fresh paneer cubes');

      const poSpecs = [
        {
          label: 'Purchase Order: Sample Dairy & Pulses Restock',
          notes: 'Sample seed PO #1 — Dairy & Pulses',
          expectedDelivery: tomorrowStr,
          status: 'Pending',
          items: [
            milk ? { ingredient: milk.id, quantityOrdered: 10000, unit: milk.unit, unitPrice: 0.06 } : null,
            dal ? { ingredient: dal.id, quantityOrdered: 5000, unit: dal.unit, unitPrice: 0.16 } : null,
          ].filter((x): x is { ingredient: string; quantityOrdered: number; unit: PoUnit; unitPrice: number } => x !== null),
        },
        {
          label: 'Purchase Order: Sample Fresh Produce Restock',
          notes: 'Sample seed PO #2 — Fresh Produce',
          expectedDelivery: inFourDaysStr,
          status: 'Ordered',
          items: [
            spinach ? { ingredient: spinach.id, quantityOrdered: 4000, unit: spinach.unit, unitPrice: 0.09 } : null,
            paneer ? { ingredient: paneer.id, quantityOrdered: 3000, unit: paneer.unit, unitPrice: 0.38 } : null,
          ].filter((x): x is { ingredient: string; quantityOrdered: number; unit: PoUnit; unitPrice: number } => x !== null),
        },
      ];

      for (let i = 0; i < poSpecs.length; i += 1) {
        const spec = poSpecs[i];
        if (existingPoNotes.has(spec.notes)) {
          allResults.push({
            resource: `${spec.label} (existing)`,
            success: true,
            message: 'Already exists — skipped',
            kind: 'skipped',
          });
          continue;
        }
        if (!vendorId || spec.items.length === 0) {
          allResults.push({
            resource: spec.label,
            success: false,
            message: !vendorId
              ? 'Missing vendor ID (vendor step failed)'
              : 'Missing ingredient ID(s) (inventory step failed)',
            kind: 'failed',
          });
          continue;
        }
        try {
          await apiClient('/purchase-orders', {
            method: 'POST',
            body: JSON.stringify({
              vendor: vendorId,
              expectedDelivery: spec.expectedDelivery,
              status: spec.status,
              items: spec.items,
              notes: spec.notes,
            }),
          });
          allResults.push({ resource: spec.label, success: true, message: 'Created', kind: 'created' });
          if (i < poSpecs.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 25));
          }
        } catch (err) {
          allResults.push({
            resource: spec.label,
            success: false,
            message: err instanceof Error ? err.message : 'Purchase order request failed',
            kind: 'failed',
          });
        }
      }

      // 6. Food Waste Logs (preparedQty/servedQty/wastedQty + exact enum 'Plate Waste')
      const existingWasteKeys = new Set(
        (Array.isArray(wasteRes.data) ? wasteRes.data : [])
          .map((w) => `${dateKeyOf(w.date)}|${w.mealType ?? ''}|${(w.foodName ?? '').trim().toLowerCase()}`)
      );

      const foodWasteLogs = [
        {
          date: todayStr,
          mealType: 'Lunch',
          foodName: 'Vegetable Pulao',
          preparedQty: 240,
          servedQty: 232,
          wastedQty: 8,
          unit: 'servings',
          reason: 'Overproduction',
          estimatedCost: 320,
        },
        {
          date: todayStr,
          mealType: 'Breakfast',
          foodName: 'Idli Sambar',
          preparedQty: 180,
          servedQty: 175,
          wastedQty: 5,
          unit: 'servings',
          reason: 'Plate Waste',
          estimatedCost: 150,
        },
      ];

      const wasteResults = await Promise.all(
        foodWasteLogs.map(async (log): Promise<TrackedSeedResult> => {
          const label = `Food Waste: ${log.foodName}`;
          const wasteKey = `${log.date}|${log.mealType}|${log.foodName.toLowerCase()}`;
          if (existingWasteKeys.has(wasteKey)) {
            return {
              resource: `${label} (existing)`,
              success: true,
              message: 'Already exists — skipped',
              kind: 'skipped',
            };
          }
          try {
            await apiClient('/food-waste', {
              method: 'POST',
              body: JSON.stringify(log),
            });
            return { resource: label, success: true, message: 'Created', kind: 'created' };
          } catch (err) {
            return {
              resource: label,
              success: false,
              message: err instanceof Error ? err.message : 'Food waste request failed',
              kind: 'failed',
            };
          }
        })
      );
      allResults.push(...wasteResults);

      setSeedResults(
        allResults.map(({ resource, success, message }) => ({
          resource,
          success,
          message,
        }))
      );

      const createdCount = allResults.filter((r) => r.kind === 'created').length;
      const skippedCount = allResults.filter((r) => r.kind === 'skipped').length;
      const failedCount = allResults.filter((r) => r.kind === 'failed').length;
      const allHealthy = failedCount === 0;
      setSeedDone(allHealthy);

      if (createdCount + skippedCount > 0) {
        void logProductEvent('sample_data_loaded', {
          path: '/settings',
          meta: {
            created_count: createdCount,
            skipped_count: skippedCount,
            failed_count: failedCount,
            total_count: allResults.length,
            all_succeeded: allHealthy,
          },
        });
      }

      if (!allHealthy) {
        setSeedError(
          `${createdCount.toLocaleString('en-IN')} created, ${skippedCount.toLocaleString('en-IN')} already existed, ${failedCount.toLocaleString('en-IN')} failed (of ${allResults.length.toLocaleString('en-IN')}).`
        );
      }
    } catch (error) {
      setSeedError(
        error instanceof Error ? error.message : 'Could not load sample data.'
      );
    } finally {
      setSeeding(false);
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
          className="pointer-events-none absolute inset-0 opacity-20 nk-dot-overlay"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              Access Control &amp; Configuration
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Settings
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Manage school staff accounts, roles, passwords, and application sample data.
            </p>
          </div>

          <div className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs text-emerald-100 backdrop-blur-sm">
            <KeyRound className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span className="break-words">
              Signed in as:{' '}
              <strong className="font-semibold text-white">
                {currentUser?.name ?? 'School User'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* SAMPLE SCHOOL DATASET CARD */}
      <Card className="rounded-3xl border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 shadow-sm">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <div className="shrink-0 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 p-2.5 text-emerald-800 ring-1 ring-emerald-200/80">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="break-words text-sm font-bold text-slate-900 sm:text-base">
                Sample School Dataset
              </h2>
              <p className="max-w-2xl break-words text-xs leading-relaxed text-slate-600 sm:text-sm">
                Populate allergy-flagged students, low-stock &amp; expiring inventory, scheduled menus, open purchase orders, and food-waste logs.
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => setConfirmSeedOpen(true)}
            disabled={seeding}
            className="shrink-0 bg-emerald-700 font-semibold text-white shadow-sm hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            {seeding ? (
              <span className="inline-flex items-center gap-2">
                <Loader2
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Populating...
              </span>
            ) : seedDone ? (
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Sample Data Loaded
              </span>
            ) : (
              'Load Sample Data'
            )}
          </Button>
        </CardContent>
      </Card>

      {/* SAMPLE DATA RESULT */}
      {(seedError || seedDone) && (
        <Card
          role={seedDone ? 'status' : 'alert'}
          className={`rounded-3xl shadow-sm ${
            seedDone
              ? 'border-emerald-200 bg-emerald-50/90'
              : 'border-amber-200 bg-amber-50/90'
          }`}
        >
          <CardContent className="space-y-3 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {seedDone ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                )}
                <p className="break-words text-sm font-bold text-slate-900">
                  {seedDone
                    ? 'All operational modules populated successfully!'
                    : 'Some sample records could not be created.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss sample data summary"
                onClick={() => {
                  setSeedDone(false);
                  setSeedError('');
                  setSeedResults([]);
                }}
                className="rounded-lg p-1 text-slate-500 transition hover:bg-black/5 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {seedError && (
              <p className="break-words text-xs font-medium tabular-nums text-amber-800">
                {seedError}
              </p>
            )}

            {seedResults.length > 0 && (
              <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/80 p-3 text-xs">
                {seedResults.map((result, idx) => (
                  <li
                    key={`${idx}-${result.resource}`}
                    className="flex items-start gap-2 text-slate-700"
                  >
                    {result.success ? (
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 break-words">
                      {result.resource}
                      {!result.success && result.message ? ` — ${result.message}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* EMAIL VERIFICATION BANNER */}
      {emailJustVerified && (
        <Card
          role="status"
          className="rounded-3xl border-emerald-200 bg-emerald-50/90 shadow-sm"
        >
          <CardContent className="flex items-center justify-between gap-3 p-4 sm:p-5">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{verifyOtpMessage || 'Your email address is now verified.'}</span>
            </div>
            <button
              type="button"
              onClick={() => setEmailJustVerified(false)}
              aria-label="Dismiss verification confirmation"
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </CardContent>
        </Card>
      )}

      {currentUser?.emailVerified === false && (
        <Card className="rounded-3xl border-amber-300/90 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 shadow-sm">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div className="shrink-0 rounded-2xl bg-amber-100 p-2.5 text-amber-800 ring-1 ring-amber-200">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                    Verify Your Email Address
                  </h2>
                  <p className="break-words text-xs leading-relaxed text-slate-600 sm:text-sm">
                    Your account email (<strong>{currentUser.email}</strong>) is
                    not verified yet. Send a 6-digit OTP to confirm ownership.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={sendingVerifyOtp || verifyCooldown > 0}
                onClick={handleSendVerificationOtp}
                className="shrink-0 border-amber-300 bg-white font-semibold text-amber-900 hover:bg-amber-50"
              >
                {sendingVerifyOtp ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Sending...
                  </span>
                ) : verifyCooldown > 0 ? (
                  `Resend in ${verifyCooldown}s`
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Send Verification Code
                  </span>
                )}
              </Button>
            </div>

            <form
              onSubmit={handleVerifyEmail}
              className="flex flex-wrap items-center gap-2.5"
            >
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                aria-label="6-digit email verification code"
                value={verifyCode}
                onChange={(e) => {
                  setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setVerifyOtpError('');
                }}
                placeholder="Enter 6-digit code"
                className="w-44 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold tracking-[0.22em] text-slate-900 outline-none transition placeholder:font-normal placeholder:tracking-normal focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <Button
                type="submit"
                disabled={verifyingEmail}
                className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
              >
                {verifyingEmail ? 'Verifying...' : 'Verify Email'}
              </Button>
            </form>

            {verifyOtpMessage && !emailJustVerified && (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {verifyOtpMessage}
              </p>
            )}
            {verifyOtpError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {verifyOtpError}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* CHANGE OWN PASSWORD */}
      <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Change Your Password
                </h2>
                {currentUser?.emailVerified === true && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Email verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600">
                Use a unique password of at least 10 characters for your Administrator account.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleChangeOwnPassword}
            className="grid grid-cols-1 gap-3 md:grid-cols-4 md:items-end"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="own-current-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Current Password
              </label>
              <input
                id="own-current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setChangePasswordError('');
                  setChangePasswordSuccess('');
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="own-new-password"
                className="block text-xs font-semibold text-slate-700"
              >
                New Password
              </label>
              <input
                id="own-new-password"
                type="password"
                autoComplete="new-password"
                value={nextPassword}
                onChange={(e) => {
                  setNextPassword(e.target.value);
                  setChangePasswordError('');
                  setChangePasswordSuccess('');
                }}
                placeholder="Min 10 characters"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="own-confirm-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Confirm New Password
              </label>
              <input
                id="own-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmNextPassword}
                onChange={(e) => {
                  setConfirmNextPassword(e.target.value);
                  setChangePasswordError('');
                  setChangePasswordSuccess('');
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <Button
              type="submit"
              disabled={changingPassword}
              className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
            >
              {changingPassword ? 'Updating...' : 'Update Password'}
            </Button>
          </form>

          {changePasswordError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {changePasswordError}
            </p>
          )}
          {changePasswordSuccess && (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {changePasswordSuccess}
            </p>
          )}
        </CardContent>
      </Card>

      {/* SCHOOLS MANAGEMENT & MONITORING (SUPER ADMIN) */}
      {isSuperAdmin && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <Globe
                  className="h-5 w-5 shrink-0 text-violet-700"
                  aria-hidden="true"
                />
                <h2 className="break-words text-base font-bold text-slate-900 sm:text-lg">
                  Schools &amp; Workspace Monitoring
                </h2>
              </div>
              <p className="break-words text-xs text-slate-600 sm:text-sm">
                Switch active school context (sends <span className="font-mono">X-School-Id</span>) or activate/suspend school workspaces.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {activeSchoolId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSelectMonitoredSchool(null)}
                  className="h-8 border-violet-300 bg-violet-50 px-3 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                >
                  Clear Filter (All Schools)
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={loadingSchools}
                onClick={() => void loadSchools()}
                className="h-8 gap-1.5 px-3 text-xs font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingSchools ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </div>
          </div>

          {schoolsError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700"
            >
              {schoolsError}
            </div>
          )}

          {loadingSchools ? (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-violet-700" aria-hidden="true" />
              <span>Loading schools...</span>
            </div>
          ) : schools.length === 0 ? (
            <Card className="rounded-3xl border-dashed border-slate-300 bg-white/80">
              <CardContent className="p-6 text-center text-xs text-slate-500 sm:text-sm">
                No school workspaces registered yet. Approve an onboarding request below to create one.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {schools.map((school) => {
                const isSelected = activeSchoolId === school._id;
                const isBusy = actingSchoolId === school._id;
                return (
                  <Card
                    key={school._id}
                    className={`rounded-3xl bg-white/95 shadow-sm transition-all ${
                      isSelected
                        ? 'border-violet-400 ring-2 ring-violet-200'
                        : 'border-slate-200/90 hover:border-violet-300'
                    }`}
                  >
                    <CardContent className="space-y-3 p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-base font-bold text-slate-900">
                              {school.name}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                school.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                                  : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                              }`}
                            >
                              {school.status}
                            </span>
                            {isSelected && (
                              <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-semibold text-violet-800 ring-1 ring-violet-300">
                                Monitoring
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {school.country || 'India'} &middot; {school.schoolType || 'Public'} &middot; Grades {school.gradeRange || 'K-12'} &middot;{' '}
                            {Number(school.userCount ?? 0).toLocaleString('en-IN')} staff
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void handleToggleSchoolStatus(school)}
                          className="h-8 px-3 text-xs font-semibold"
                        >
                          {school.status === 'Active' ? 'Suspend' : 'Activate'}
                        </Button>
                        <Button
                          type="button"
                          onClick={() => handleSelectMonitoredSchool(isSelected ? null : school._id)}
                          className={`h-8 px-3 text-xs font-semibold text-white ${
                            isSelected
                              ? 'bg-violet-700 hover:bg-violet-800'
                              : 'bg-emerald-700 hover:bg-emerald-800'
                          }`}
                        >
                          {isSelected ? 'Stop Monitoring' : 'Monitor School'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SCHOOL ONBOARDING REQUESTS */}
      {isSuperAdmin && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <Building2
                  className="h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <h2 className="break-words text-base font-bold text-slate-900 sm:text-lg">
                  School Onboarding Requests
                </h2>
              </div>
              <p className="break-words text-xs text-slate-600 sm:text-sm">
                Review incoming school setup requests, approve them to create an
                Administrator login, or resend setup codes.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-900">
                {onboardingRequests.length.toLocaleString('en-IN')} requests
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={loadingOnboarding}
                onClick={() => void loadOnboardingRequests()}
                className="h-8 gap-1.5 px-3 text-xs font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingOnboarding ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </div>
          </div>

          {onboardingNotice && (
            <div
              role="status"
              className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
                onboardingNotice.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2">
                {onboardingNotice.kind === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                )}
                <span className="break-words">{onboardingNotice.text}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss onboarding notice"
                onClick={() => setOnboardingNotice(null)}
                className="rounded p-0.5 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {loadingOnboarding ? (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
              <span>Loading onboarding requests...</span>
            </div>
          ) : onboardingError ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700"
            >
              {onboardingError}
            </div>
          ) : onboardingRequests.length === 0 ? (
            <Card className="rounded-3xl border-dashed border-slate-300 bg-white/80">
              <CardContent className="p-6 text-center text-xs text-slate-500 sm:text-sm">
                No school onboarding requests yet. New submissions from{' '}
                <span className="font-mono text-slate-700">/onboarding</span>{' '}
                will appear here.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {onboardingRequests.map((req) => {
                const isBusy = actingOnboardingId === req._id;
                const badgeClass =
                  ONBOARDING_STATUS_BADGES[req.status] ??
                  'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
                const rowErr = onboardingRowError[req._id];

                return (
                  <Card
                    key={req._id}
                    className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm transition-all duration-200 hover:border-emerald-300 hover:shadow-md"
                  >
                    <CardContent className="space-y-3.5 p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-base font-bold text-slate-900">
                              {req.schoolName}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeClass}`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <p className="break-words text-xs font-medium text-slate-700">
                            {req.contactName} &middot;{' '}
                            <span className="break-all text-slate-500">
                              {req.email}
                            </span>
                            {req.phone ? ` · ${req.phone}` : ''}
                          </p>
                        </div>

                        {req.createdAt && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            {new Date(req.createdAt).toLocaleDateString('en-IN')}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">
                          {req.country}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">
                          {req.schoolType}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">
                          Grades {req.gradeRange}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium tabular-nums">
                          {Number(req.approxStudents).toLocaleString('en-IN')} students
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">
                          {req.mealsPerDay}
                        </span>
                      </div>

                      {Array.isArray(req.goals) && req.goals.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {req.goals.map((goal) => (
                            <span
                              key={goal}
                              className="rounded-full border border-emerald-200/70 bg-emerald-50/70 px-2 py-0.5 text-[10px] font-medium text-emerald-800"
                            >
                              {goal}
                            </span>
                          ))}
                        </div>
                      )}

                      {rowErr && (
                        <p
                          role="alert"
                          className="break-words rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                        >
                          {rowErr}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5">
                        {req.status === 'Approved' ? (
                          <>
                            <span className="text-[11px] text-slate-500">
                              {req.approvedAt
                                ? `Approved ${new Date(req.approvedAt).toLocaleString('en-IN')}`
                                : 'Administrator account provisioned'}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                disabled={isBusy}
                                onClick={() => handleResendOnboardingInvite(req._id)}
                                className="h-8 gap-1.5 border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                Resend Setup Invite
                              </Button>
                              {confirmDeleteOnboardingId === req._id ? (
                                <>
                                  <Button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteOnboardingRequest(req._id)}
                                    className="h-8 bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                                  >
                                    Delete?
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteOnboardingId(null)}
                                    className="h-8 px-2 text-xs"
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  disabled={isBusy}
                                  aria-label={`Delete onboarding request for ${req.schoolName}`}
                                  onClick={() => setConfirmDeleteOnboardingId(req._id)}
                                  className="h-8 border-rose-200 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <select
                              aria-label={`Update status for ${req.schoolName}`}
                              value={req.status}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleOnboardingStatusChange(
                                  req._id,
                                  e.target.value as EditableOnboardingStatus
                                )
                              }
                              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
                            >
                              {EDITABLE_ONBOARDING_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>

                            {req.status !== 'Rejected' &&
                              (confirmApproveId === req._id ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-medium text-slate-600">
                                    Create Admin?
                                  </span>
                                  <Button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleApproveOnboarding(req._id)}
                                    className="h-8 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                                  >
                                    {isBusy ? 'Approving...' : 'Confirm'}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isBusy}
                                    onClick={() => setConfirmApproveId(null)}
                                    className="h-8 px-2.5 text-xs"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmApproveId(req._id)}
                                  className="h-8 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                                >
                                  Approve &amp; Send Invite
                                </Button>
                              ))}
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* STAFF ACCOUNT MANAGEMENT */}
      {canManageUsers && (
      <>
      {/* STAFF ACCOUNT MANAGEMENT HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <h2 className="break-words text-base font-bold text-slate-900 sm:text-lg">
              Staff Accounts &amp; Roles
            </h2>
          </div>
          <p className="break-words text-xs text-slate-600 sm:text-sm">
            Create and manage real staff logins stored securely on the backend server.
          </p>
        </div>

        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-900">
          {users.length.toLocaleString('en-IN')} accounts
        </span>
      </div>

      {/* CREATE NEW STAFF USER */}
      <Card className="rounded-3xl border-emerald-200/80 bg-white/95 shadow-sm">
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">
              Add Staff Account
            </h3>
          </div>

          <form
            onSubmit={handleCreateUser}
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5 xl:items-end"
          >
            <div className="space-y-1.5">
              <label htmlFor="new-user-name" className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="new-user-name"
                type="text"
                required
                value={newUser.name}
                onChange={(e) => {
                  setNewUser((p) => ({ ...p, name: e.target.value }));
                  setCreateUserError('');
                  setCreateUserSuccess('');
                }}
                placeholder="Staff full name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-user-email" className="block text-xs font-semibold text-slate-700">
                Work Email
              </label>
              <input
                id="new-user-email"
                type="email"
                required
                value={newUser.email}
                onChange={(e) => {
                  setNewUser((p) => ({ ...p, email: e.target.value }));
                  setCreateUserError('');
                  setCreateUserSuccess('');
                }}
                placeholder="staff@school.edu"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-user-role" className="block text-xs font-semibold text-slate-700">
                Role
              </label>
              <select
                id="new-user-role"
                value={newUser.role}
                onChange={(e) =>
                  setNewUser((p) => ({ ...p, role: e.target.value as UserRole }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                {assignableRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-user-password" className="block text-xs font-semibold text-slate-700">
                Initial Password
              </label>
              <div className="relative">
                <input
                  id="new-user-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newUser.password}
                  onChange={(e) => {
                    setNewUser((p) => ({ ...p, password: e.target.value }));
                    setCreateUserError('');
                    setCreateUserSuccess('');
                  }}
                  placeholder="Min 10 characters"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-9 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={creatingUser}
              className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
            >
              {creatingUser ? 'Adding...' : 'Add User'}
            </Button>
          </form>

          {createUserError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {createUserError}
            </p>
          )}
          {createUserSuccess && (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {createUserSuccess}
            </p>
          )}
        </CardContent>
      </Card>

      {/* EXISTING STAFF ACCOUNTS */}
      {loadingUsers ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
          <span>Loading staff accounts...</span>
        </div>
      ) : usersError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700"
        >
          {usersError}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {users.map((u) => {
            const draft = drafts[u.id] ?? {
              name: u.name,
              role: u.role,
              isActive: u.isActive,
              newPassword: '',
            };
            const isSelf = u.id === currentUser?.id;
            const isLockedSuperAdmin = u.role === 'Super Admin' && !isSuperAdmin;
            const pwVisible = Boolean(visiblePasswords[u.id]);
            const rowError = userErrors[u.id];

            return (
              <Card
                key={u.id}
                className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm transition-all duration-200 hover:border-emerald-400 hover:shadow-md"
              >
                <CardContent className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-base font-bold text-slate-900">
                          {u.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                        {isSelf && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            You
                          </span>
                        )}
                        {typeof u.emailVerified === 'boolean' && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              u.emailVerified
                                ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200'
                                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                            }`}
                          >
                            {u.emailVerified ? 'Verified' : 'Unverified'}
                          </span>
                        )}
                      </div>
                      <p className="break-all text-xs text-slate-500">{u.email}</p>
                      <span className="inline-flex rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {ROLE_METADATA[draft.role]?.badgeText ?? draft.role}
                      </span>
                    </div>

                    <div className={`shrink-0 rounded-2xl p-2.5 ${ROLE_ACCENTS[draft.role]}`}>
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor={`user-name-${u.id}`} className="block text-xs font-semibold text-slate-700">
                        Full Name
                      </label>
                      <input
                        id={`user-name-${u.id}`}
                        type="text"
                        value={draft.name}
                        disabled={isLockedSuperAdmin}
                        onChange={(e) => handleDraftChange(u.id, 'name', e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50 disabled:text-slate-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label htmlFor={`user-role-${u.id}`} className="block text-xs font-semibold text-slate-700">
                          Role
                        </label>
                        <select
                          id={`user-role-${u.id}`}
                          value={draft.role}
                          disabled={isSelf || isLockedSuperAdmin}
                          onChange={(e) =>
                            handleDraftChange(u.id, 'role', e.target.value as UserRole)
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50 disabled:text-slate-500"
                        >
                          {(isLockedSuperAdmin ? USER_ROLES : assignableRoles).map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-slate-700">
                          Account Status
                        </span>
                        <label className="flex h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800">
                          <input
                            type="checkbox"
                            checked={draft.isActive}
                            disabled={isSelf || isLockedSuperAdmin}
                            onChange={(e) =>
                              handleDraftChange(u.id, 'isActive', e.target.checked)
                            }
                            className="h-4 w-4 accent-emerald-700"
                          />
                          <span>{draft.isActive ? 'Active' : 'Deactivated'}</span>
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor={`user-pw-${u.id}`} className="block text-xs font-semibold text-slate-700">
                        Reset Password (optional)
                      </label>
                      <div className="relative">
                        <input
                          id={`user-pw-${u.id}`}
                          type={pwVisible ? 'text' : 'password'}
                          autoComplete="new-password"
                          disabled={isLockedSuperAdmin}
                          value={draft.newPassword}
                          onChange={(e) =>
                            handleDraftChange(u.id, 'newPassword', e.target.value)
                          }
                          placeholder="Leave blank to keep current password"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50 disabled:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setVisiblePasswords((prev) => ({ ...prev, [u.id]: !pwVisible }))
                          }
                          aria-label={`${pwVisible ? 'Hide' : 'Show'} password for ${u.name}`}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          {pwVisible ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {rowError && (
                    <p
                      role="alert"
                      className="break-words rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                    >
                      {rowError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    {savedUserId === u.id ? (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Saved successfully
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {u.lastLoginAt
                          ? `Last login: ${new Date(u.lastLoginAt).toLocaleString('en-IN')}`
                          : 'Never signed in'}
                      </span>
                    )}

                    <Button
                      type="button"
                      onClick={() => handleSaveUser(u)}
                      disabled={savingUserId !== null || isLockedSuperAdmin}
                      className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
                    >
                      {savingUserId === u.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          Saving...
                        </span>
                      ) : (
                        'Save Changes'
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      </>
      )}
      {/* FOOTER INFORMATION */}
      <div className="rounded-2xl border border-slate-200/90 bg-slate-50/90 p-4">
        <div className="flex items-start gap-2.5">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <p className="break-words text-xs leading-5 text-slate-600">
            Sample records are sent to your configured backend API. Loading sample data does not delete existing records. Check each module after loading to confirm the records were saved successfully.
          </p>
        </div>
      </div>

      {/* SAMPLE DATA CONFIRMATION DIALOG */}
      {confirmSeedOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!seeding) setConfirmSeedOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="seed-confirm-title"
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2
                id="seed-confirm-title"
                className="text-base font-bold text-slate-900"
              >
                Load Sample School Dataset?
              </h2>
              <p className="text-sm text-slate-600">
                This will create allergy-flagged students, low-stock and expiring inventory items, scheduled menus, a vendor, purchase orders, and food-waste logs in your database. Existing records will not be deleted.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <Button
                ref={cancelSeedBtnRef}
                type="button"
                variant="outline"
                onClick={() => setConfirmSeedOpen(false)}
                disabled={seeding}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={runSampleDataSeed}
                disabled={seeding}
                className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
              >
                Load Sample Data
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
