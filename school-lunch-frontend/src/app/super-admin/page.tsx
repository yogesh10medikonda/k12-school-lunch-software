'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  Building2,
  Globe,
  Users,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  Plus,
  X,
  LogOut,
  Search,
  ArrowUpRight,
  BarChart3,
  FileText,
  Settings,
  Eye,
  EyeOff,
  Inbox,
} from 'lucide-react';

import {
  apiClient,
  getActiveSchoolId,
  getActiveSchoolName,
  setActiveSchoolId,
} from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import {
  listOnboardingRequests,
  updateOnboardingStatus,
  approveOnboardingRequest,
  resendOnboardingInvite,
  type OnboardingRequestRecord,
  type OnboardingStatus,
  type EditableOnboardingStatus,
} from '@/features/onboarding/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

type SchoolRecord = {
  _id: string;
  name: string;
  slug?: string;
  country?: string;
  schoolType?: 'Public' | 'Private' | 'Charter' | 'Other';
  gradeRange?: 'K-5' | '6-8' | '9-12' | 'K-8' | 'K-12';
  approxStudents?: number;
  mealsPerDay?: string;
  status: 'Active' | 'Suspended';
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  onboardingRequestId?: string | null;
  userCount?: number;
  activeUserCount?: number;
  createdAt?: string;
};

type RequestFilter = 'All' | 'Pending' | 'Approved' | 'Rejected';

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

const EMPTY_CREATE_FORM = {
  name: '',
  country: 'India',
  schoolType: 'Private' as 'Public' | 'Private' | 'Charter' | 'Other',
  gradeRange: 'K-12' as 'K-5' | '6-8' | '9-12' | 'K-8' | 'K-12',
  approxStudents: '450',
  mealsPerDay: 'Breakfast and lunch' as
    | 'Lunch only'
    | 'Breakfast and lunch'
    | 'Breakfast, lunch and snacks',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  createAdmin: true,
  adminName: '',
  adminEmail: '',
  adminPassword: '',
};

