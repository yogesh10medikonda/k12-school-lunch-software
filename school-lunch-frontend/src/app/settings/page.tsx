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
  X,
} from 'lucide-react';

import { useRole, UserRole } from '@/lib/auth/roles';
import { logProductEvent } from '@/lib/analytics';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const STAFF_ROLES: UserRole[] = [
  'Administrator',
  'Nutritionist',
  'Inventory Manager',
  'Kitchen Staff',
];

const ROLE_ACCENTS: Record<UserRole, string> = {
  Administrator:
    'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
  Nutritionist:
    'text-teal-700 bg-gradient-to-br from-teal-50 to-cyan-100/80 ring-1 ring-teal-200/70',
  'Inventory Manager':
    'text-sky-700 bg-gradient-to-br from-sky-50 to-indigo-100/70 ring-1 ring-sky-200/70',
  'Kitchen Staff':
    'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
};

type StaffDraft = {
  name: string;
  email: string;
  pin: string;
};

type SeedResult = {
  resource: string;
  success: boolean;
  message?: string;
};

function toSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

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
  const { usersByRole, updateStaffAccount, currentUser } = useRole();

  const [savedRole, setSavedRole] = React.useState<UserRole | null>(null);
  const [savingRole, setSavingRole] = React.useState<UserRole | null>(null);
  const [roleErrors, setRoleErrors] = React.useState<Partial<Record<UserRole, string>>>({});
  const [visiblePins, setVisiblePins] = React.useState<Partial<Record<UserRole, boolean>>>({});
  const dirtyRolesRef = React.useRef<Set<UserRole>>(new Set());

  const [drafts, setDrafts] = React.useState<Record<UserRole, StaffDraft>>({
    Administrator: { name: '', email: '', pin: '' },
    Nutritionist: { name: '', email: '', pin: '' },
    'Inventory Manager': { name: '', email: '', pin: '' },
    'Kitchen Staff': { name: '', email: '', pin: '' },
  });

  const [confirmSeedOpen, setConfirmSeedOpen] = React.useState(false);
  const cancelSeedBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const [seeding, setSeeding] = React.useState(false);
  const [seedDone, setSeedDone] = React.useState(false);
  const [seedResults, setSeedResults] = React.useState<SeedResult[]>([]);
  const [seedError, setSeedError] = React.useState('');

  // Sync only roles that do not have unsaved local edits
  React.useEffect(() => {
    if (!usersByRole) return;

    setDrafts((previous) => {
      const updated = { ...previous };

      STAFF_ROLES.forEach((role) => {
        if (dirtyRolesRef.current.has(role)) return;

        const profile = usersByRole[role] as
          | {
              name?: string;
              email?: string;
              pin?: string;
            }
          | undefined;

        if (profile) {
          updated[role] = {
            name: profile.name ?? '',
            email: profile.email ?? '',
            pin: profile.pin ?? '',
          };
        }
      });

      return updated;
    });
  }, [usersByRole]);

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

  const handleDraftChange = (
    role: UserRole,
    field: keyof StaffDraft,
    value: string
  ) => {
    dirtyRolesRef.current.add(role);

    setDrafts((previous) => ({
      ...previous,
      [role]: {
        ...previous[role],
        [field]: value,
      },
    }));

    if (savedRole === role) setSavedRole(null);
    if (roleErrors[role]) {
      setRoleErrors((prev) => ({ ...prev, [role]: undefined }));
    }
  };

  const handleSaveRole = async (role: UserRole) => {
    const draft = drafts[role];
    const trimmedName = draft.name.trim();
    const trimmedEmail = draft.email.trim();
    const trimmedPin = draft.pin.trim();

    if (!trimmedName) {
      setRoleErrors((prev) => ({ ...prev, [role]: 'Staff name is required.' }));
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setRoleErrors((prev) => ({ ...prev, [role]: 'Enter a valid email address.' }));
      return;
    }
    if (trimmedPin && trimmedPin.length < 4) {
      setRoleErrors((prev) => ({ ...prev, [role]: 'PIN must be at least 4 digits.' }));
      return;
    }

    try {
      setSavingRole(role);
      setSavedRole(null);
      setRoleErrors((prev) => ({ ...prev, [role]: undefined }));

      const cleanDraft: StaffDraft = {
        name: trimmedName,
        email: trimmedEmail,
        pin: trimmedPin,
      };

      await updateStaffAccount(role, cleanDraft);
      dirtyRolesRef.current.delete(role);
      setDrafts((prev) => ({ ...prev, [role]: cleanDraft }));
      setSavedRole(role);
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? error.message
          : `Could not save ${role}. Please try again.`;
      setRoleErrors((prev) => ({ ...prev, [role]: msg }));
    } finally {
      setSavingRole(null);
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
      const { apiClient } = await import('@/lib/api/client');

      const today = new Date();
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
      const inFourDays = new Date(today.getTime() + 4 * 24 * 60 * 60 * 1000);
      const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
      const poPrefix = makePoPrefix();

      const allergyStudents = [
        {
          name: 'Kavya Menon',
          studentId: 'STU-1031',
          grade: '6',
          class: 'A',
          mealEligibility: 'free',
          mealPlan: 'Free',
          allergy: 'Peanuts',
          allergies: ['Peanuts'],
          dietaryRestrictions: 'Vegetarian',
          status: 'Active',
        },
        {
          name: 'Arjun Patel',
          studentId: 'STU-1032',
          grade: '7',
          class: 'B',
          mealEligibility: 'reduced',
          mealPlan: 'Reduced',
          allergy: 'Lactose',
          allergies: ['Lactose'],
          dietaryRestrictions: 'Dairy-free',
          status: 'Active',
        },
        {
          name: 'Meera Krishnan',
          studentId: 'STU-1033',
          grade: '8',
          class: 'A',
          mealEligibility: 'paid',
          mealPlan: 'Paid',
          allergy: 'Tree nuts',
          allergies: ['Tree nuts'],
          dietaryRestrictions: 'Vegetarian',
          status: 'Active',
        },
      ];

      const inventory = [
        {
          name: 'Fresh Paneer Cubes',
          category: 'Dairy',
          unit: 'g',
          quantity: 2500,
          minQuantity: 1000,
          reorderLevel: 1000,
          unitCost: 0.38,
          expiryDate: formatLocalDate(tomorrow),
        },
        {
          name: 'Toned Milk',
          category: 'Dairy',
          unit: 'ml',
          quantity: 1500,
          minQuantity: 5000,
          reorderLevel: 5000,
          unitCost: 0.06,
          expiryDate: formatLocalDate(tomorrow),
        },
        {
          name: 'Organic Spinach',
          category: 'Vegetables',
          unit: 'g',
          quantity: 1200,
          minQuantity: 2500,
          reorderLevel: 2500,
          unitCost: 0.09,
          expiryDate: formatLocalDate(inFourDays),
        },
        {
          name: 'Toor Dal',
          category: 'Pulses',
          unit: 'g',
          quantity: 900,
          minQuantity: 3000,
          reorderLevel: 3000,
          unitCost: 0.16,
          expiryDate: formatLocalDate(nextMonth),
        },
        {
          name: 'Whole Wheat Atta',
          category: 'Grains',
          unit: 'g',
          quantity: 18000,
          minQuantity: 5000,
          reorderLevel: 5000,
          unitCost: 0.05,
          expiryDate: formatLocalDate(nextMonth),
        },
        {
          name: 'Basmati Rice',
          category: 'Grains',
          unit: 'g',
          quantity: 22000,
          minQuantity: 6000,
          reorderLevel: 6000,
          unitCost: 0.11,
          expiryDate: formatLocalDate(nextMonth),
        },
      ];

      const menus = [
        {
          date: formatLocalDate(today),
          mealType: 'Lunch',
          name: 'Paneer Pulao & Dal Tadka',
          title: 'Paneer Pulao & Dal Tadka',
          items: ['Paneer Pulao', 'Yellow Dal Tadka', 'Cucumber Raita'],
          servings: 240,
          plannedServings: 240,
          calories: 620,
          protein: 24,
          carbs: 78,
          fat: 18,
          status: 'Published',
        },
        {
          date: formatLocalDate(tomorrow),
          mealType: 'Lunch',
          name: 'Whole Wheat Roti & Palak Dal',
          title: 'Whole Wheat Roti & Palak Dal',
          items: ['Whole Wheat Roti', 'Spinach Dal', 'Steamed Rice'],
          servings: 250,
          plannedServings: 250,
          calories: 590,
          protein: 22,
          carbs: 82,
          fat: 15,
          status: 'Published',
        },
      ];

      const foodWasteLogs = [
        {
          date: formatLocalDate(today),
          mealType: 'Lunch',
          foodName: 'Vegetable Pulao',
          preparedQuantity: 240,
          servedQuantity: 232,
          wastedQuantity: 8,
          unit: 'servings',
          reason: 'Overproduction',
          estimatedCost: 320,
        },
        {
          date: formatLocalDate(today),
          mealType: 'Breakfast',
          foodName: 'Idli Sambar',
          preparedQuantity: 180,
          servedQuantity: 175,
          wastedQuantity: 5,
          unit: 'servings',
          reason: 'Plate waste',
          estimatedCost: 150,
        },
      ];

      // Create vendor first so Purchase Orders can reference vendorId
      let createdVendorId: string | undefined;
      let vendorSuccess = true;
      let vendorMsg = '';

      try {
        const vendorRes = await apiClient<{ _id?: string; id?: string }>('/vendors', {
          method: 'POST',
          body: JSON.stringify({
            name: 'FreshHarvest Agro Foods',
            contactPerson: 'Rajesh Kumar',
            email: 'orders@freshharvest.in',
            phone: '+91 98480 11223',
            category: 'Produce & Grains',
            status: 'Active',
          }),
        });
        createdVendorId = vendorRes.data?._id ?? vendorRes.data?.id;
      } catch (err) {
        vendorSuccess = false;
        vendorMsg = err instanceof Error ? err.message : 'Vendor request failed';
      }

      const purchaseOrders = [
        {
          poNumber: `${poPrefix}-1`,
          vendor: createdVendorId ?? 'FreshHarvest Agro Foods',
          ...(createdVendorId ? { vendorId: createdVendorId } : {}),
          vendorName: 'FreshHarvest Agro Foods',
          orderDate: formatLocalDate(today),
          expectedDelivery: formatLocalDate(tomorrow),
          status: 'Pending',
          items: [
            {
              name: 'Toned Milk',
              quantity: 10000,
              unit: 'ml',
              unitPrice: 0.06,
              totalPrice: 600,
            },
            {
              name: 'Toor Dal',
              quantity: 5000,
              unit: 'g',
              unitPrice: 0.16,
              totalPrice: 800,
            },
          ],
          totalAmount: 1400,
          totalCost: 1400,
        },
        {
          poNumber: `${poPrefix}-2`,
          vendor: createdVendorId ?? 'FreshHarvest Agro Foods',
          ...(createdVendorId ? { vendorId: createdVendorId } : {}),
          vendorName: 'FreshHarvest Agro Foods',
          orderDate: formatLocalDate(today),
          expectedDelivery: formatLocalDate(inFourDays),
          status: 'In Transit',
          items: [
            {
              name: 'Organic Spinach',
              quantity: 4000,
              unit: 'g',
              unitPrice: 0.09,
              totalPrice: 360,
            },
            {
              name: 'Fresh Paneer Cubes',
              quantity: 3000,
              unit: 'g',
              unitPrice: 0.38,
              totalPrice: 1140,
            },
          ],
          totalAmount: 1500,
          totalCost: 1500,
        },
      ];

      const requests = [
        ...allergyStudents.map((student) => ({
          resource: `Allergy Student: ${student.name} (${student.allergy})`,
          run: () =>
            apiClient('/students', {
              method: 'POST',
              body: JSON.stringify(student),
            }),
        })),
        ...inventory.map((item) => ({
          resource: `Inventory: ${item.name}`,
          run: () =>
            apiClient('/inventory', {
              method: 'POST',
              body: JSON.stringify(item),
            }),
        })),
        ...menus.map((menu) => ({
          resource: `Menu: ${menu.name}`,
          run: () =>
            apiClient('/menus', {
              method: 'POST',
              body: JSON.stringify(menu),
            }),
        })),
        ...purchaseOrders.map((po) => ({
          resource: `Purchase Order: ${po.poNumber}`,
          run: () =>
            apiClient('/purchase-orders', {
              method: 'POST',
              body: JSON.stringify(po),
            }),
        })),
        ...foodWasteLogs.map((log) => ({
          resource: `Food Waste: ${log.foodName}`,
          run: () =>
            apiClient('/food-waste', {
              method: 'POST',
              body: JSON.stringify(log),
            }),
        })),
      ];

      const results = await Promise.all(
        requests.map(async (request) => {
          try {
            await request.run();
            return {
              resource: request.resource,
              success: true,
            } satisfies SeedResult;
          } catch (error) {
            return {
              resource: request.resource,
              success: false,
              message: error instanceof Error ? error.message : 'Request failed',
            } satisfies SeedResult;
          }
        })
      );

      const allResults: SeedResult[] = [
        {
          resource: 'Vendor: FreshHarvest Agro Foods',
          success: vendorSuccess,
          message: vendorMsg || undefined,
        },
        ...results,
      ];

      setSeedResults(allResults);

      const okCount = allResults.filter((r) => r.success).length;
      const allSucceeded = okCount === allResults.length;
      setSeedDone(allSucceeded);

      if (okCount > 0) {
        void logProductEvent('sample_data_loaded', {
          path: '/settings',
          meta: {
            created_count: okCount,
            total_count: allResults.length,
            all_succeeded: allSucceeded,
          },
        });
      }

      if (!allSucceeded) {
        setSeedError(
          `${okCount.toLocaleString('en-IN')} of ${allResults.length.toLocaleString('en-IN')} records were created.`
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
              Manage school staff accounts, roles, login PINs, and application sample data.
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

      {/* STAFF ROLE MANAGEMENT HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <h2 className="break-words text-base font-bold text-slate-900 sm:text-lg">
              Staff Accounts &amp; Permissions
            </h2>
          </div>
          <p className="break-words text-xs text-slate-600 sm:text-sm">
            Configure the login details and numeric PIN for each school staff role.
          </p>
        </div>

        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-900">
          {STAFF_ROLES.length.toLocaleString('en-IN')} roles
        </span>
      </div>

      {/* STAFF ROLE CARDS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {STAFF_ROLES.map((role) => {
          const roleSlug = toSlug(role);
          const profile = usersByRole?.[role] as
            | {
                name?: string;
                email?: string;
                pin?: string;
                badgeText?: string;
              }
            | undefined;
          const pinVisible = Boolean(visiblePins[role]);
          const roleError = roleErrors[role];

          return (
            <Card
              key={role}
              className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm transition-all duration-200 hover:border-emerald-400 hover:shadow-md motion-reduce:transition-none"
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h3 className="break-words text-base font-bold text-slate-900">
                      {role}
                    </h3>
                    <span className="inline-flex rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {profile?.badgeText ?? 'Staff account'}
                    </span>
                  </div>

                  <div className={`shrink-0 rounded-2xl p-2.5 ${ROLE_ACCENTS[role]}`}>
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>

                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`staff-name-${roleSlug}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Staff Name
                    </label>
                    <input
                      id={`staff-name-${roleSlug}`}
                      type="text"
                      value={drafts[role].name}
                      onChange={(event) =>
                        handleDraftChange(role, 'name', event.target.value)
                      }
                      placeholder="Enter staff name"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 motion-reduce:transition-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`staff-email-${roleSlug}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>
                    <input
                      id={`staff-email-${roleSlug}`}
                      type="email"
                      value={drafts[role].email}
                      onChange={(event) =>
                        handleDraftChange(role, 'email', event.target.value)
                      }
                      placeholder="Enter email address"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 motion-reduce:transition-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`staff-pin-${roleSlug}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Login PIN
                    </label>
                    <div className="relative">
                      <input
                        id={`staff-pin-${roleSlug}`}
                        type={pinVisible ? 'text' : 'password'}
                        inputMode="numeric"
                        autoComplete="new-password"
                        maxLength={6}
                        value={drafts[role].pin}
                        onChange={(event) =>
                          handleDraftChange(
                            role,
                            'pin',
                            event.target.value.replace(/\D/g, '')
                          )
                        }
                        placeholder="4–6 digit PIN"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 pr-10 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 motion-reduce:transition-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVisiblePins((prev) => ({ ...prev, [role]: !pinVisible }))
                        }
                        aria-label={`${pinVisible ? 'Hide' : 'Show'} PIN for ${role}`}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
                      >
                        {pinVisible ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {roleError && (
                  <p
                    role="alert"
                    className="break-words rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                  >
                    {roleError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  {savedRole === role ? (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Saved successfully
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {dirtyRolesRef.current.has(role)
                        ? 'Unsaved changes'
                        : 'Update account details'}
                    </span>
                  )}

                  <Button
                    type="button"
                    onClick={() => handleSaveRole(role)}
                    disabled={savingRole !== null}
                    className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    {savingRole === role ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                        Saving...
                      </span>
                    ) : (
                      'Save Role'
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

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
