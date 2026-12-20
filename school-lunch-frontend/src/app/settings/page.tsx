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