export default function SuperAdminConsolePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { currentUser, isAuthenticated, isSuperAdmin, isReady, logout } = useRole();

  const [schools, setSchools] = React.useState<SchoolRecord[]>([]);
  const [loadingSchools, setLoadingSchools] = React.useState(false);
  const [schoolsError, setSchoolsError] = React.useState('');
  const [actingSchoolId, setActingSchoolId] = React.useState<string | null>(null);
  const [schoolSearch, setSchoolSearch] = React.useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = React.useState<'All' | 'Active' | 'Suspended'>('All');

  const [requests, setRequests] = React.useState<OnboardingRequestRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = React.useState(false);
  const [requestsError, setRequestsError] = React.useState('');
  const [requestFilter, setRequestFilter] = React.useState<RequestFilter>('All');
  const [confirmApproveId, setConfirmApproveId] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [actingRequestId, setActingRequestId] = React.useState<string | null>(null);
  const [requestRowError, setRequestRowError] = React.useState<Record<string, string>>({});

  const [notice, setNotice] = React.useState<{
    kind: 'success' | 'warning' | 'error';
    text: string;
    schoolToMonitor?: { id: string; name: string };
  } | null>(null);

  const [monitoredSchoolId, setMonitoredSchoolId] = React.useState('');
  const [monitoredSchoolName, setMonitoredSchoolName] = React.useState('');

  // Create School (+ optional Admin) modal
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [createForm, setCreateForm] = React.useState(EMPTY_CREATE_FORM);
  const [showAdminPw, setShowAdminPw] = React.useState(false);
  const [creatingSchool, setCreatingSchool] = React.useState(false);
  const [createError, setCreateError] = React.useState('');
  const [summarySchool, setSummarySchool] = React.useState<SchoolRecord | null>(null);

  React.useEffect(() => {
    const syncSchool = () => {
      setMonitoredSchoolId(getActiveSchoolId());
      setMonitoredSchoolName(getActiveSchoolName());
    };
    syncSchool();
    window.addEventListener('nk:school-changed', syncSchool);
    return () => window.removeEventListener('nk:school-changed', syncSchool);
  }, []);

  React.useEffect(() => {
    if (!isReady) return;
    if (!isAuthenticated) {
      router.replace('/super-admin/login');
    }
  }, [isReady, isAuthenticated, router]);

  const loadSchools = React.useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingSchools(true);
    setSchoolsError('');
    try {
      const res = await apiClient<SchoolRecord[]>('/schools');
      setSchools(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setSchoolsError(err instanceof Error ? err.message : 'Unable to load client schools.');
    } finally {
      setLoadingSchools(false);
    }
  }, [isSuperAdmin]);

  const loadRequests = React.useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingRequests(true);
    setRequestsError('');
    try {
      const res = await listOnboardingRequests();
      setRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setRequestsError(
        err instanceof Error ? err.message : 'Unable to load onboarding requests.'
      );
    } finally {
      setLoadingRequests(false);
    }
  }, [isSuperAdmin]);

  React.useEffect(() => {
    if (!isSuperAdmin) return;
    void loadSchools();
    void loadRequests();
  }, [isSuperAdmin, loadSchools, loadRequests]);

  const handleRefreshAll = () => {
    void loadSchools();
    void loadRequests();
  };

  const handleMonitorSchool = (schoolId: string, schoolName: string) => {
    setActiveSchoolId(schoolId, schoolName);
    queryClient.clear();
    router.push('/dashboard');
  };

  const handleStopMonitoring = () => {
    setActiveSchoolId(null);
    queryClient.clear();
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
      setNotice({
        kind: 'success',
        text: `${school.name} is now ${nextStatus}.`,
      });
    } catch (err) {
      setSchoolsError(err instanceof Error ? err.message : 'Could not update school status.');
    } finally {
      setActingSchoolId(null);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingSchool) return;

    const name = createForm.name.trim();
    const studentsNum = Number(createForm.approxStudents);
    if (name.length < 2) {
      setCreateError('School name must be at least 2 characters.');
      return;
    }
    if (!Number.isInteger(studentsNum) || studentsNum < 1 || studentsNum > 100000) {
      setCreateError('Approx. students must be a whole number between 1 and 100,000.');
      return;
    }

    const adminEmail = createForm.adminEmail.trim().toLowerCase();
    const adminName = (createForm.adminName || createForm.contactName).trim();
    if (createForm.createAdmin) {
      if (adminName.length < 2) {
        setCreateError('Administrator name must be at least 2 characters.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
        setCreateError('Enter a valid Administrator email address.');
        return;
      }
      if (createForm.adminPassword.length < 10) {
        setCreateError('Administrator password must be at least 10 characters.');
        return;
      }
    }

    setCreatingSchool(true);
    setCreateError('');
    try {
      const schoolPayload: Record<string, unknown> = {
        name,
        country: createForm.country.trim() || 'India',
        schoolType: createForm.schoolType,
        gradeRange: createForm.gradeRange,
        approxStudents: studentsNum,
        mealsPerDay: createForm.mealsPerDay,
      };
      if (createForm.contactName.trim()) {
        schoolPayload.contactName = createForm.contactName.trim();
      }
      const contactEmail = createForm.contactEmail.trim().toLowerCase();
      if (contactEmail) {
        schoolPayload.contactEmail = contactEmail;
      } else if (createForm.createAdmin && adminEmail) {
        schoolPayload.contactEmail = adminEmail;
      }
      if (createForm.contactPhone.trim()) {
        schoolPayload.contactPhone = createForm.contactPhone.trim();
      }

      const schoolRes = await apiClient<SchoolRecord>('/schools', {
        method: 'POST',
        body: JSON.stringify(schoolPayload),
      });
      const createdSchool = schoolRes.data;
      if (!createdSchool?._id) {
        throw new Error('Server did not return the created school ID.');
      }

      if (createForm.createAdmin) {
        try {
          await apiClient<unknown>('/auth/users', {
            method: 'POST',
            body: JSON.stringify({
              name: adminName,
              email: adminEmail,
              password: createForm.adminPassword,
              role: 'Administrator',
              schoolId: createdSchool._id,
            }),
          });
        } catch (userErr) {
          await loadSchools();
          setCreateError(
            `School "${createdSchool.name}" was created, but creating the Administrator failed: ${
              userErr instanceof Error ? userErr.message : 'Unknown error'
            }`
          );
          setCreatingSchool(false);
          return;
        }
      }

      await loadSchools();
      setShowCreateModal(false);
      setCreateForm(EMPTY_CREATE_FORM);
      setNotice({
        kind: 'success',
        text: createForm.createAdmin
          ? `Created "${createdSchool.name}" with Administrator login (${adminEmail}). They can sign in immediately at /login.`
          : `Created school workspace "${createdSchool.name}".`,
        schoolToMonitor: { id: createdSchool._id, name: createdSchool.name },
      });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create school.');
    } finally {
      setCreatingSchool(false);
    }
  };

  const handleRequestStatusChange = async (
    requestId: string,
    status: EditableOnboardingStatus
  ) => {
    setActingRequestId(requestId);
    setRequestRowError((prev) => ({ ...prev, [requestId]: '' }));
    try {
      const res = await updateOnboardingStatus(requestId, status);
      if (res.data) {
        setRequests((prev) => prev.map((r) => (r._id === requestId ? res.data : r)));
      }
    } catch (err) {
      setRequestRowError((prev) => ({
        ...prev,
        [requestId]: err instanceof Error ? err.message : 'Could not update status.',
      }));
    } finally {
      setActingRequestId(null);
    }
  };

  const handleApproveRequest = async (requestId: string) => {
    setActingRequestId(requestId);
    setRequestRowError((prev) => ({ ...prev, [requestId]: '' }));
    try {
      const res = await approveOnboardingRequest(requestId);
      setConfirmApproveId(null);
      if (res.data?.request) {
        setRequests((prev) =>
          prev.map((r) => (r._id === requestId ? res.data.request : r))
        );
      }
      await loadSchools();
      setNotice({
        kind: res.data?.emailSent ? 'success' : 'warning',
        text:
          res.data?.emailNote ||
          res.message ||
          'School created and Administrator invite processed.',
      });
    } catch (err) {
      setRequestRowError((prev) => ({
        ...prev,
        [requestId]: err instanceof Error ? err.message : 'Could not approve request.',
      }));
    } finally {
      setActingRequestId(null);
    }
  };

  const handleResendInvite = async (requestId: string) => {
    setActingRequestId(requestId);
    setRequestRowError((prev) => ({ ...prev, [requestId]: '' }));
    try {
      const res = await resendOnboardingInvite(requestId);
      setNotice({
        kind: res.data?.emailSent ? 'success' : 'warning',
        text: res.data?.emailNote || res.message || 'Setup invite sent.',
      });
    } catch (err) {
      setRequestRowError((prev) => ({
        ...prev,
        [requestId]: err instanceof Error ? err.message : 'Could not resend setup invite.',
      }));
    } finally {
      setActingRequestId(null);
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    setActingRequestId(requestId);
    setRequestRowError((prev) => ({ ...prev, [requestId]: '' }));
    try {
      await apiClient<unknown>(`/onboarding/requests/${requestId}`, {
        method: 'DELETE',
      });
      setConfirmDeleteId(null);
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
      setNotice({ kind: 'success', text: 'Onboarding request deleted.' });
    } catch (err) {
      setRequestRowError((prev) => ({
        ...prev,
        [requestId]: err instanceof Error ? err.message : 'Could not delete request.',
      }));
    } finally {
      setActingRequestId(null);
    }
  };

  const handleSignOut = () => {
    logout();
    router.replace('/super-admin/login');
  };

  const filteredSchools = React.useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return schools.filter((s) => {
      if (schoolStatusFilter !== 'All' && s.status !== schoolStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.contactEmail || '').toLowerCase().includes(q) ||
        (s.country || '').toLowerCase().includes(q)
      );
    });
  }, [schools, schoolSearch, schoolStatusFilter]);

  const filteredRequests = React.useMemo(() => {
    return requests.filter((r) => {
      if (requestFilter === 'All') return true;
      if (requestFilter === 'Pending') {
        return r.status === 'New' || r.status === 'Contacted';
      }
      return r.status === requestFilter;
    });
  }, [requests, requestFilter]);

  const activeSchoolsCount = schools.filter((s) => s.status === 'Active').length;
  const suspendedSchoolsCount = schools.filter((s) => s.status === 'Suspended').length;
  const pendingRequestsCount = requests.filter(
    (r) => r.status === 'New' || r.status === 'Contacted'
  ).length;
  const totalStaffCount = schools.reduce((sum, s) => sum + Number(s.userCount ?? 0), 0);

  if (!isReady || !isAuthenticated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-950 text-slate-200">
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900 px-5 py-3 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden="true" />
          <span>{isReady ? 'Redirecting to Super Admin login...' : 'Loading console...'}</span>
        </div>
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-950 p-4 text-slate-100">
        <div className="max-w-md space-y-4 rounded-3xl border border-white/15 bg-slate-900 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/30">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold">Platform Owner Access Only</h1>
          <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            You are signed in as <strong>{currentUser?.role}</strong>. Only a{' '}
            <strong>Super Admin</strong> can access the multi-school console.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Link
              href="/dashboard"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Back to School Dashboard
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f4f5f9] text-slate-900">
      {/* Standalone Platform Owner Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-gradient-to-r from-slate-950 via-slate-900 to-violet-950 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400 to-fuchsia-500 text-slate-950 shadow-lg">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight sm:text-base">
                NutriKitchen OS · Super Admin Console
              </div>
              <div className="truncate text-[11px] text-violet-300">
                {currentUser?.email} · All Client Schools
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/cms"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/20"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              CMS
            </Link>
            <Link
              href="/reports/admin-analytics"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/20"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Analytics
            </Link>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/20"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Account
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        {/* Active monitoring state bar */}
        {monitoredSchoolId && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-300 bg-violet-50 px-4 py-3 text-xs text-violet-950 shadow-sm">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
              <span>
                Active monitoring filter:{' '}
                <strong>{monitoredSchoolName || monitoredSchoolId}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => router.push('/dashboard')}
                className="h-8 gap-1 bg-violet-700 px-3 text-xs font-semibold text-white hover:bg-violet-800"
              >
                Open Dashboard
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleStopMonitoring}
                className="h-8 border-violet-300 bg-white px-3 text-xs font-semibold text-violet-800 hover:bg-violet-100"
              >
                Clear Filter
              </Button>
            </div>
          </div>
        )}

        {/* Global action feedback */}
        {notice && (
          <div
            role={notice.kind === 'error' ? 'alert' : 'status'}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              notice.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : notice.kind === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {notice.kind === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              )}
              <span className="break-words">{notice.text}</span>
            </div>
            <div className="flex items-center gap-2">
              {notice.schoolToMonitor && (
                <Button
                  type="button"
                  onClick={() =>
                    handleMonitorSchool(
                      notice.schoolToMonitor!.id,
                      notice.schoolToMonitor!.name
                    )
                  }
                  className="h-7 gap-1 bg-emerald-700 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                >
                  Monitor Now
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </Button>
              )}
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setNotice(null)}
                className="rounded p-0.5 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Top KPI Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">Client Schools</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                  {schools.length.toLocaleString('en-IN')}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {activeSchoolsCount} active · {suspendedSchoolsCount} suspended
                </p>
              </div>
              <div className="rounded-2xl bg-violet-50 p-3 text-violet-700 ring-1 ring-violet-200/80">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">Pending Requests</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                  {pendingRequestsCount.toLocaleString('en-IN')}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  New &amp; contacted awaiting approval
                </p>
              </div>
              <div className="rounded-2xl bg-sky-50 p-3 text-sky-700 ring-1 ring-sky-200/80">
                <Inbox className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Requests</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                  {requests.length.toLocaleString('en-IN')}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {requests.filter((r) => r.status === 'Approved').length} approved
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700 ring-1 ring-emerald-200/80">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200/90 bg-white shadow-sm">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">School Staff Users</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                  {totalStaffCount.toLocaleString('en-IN')}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Across all tenant workspaces
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-3 text-amber-700 ring-1 ring-amber-200/80">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* CLIENT SCHOOLS SECTION */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Client Schools &amp; Monitoring</h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                Create a client or demo school workspace, suspend/activate tenants, or jump into any school&apos;s dashboard.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={loadingSchools || loadingRequests}
                onClick={handleRefreshAll}
                className="h-9 gap-1.5 px-3 text-xs font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingSchools || loadingRequests ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setCreateError('');
                  setShowCreateModal(true);
                }}
                className="h-9 gap-1.5 bg-violet-700 px-4 text-xs font-semibold text-white hover:bg-violet-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create School / Demo
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="Search schools by name, email, country..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(['All', 'Active', 'Suspended'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setSchoolStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    schoolStatusFilter === status
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {status}
                </button>
              ))}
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
              <span>Loading client schools...</span>
            </div>
          ) : filteredSchools.length === 0 ? (
            <Card className="rounded-3xl border-dashed border-slate-300 bg-white">
              <CardContent className="p-8 text-center text-xs text-slate-500 sm:text-sm">
                No schools match your filter. Click <strong>Create School / Demo</strong> or approve an onboarding request below.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredSchools.map((school) => {
                const isSelected = monitoredSchoolId === school._id;
                const isBusy = actingSchoolId === school._id;
                return (
                  <Card
                    key={school._id}
                    className={`rounded-3xl bg-white shadow-sm transition-all ${
                      isSelected
                        ? 'border-violet-400 ring-2 ring-violet-200'
                        : 'border-slate-200/90 hover:border-violet-300'
                    }`}
                  >
                    <CardContent className="space-y-3.5 p-5">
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
                            {school.country || 'India'} · {school.schoolType || 'Public'} · Grades{' '}
                            {school.gradeRange || 'K-12'} ·{' '}
                            {Number(school.approxStudents ?? 0).toLocaleString('en-IN')} students
                          </p>
                          {(school.contactName || school.contactEmail) && (
                            <p className="break-all text-xs text-slate-600">
                              {school.contactName}
                              {school.contactName && school.contactEmail ? ' · ' : ''}
                              {school.contactEmail}
                            </p>
                          )}
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-slate-700">
                          {Number(school.activeUserCount ?? school.userCount ?? 0)} /{' '}
                          {Number(school.userCount ?? 0)} active staff
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <span className="text-[11px] text-slate-400">
                          {school.createdAt
                            ? `Added ${new Date(school.createdAt).toLocaleDateString('en-IN')}`
                            : ''}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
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
                            onClick={() => setSummarySchool(school)}
                            className="h-8 gap-1 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Monitor School
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* ONBOARDING REQUESTS SECTION */}
        <section className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">School Onboarding Requests</h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                Accept new schools from <span className="font-mono">/onboarding</span>, create their Administrator login, and send or resend setup codes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRequestFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    requestFilter === tab
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {requestsError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700"
            >
              {requestsError}
            </div>
          )}

          {loadingRequests ? (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
              <span>Loading onboarding requests...</span>
            </div>
          ) : filteredRequests.length === 0 ? (
            <Card className="rounded-3xl border-dashed border-slate-300 bg-white">
              <CardContent className="p-8 text-center text-xs text-slate-500 sm:text-sm">
                No onboarding requests in this view.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredRequests.map((req) => {
                const isBusy = actingRequestId === req._id;
                const badgeClass =
                  ONBOARDING_STATUS_BADGES[req.status] ??
                  'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
                const rowErr = requestRowError[req._id];
                const linkedSchool =
                  req.status === 'Approved'
                    ? schools.find(
                        (s) =>
                          s.onboardingRequestId === req._id ||
                          (s.contactEmail &&
                            s.contactEmail.toLowerCase() === req.email.toLowerCase())
                      )
                    : undefined;

                return (
                  <Card
                    key={req._id}
                    className="rounded-3xl border-slate-200/90 bg-white shadow-sm transition-all hover:border-emerald-300"
                  >
                    <CardContent className="space-y-3.5 p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-base font-bold text-slate-900">
                              {req.schoolName}
                            </h3>
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
                              {req.status}
                            </span>
                          </div>
                          <p className="break-words text-xs font-medium text-slate-700">
                            {req.contactName} ·{' '}
                            <span className="break-all text-slate-500">{req.email}</span>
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
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">{req.country}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">{req.schoolType}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">Grades {req.gradeRange}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium tabular-nums">
                          {Number(req.approxStudents).toLocaleString('en-IN')} students
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">{req.mealsPerDay}</span>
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
                                : 'Workspace provisioned'}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {linkedSchool && (
                                <Button
                                  type="button"
                                  onClick={() =>
                                    handleMonitorSchool(linkedSchool._id, linkedSchool.name)
                                  }
                                  className="h-8 gap-1 bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  Monitor
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                disabled={isBusy}
                                onClick={() => void handleResendInvite(req._id)}
                                className="h-8 gap-1.5 border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                Resend Invite
                              </Button>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label={`Update status for ${req.schoolName}`}
                                value={req.status}
                                disabled={isBusy}
                                onChange={(e) =>
                                  void handleRequestStatusChange(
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

                              {confirmDeleteId === req._id ? (
                                <>
                                  <Button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteRequest(req._id)}
                                    className="h-8 bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                                  >
                                    Delete?
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteId(null)}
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
                                  onClick={() => setConfirmDeleteId(req._id)}
                                  className="h-8 border-rose-200 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                              )}
                            </div>

                            {req.status !== 'Rejected' &&
                              (confirmApproveId === req._id ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-medium text-slate-600">
                                    Create Admin?
                                  </span>
                                  <Button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleApproveRequest(req._id)}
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
      </main>

      {/* SCHOOL SUMMARY MODAL (SUMMARY FIRST -> FULL WORKSPACE) */}
      {summarySchool && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setSummarySchool(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="summary-school-title"
            className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="summary-school-title" className="break-words text-lg font-bold text-slate-900">
                    {summarySchool.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      summarySchool.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                        : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                    }`}
                  >
                    {summarySchool.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Quick school snapshot — open the full workspace below to inspect menus, inventory, waste, and POs.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close summary"
                onClick={() => setSummarySchool(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">Approx. Students</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                  {Number(summarySchool.approxStudents ?? 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">Active Staff</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                  {Number(summarySchool.activeUserCount ?? summarySchool.userCount ?? 0)} /{' '}
                  {Number(summarySchool.userCount ?? 0)}
                </p>
              </div>
              <div className="col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:col-span-1">
                <p className="text-[11px] font-medium text-slate-500">Grade Range</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {summarySchool.gradeRange || 'K-12'}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-slate-200/90 bg-white p-4 text-xs text-slate-700">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium text-slate-500">Type &amp; Country</span>
                <span className="font-semibold">
                  {summarySchool.schoolType || 'Public'} · {summarySchool.country || 'India'}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium text-slate-500">Meals Per Day</span>
                <span className="font-semibold">{summarySchool.mealsPerDay || '—'}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium text-slate-500">Primary Contact</span>
                <span className="break-all font-semibold">
                  {summarySchool.contactName || '—'}
                  {summarySchool.contactEmail ? ` (${summarySchool.contactEmail})` : ''}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium text-slate-500">Created</span>
                <span className="font-semibold">
                  {summarySchool.createdAt
                    ? new Date(summarySchool.createdAt).toLocaleDateString('en-IN')
                    : '—'}
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={actingSchoolId === summarySchool._id}
                onClick={async () => {
                  const target = summarySchool;
                  await handleToggleSchoolStatus(target);
                  setSummarySchool((prev) =>
                    prev && prev._id === target._id
                      ? { ...prev, status: prev.status === 'Active' ? 'Suspended' : 'Active' }
                      : prev
                  );
                }}
                className="text-xs font-semibold"
              >
                {summarySchool.status === 'Active' ? 'Suspend School' : 'Activate School'}
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSummarySchool(null)}
                  className="text-xs"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const target = summarySchool;
                    setSummarySchool(null);
                    handleMonitorSchool(target._id, target.name);
                  }}
                  className="gap-1.5 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <span>Open Full School Workspace</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE SCHOOL / DEMO MODAL */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!creatingSchool) setShowCreateModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-school-title"
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="create-school-title" className="text-lg font-bold text-slate-900">
                  Create School Workspace
                </h2>
                <p className="text-xs text-slate-500">
                  Spin up a new client school or mentor demo school (e.g. demo@nutrikitchen.cv).
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  if (!creatingSchool) setShowCreateModal(false);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateSchool} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="cs-name" className="block text-xs font-semibold text-slate-700">
                    School Name *
                  </label>
                  <input
                    id="cs-name"
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="NutriKitchen Demo School"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="cs-country" className="block text-xs font-semibold text-slate-700">
                    Country
                  </label>
                  <input
                    id="cs-country"
                    type="text"
                    value={createForm.country}
                    onChange={(e) => setCreateForm((p) => ({ ...p, country: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="cs-students" className="block text-xs font-semibold text-slate-700">
                    Approx. Students
                  </label>
                  <input
                    id="cs-students"
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={createForm.approxStudents}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, approxStudents: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="cs-type" className="block text-xs font-semibold text-slate-700">
                    School Type
                  </label>
                  <select
                    id="cs-type"
                    value={createForm.schoolType}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        schoolType: e.target.value as 'Public' | 'Private' | 'Charter' | 'Other',
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  >
                    <option value="Public">Public</option>
                    <option value="Private">Private</option>
                    <option value="Charter">Charter</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="cs-grades" className="block text-xs font-semibold text-slate-700">
                    Grade Range
                  </label>
                  <select
                    id="cs-grades"
                    value={createForm.gradeRange}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        gradeRange: e.target.value as 'K-5' | '6-8' | '9-12' | 'K-8' | 'K-12',
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  >
                    <option value="K-5">K-5</option>
                    <option value="6-8">6-8</option>
                    <option value="9-12">9-12</option>
                    <option value="K-8">K-8</option>
                    <option value="K-12">K-12</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="cs-meals" className="block text-xs font-semibold text-slate-700">
                    Meals Per Day
                  </label>
                  <select
                    id="cs-meals"
                    value={createForm.mealsPerDay}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        mealsPerDay: e.target.value as
                          | 'Lunch only'
                          | 'Breakfast and lunch'
                          | 'Breakfast, lunch and snacks',
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                  >
                    <option value="Lunch only">Lunch only</option>
                    <option value="Breakfast and lunch">Breakfast and lunch</option>
                    <option value="Breakfast, lunch and snacks">
                      Breakfast, lunch and snacks
                    </option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-emerald-950">
                  <input
                    type="checkbox"
                    checked={createForm.createAdmin}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, createAdmin: e.target.checked }))
                    }
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>Also create School Administrator login (ready immediately, no OTP needed)</span>
                </label>

                {createForm.createAdmin && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor="cs-admin-name" className="block text-xs font-semibold text-slate-700">
                        Admin Name *
                      </label>
                      <input
                        id="cs-admin-name"
                        type="text"
                        required
                        value={createForm.adminName}
                        onChange={(e) =>
                          setCreateForm((p) => ({ ...p, adminName: e.target.value }))
                        }
                        placeholder="Demo School Admin"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="cs-admin-email" className="block text-xs font-semibold text-slate-700">
                        Admin Email *
                      </label>
                      <input
                        id="cs-admin-email"
                        type="email"
                        required
                        value={createForm.adminEmail}
                        onChange={(e) =>
                          setCreateForm((p) => ({ ...p, adminEmail: e.target.value }))
                        }
                        placeholder="demo@nutrikitchen.cv"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label htmlFor="cs-admin-pw" className="block text-xs font-semibold text-slate-700">
                        Password (min 10 characters) *
                      </label>
                      <div className="relative">
                        <input
                          id="cs-admin-pw"
                          type={showAdminPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={10}
                          value={createForm.adminPassword}
                          onChange={(e) =>
                            setCreateForm((p) => ({ ...p, adminPassword: e.target.value }))
                          }
                          placeholder="Choose a strong demo password"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 pr-10 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPw((v) => !v)}
                          aria-label={showAdminPw ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                        >
                          {showAdminPw ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {createError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {createError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={creatingSchool}
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={creatingSchool}
                  className="bg-violet-700 font-semibold text-white hover:bg-violet-800"
                >
                  {creatingSchool ? 'Creating...' : 'Create School'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}