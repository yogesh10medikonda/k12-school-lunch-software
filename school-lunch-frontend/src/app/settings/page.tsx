'use client';

import * as React from 'react';
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  Database,
  AlertTriangle,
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
      'Load sample students, vendor, inventory ingredients and food-waste records? Existing records will not be deleted.'
    );

    if (!confirmed) return;

    setSeeding(true);
    setSeedDone(false);
    setSeedError('');
    setSeedResults([]);

    try {
      const { apiClient } = await import('@/lib/api/client');

      const today = new Date();
      const tomorrow = new Date(
        today.getTime() + 24 * 60 * 60 * 1000
      );
      const nextMonth = new Date(
        today.getTime() + 30 * 24 * 60 * 60 * 1000
      );

      const formatDate = (date: Date) =>
        date.toISOString().slice(0, 10);

      const students = [
        {
          name: 'Aarav Sharma',
          studentId: 'STU-1001',
          grade: '5',
          class: 'A',
          mealPlan: 'Free',
          allergy: 'Peanuts',
          dietaryRestrictions: 'Vegetarian',
          status: 'Active',
        },
        {
          name: 'Diya Reddy',
          studentId: 'STU-1002',
          grade: '5',
          class: 'A',
          mealPlan: 'Paid',
          allergy: 'None',
          dietaryRestrictions: 'None',
          status: 'Active',
        },
        {
          name: 'Rohan Verma',
          studentId: 'STU-1003',
          grade: '7',
          class: 'B',
          mealPlan: 'Reduced',
          allergy: 'Lactose',
          dietaryRestrictions: 'Dairy-free',
          status: 'Active',
        },
        {
          name: 'Ananya Nair',
          studentId: 'STU-1004',
          grade: '8',
          class: 'C',
          mealPlan: 'Paid',
          allergy: 'Tree nuts',
          dietaryRestrictions: 'Vegetarian',
          status: 'Active',
        },
      ];

      const vendors = [
        {
          name: 'FreshHarvest Agro Foods',
          contactPerson: 'Rajesh Kumar',
          email: 'orders@freshharvest.in',
          phone: '+91 98480 11223',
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
          expiryDate: formatDate(tomorrow),
        },
        {
          name: 'Whole Wheat Atta',
          category: 'Grains',
          unit: 'g',
          quantity: 15000,
          minQuantity: 5000,
          expiryDate: formatDate(nextMonth),
        },
        {
          name: 'Toned Milk',
          category: 'Dairy',
          unit: 'ml',
          quantity: 1500,
          minQuantity: 5000,
          expiryDate: formatDate(tomorrow),
        },
        {
          name: 'Toor Dal',
          category: 'Pulses',
          unit: 'g',
          quantity: 800,
          minQuantity: 3000,
          expiryDate: formatDate(nextMonth),
        },
      ];

      const foodWaste = [
        {
          date: formatDate(today),
          mealType: 'Lunch',
          foodName: 'Vegetable Pulao',
          preparedQuantity: 120,
          servedQuantity: 112,
          wastedQuantity: 8,
          unit: 'servings',
          reason: 'Overproduction',
          estimatedCost: 240,
        },
      ];

      const requests = [
        {
          resource: 'Students',
          run: () =>
            apiClient('/students', {
              method: 'POST',
              body: JSON.stringify(students[0]),
            }),
        },
        ...students.slice(1).map((student) => ({
          resource: `Student ${student.studentId}`,
          run: () =>
            apiClient('/students', {
              method: 'POST',
              body: JSON.stringify(student),
            }),
        })),
        {
          resource: 'Vendors',
          run: () =>
            apiClient('/vendors', {
              method: 'POST',
              body: JSON.stringify(vendors[0]),
            }),
        },
        ...inventory.map((item) => ({
          resource: `Inventory: ${item.name}`,
          run: () =>
            apiClient('/inventory', {
              method: 'POST',
              body: JSON.stringify(item),
            }),
        })),
        {
          resource: 'Food Waste',
          run: () =>
            apiClient('/food-waste', {
              method: 'POST',
              body: JSON.stringify(foodWaste[0]),
            }),
        },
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
            console.error(
              `Failed to create ${request.resource}:`,
              error
            );

            return {
              resource: request.resource,
              success: false,
              message:
                error instanceof Error
                  ? error.message
                  : 'Request failed',
            } satisfies SeedResult;
          }
        })
      );

      setSeedResults(results);

      const allSucceeded = results.every((result) => result.success);
      setSeedDone(allSucceeded);

      if (!allSucceeded) {
        setSeedError(
          `${results.filter((result) => result.success).length} of ${results.length} records were created. Check the failed requests below.`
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
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">

      {/* PAGE HEADER */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-emerald-700" />

          <h1 className="text-2xl font-bold text-slate-900">
            Settings
          </h1>
        </div>

        <p className="text-sm text-slate-600">
          Manage school staff accounts, roles and application settings.
        </p>

        <p className="text-xs text-slate-500">
          Signed in as: {currentUser?.name ?? 'School User'}
        </p>
      </div>

      {/* SAMPLE SCHOOL DATASET CARD */}
      <Card className="border-emerald-200 bg-emerald-50/60">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Sample School Dataset
            </h2>

            <p className="text-xs text-slate-600">
              Populate sample students (STU-1001..1004), vendors,
              low-stock & expiring ingredients, and waste logs.
            </p>
          </div>

          <Button onClick={handleLoadSampleData} disabled={seeding}>
            {seeding
              ? 'Populating...'
              : seedDone
                ? 'Sample Data Loaded!'
                : 'Load Sample Data'}
          </Button>
        </CardContent>
      </Card>

      {/* SAMPLE DATA RESULT */}
      {(seedError || seedDone) && (
        <Card
          className={
            seedDone
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-amber-200 bg-amber-50'
          }
        >
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center gap-2">
              {seedDone ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-700" />
              )}

              <p className="text-sm font-semibold">
                {seedDone
                  ? 'Sample data loaded successfully!'
                  : 'Some sample records could not be created.'}
              </p>
            </div>

            {seedError && (
              <p className="text-xs text-amber-800">
                {seedError}
              </p>
            )}

            {seedResults.length > 0 && (
              <ul className="space-y-1 text-xs">
                {seedResults.map((result) => (
                  <li
                    key={result.resource}
                    className="flex items-center gap-2"
                  >
                    {result.success ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                    )}

                    <span>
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

      {/* STAFF ROLE MANAGEMENT */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-emerald-700" />

          <h2 className="text-lg font-bold text-slate-900">
            Staff Accounts & Permissions
          </h2>
        </div>

        <p className="text-sm text-slate-600">
          Configure the login details for each school staff role.
        </p>
      </div>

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
            <Card key={role} className="border-slate-200">
              <CardContent className="space-y-4 p-5">

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {role}
                    </h3>

                    <p className="text-xs text-slate-500">
                      {profile?.badgeText ?? 'Staff account'}
                    </p>
                  </div>

                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`name-${role}`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      Staff Name
                    </label>

                    <input
                      id={`name-${role}`}
                      type="text"
                      value={drafts[role].name}
                      onChange={(event) =>
                        handleDraftChange(
                          role,
                          'name',
                          event.target.value
                        )
                      }
                      placeholder="Enter staff name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`email-${role}`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>

                    <input
                      id={`email-${role}`}
                      type="email"
                      value={drafts[role].email}
                      onChange={(event) =>
                        handleDraftChange(
                          role,
                          'email',
                          event.target.value
                        )
                      }
                      placeholder="Enter email address"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`pin-${role}`}
                      className="text-xs font-semibold text-slate-700"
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  {savedRole === role ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Saved successfully
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Update account details
                    </span>
                  )}

                  <Button
                    onClick={() => handleSaveRole(role)}
                    disabled={savingRole !== null}
                  >
                    {savingRole === role ? 'Saving...' : 'Save Role'}
                  </Button>
                </div>

              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* FOOTER INFORMATION */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-start gap-2">
          <Database className="mt-0.5 h-4 w-4 text-slate-500" />

          <p className="text-xs leading-5 text-slate-600">
            Sample records are sent to your configured backend API.
            Loading sample data does not delete existing records.
            Check each module after loading to confirm the records
            were saved successfully.
          </p>
        </div>
      </div>

    </div>
  );
}
