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
} from 'lucide-react';

import { useRole, UserRole } from '@/lib/auth/roles';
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

export default function SettingsPage() {
  const { usersByRole, updateStaffAccount, currentUser } = useRole();

  const [savedRole, setSavedRole] = React.useState<UserRole | null>(null);
  const [savingRole, setSavingRole] = React.useState<UserRole | null>(null);

  const [drafts, setDrafts] = React.useState<Record<UserRole, StaffDraft>>({
    Administrator: { name: '', email: '', pin: '' },
    Nutritionist: { name: '', email: '', pin: '' },
    'Inventory Manager': { name: '', email: '', pin: '' },
    'Kitchen Staff': { name: '', email: '', pin: '' },
  });

  const [seeding, setSeeding] = React.useState(false);
  const [seedDone, setSeedDone] = React.useState(false);
  const [seedResults, setSeedResults] = React.useState<SeedResult[]>([]);
  const [seedError, setSeedError] = React.useState('');

  React.useEffect(() => {
    if (!usersByRole) return;

    setDrafts((previous) => {
      const updated = { ...previous };

      STAFF_ROLES.forEach((role) => {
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

  const handleDraftChange = (
    role: UserRole,
    field: keyof StaffDraft,
    value: string
  ) => {
    setDrafts((previous) => ({
      ...previous,
      [role]: {
        ...previous[role],
        [field]: value,
      },
    }));

    setSavedRole(null);
  };

  const handleSaveRole = async (role: UserRole) => {
    try {
      setSavingRole(role);
      setSavedRole(null);

      await updateStaffAccount(role, drafts[role]);

      setSavedRole(role);
    } catch (error) {
      console.error(`Could not save ${role}:`, error);
      alert(`Could not save ${role}. Please try again.`);
    } finally {
      setSavingRole(null);
    }
  };

  const handleLoadSampleData = async () => {
    if (seeding) return;

    const confirmed = window.confirm(
      'Load complete sample dataset (allergy students, inventory, menus, purchase orders & food-waste logs) into cloud database?'
    );

    if (!confirmed) return;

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

      const formatDate = (date: Date) => date.toISOString().slice(0, 10);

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
          expiryDate: formatDate(tomorrow),
        },
        {
          name: 'Toned Milk',
          category: 'Dairy',
          unit: 'ml',
          quantity: 1500,
          minQuantity: 5000,
          reorderLevel: 5000,
          unitCost: 0.06,
          expiryDate: formatDate(tomorrow),
        },
        {
          name: 'Organic Spinach',
          category: 'Vegetables',
          unit: 'g',
          quantity: 1200,
          minQuantity: 2500,
          reorderLevel: 2500,
          unitCost: 0.09,
          expiryDate: formatDate(inFourDays),
        },
        {
          name: 'Toor Dal',
          category: 'Pulses',
          unit: 'g',
          quantity: 900,
          minQuantity: 3000,
          reorderLevel: 3000,
          unitCost: 0.16,
          expiryDate: formatDate(nextMonth),
        },
        {
          name: 'Whole Wheat Atta',
          category: 'Grains',
          unit: 'g',
          quantity: 18000,
          minQuantity: 5000,
          reorderLevel: 5000,
          unitCost: 0.05,
          expiryDate: formatDate(nextMonth),
        },
        {
          name: 'Basmati Rice',
          category: 'Grains',
          unit: 'g',
          quantity: 22000,
          minQuantity: 6000,
          reorderLevel: 6000,
          unitCost: 0.11,
          expiryDate: formatDate(nextMonth),
        },
      ];

      const menus = [
        {
          date: formatDate(today),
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
          date: formatDate(tomorrow),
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
          date: formatDate(today),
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
          date: formatDate(today),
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

      // Create vendor first so Purchase Orders can reference vendorId if required
      let createdVendorId: string | undefined;
      let vendorSuccess = true;
      let vendorMsg = '';

      try {
        const vendorRes = await apiClient<{ _id?: string; id?: string }>(
          '/vendors',
          {
            method: 'POST',
            body: JSON.stringify({
              name: 'FreshHarvest Agro Foods',
              contactPerson: 'Rajesh Kumar',
              email: 'orders@freshharvest.in',
              phone: '+91 98480 11223',
              category: 'Produce & Grains',
              status: 'Active',
            }),
          }
        );
        createdVendorId = vendorRes.data?._id ?? vendorRes.data?.id;
      } catch (err) {
        vendorSuccess = false;
        vendorMsg = err instanceof Error ? err.message : 'Vendor request failed';
      }

      const purchaseOrders = [
        {
          poNumber: `PO-${Date.now().toString().slice(-4)}-1`,
          vendor: createdVendorId ?? 'FreshHarvest Agro Foods',
          vendorId: createdVendorId,
          vendorName: 'FreshHarvest Agro Foods',
          orderDate: formatDate(today),
          expectedDelivery: formatDate(tomorrow),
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
          poNumber: `PO-${Date.now().toString().slice(-4)}-2`,
          vendor: createdVendorId ?? 'FreshHarvest Agro Foods',
          vendorId: createdVendorId,
          vendorName: 'FreshHarvest Agro Foods',
          orderDate: formatDate(today),
          expectedDelivery: formatDate(inFourDays),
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
            console.error(`Failed to create ${request.resource}:`, error);

            return {
              resource: request.resource,
              success: false,
              message:
                error instanceof Error ? error.message : 'Request failed',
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

      const allSucceeded = allResults.every((result) => result.success);
      setSeedDone(allSucceeded);

      if (!allSucceeded) {
        setSeedError(
          `${allResults.filter((result) => result.success).length} of ${allResults.length} records were created.`
        );
      }
    } catch (error) {
      console.error('Sample data loading failed:', error);

      setSeedError(
        error instanceof Error
          ? error.message
          : 'Could not load sample data.'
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
            onClick={handleLoadSampleData}
            disabled={seeding}
            className="shrink-0 bg-emerald-700 font-semibold text-white shadow-sm hover:bg-emerald-800"
          >
            {seeding ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Populating...
              </span>
            ) : seedDone ? (
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Sample Data Loaded!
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
          className={`rounded-3xl shadow-sm ${
            seedDone
              ? 'border-emerald-200 bg-emerald-50/90'
              : 'border-amber-200 bg-amber-50/90'
          }`}
        >
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              {seedDone ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              )}

              <p className="break-words text-sm font-bold text-slate-900">
                {seedDone
                  ? 'All operational modules populated successfully!'
                  : 'Some sample records could not be created.'}
              </p>
            </div>

            {seedError && (
              <p className="break-words text-xs font-medium text-amber-800">
                {seedError}
              </p>
            )}

            {seedResults.length > 0 && (
              <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/80 p-3 text-xs">
                {seedResults.map((result) => (
                  <li
                    key={result.resource}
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
                      {!result.success && result.message
                        ? ` — ${result.message}`
                        : ''}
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

        <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold whitespace-nowrap text-emerald-900">
          {STAFF_ROLES.length} roles
        </span>
      </div>

      {/* STAFF ROLE CARDS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {STAFF_ROLES.map((role) => {
          const profile = usersByRole?.[role] as
            | {
                name?: string;
                email?: string;
                pin?: string;
                badgeText?: string;
              }
            | undefined;

          return (
            <Card
              key={role}
              className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm transition-all duration-200 hover:border-emerald-400 hover:shadow-md"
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
                      htmlFor={`name-${role}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Staff Name
                    </label>

                    <input
                      id={`name-${role}`}
                      type="text"
                      value={drafts[role].name}
                      onChange={(event) =>
                        handleDraftChange(role, 'name', event.target.value)
                      }
                      placeholder="Enter staff name"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`email-${role}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>

                    <input
                      id={`email-${role}`}
                      type="email"
                      value={drafts[role].email}
                      onChange={(event) =>
                        handleDraftChange(role, 'email', event.target.value)
                      }
                      placeholder="Enter email address"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`pin-${role}`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Login PIN
                    </label>

                    <input
                      id={`pin-${role}`}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={drafts[role].pin}
                      onChange={(event) =>
                        handleDraftChange(
                          role,
                          'pin',
                          event.target.value.replace(/\D/g, '')
                        )
                      }
                      placeholder="Enter login PIN"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  {savedRole === role ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Saved successfully
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Update account details
                    </span>
                  )}

                  <Button
                    type="button"
                    onClick={() => handleSaveRole(role)}
                    disabled={savingRole !== null}
                    className="bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
                  >
                    {savingRole === role ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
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
    </div>
  );
}
