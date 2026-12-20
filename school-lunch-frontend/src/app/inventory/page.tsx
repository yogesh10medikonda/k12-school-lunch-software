// src/app/inventory/page.tsx
'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  PackageOpen,
  Plus,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  ArrowDownUp,
  AlertTriangle,
  Clock,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { FilterPanel } from '@/components/shared/filter-panel';
import { EmptyState } from '@/components/shared/empty-state';
import { TableSkeleton } from '@/components/shared/loading-skeleton';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/components/ui/toast';
import { useRole } from '@/lib/auth/roles';
import { Badge } from '@/components/ui/badge';
import {
  useIngredients,
  useIngredient,
  useIngredientMovements,
  useAlerts,
  useCreateIngredient,
  useUpdateIngredient,
  useDeleteIngredient,
  useStockIn,
  useStockOut,
} from '@/features/inventory/hooks';
import type {
  Ingredient,
  IngredientInput,
  IngredientMeta,
  IngredientStatus,
  AvailabilityFilter,
  ExpiryFilter,
  StockMovement,
  StockMovementMeta,
} from '@/features/inventory/types';
import {
  ingredientSchema,
  stockInOutSchema,
  type IngredientFormValues,
  type StockInOutFormValues,
} from '@/features/inventory/schemas';
import { AppApiError } from '@/features/inventory/api';

const BASE_CATEGORIES = [
  'Produce',
  'Vegetables',
  'Dairy',
  'Pulses',
  'Meat',
  'Grains',
  'Spices',
  'Beverages',
  'Other',
];

const UNIT_OPTIONS = [
  { label: 'Grams (g)', value: 'g' },
  { label: 'Milliliters (ml)', value: 'ml' },
  { label: 'Piece', value: 'piece' },
];

const STATUS_OPTIONS = [
  { label: 'Active', value: 'Active' },
  { label: 'Inactive', value: 'Inactive' },
];

const AVAILABILITY_OPTIONS = [
  { label: 'In Stock', value: 'in_stock' },
  { label: 'Low Stock', value: 'low_stock' },
  { label: 'Out of Stock', value: 'out_of_stock' },
];

const EXPIRY_OPTIONS = [
  { label: 'Expired', value: 'expired' },
  { label: 'Expiring Soon', value: 'expiring_soon' },
  { label: 'Valid', value: 'valid' },
];

const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  IN: 'Stock In',
  OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
};

const MOVEMENT_TYPE_COLORS: Record<string, string> = {
  IN: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
  OUT: 'border border-rose-200 bg-rose-50 text-rose-700',
  ADJUSTMENT: 'border border-amber-200 bg-amber-50 text-amber-800',
};

const DEFAULT_VALUES: IngredientFormValues = {
  name: '',
  category: '',
  unit: 'g',
  quantity: 0,
  minStockLevel: 0,
  expiryDate: '',
  vendor: '',
  status: 'Active',
};

const DEFAULT_STOCK_VALUES: StockInOutFormValues = {
  quantity: 0,
  reason: '',
  reference: '',
};

function extractFieldErrors(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (Array.isArray(details)) {
    for (const d of details as { path?: string; field?: string; message: string }[]) {
      const key = (d.path ?? d.field ?? '').split('.').pop();
      if (key && !out[key]) out[key] = d.message;
    }
  } else if (details && typeof details === 'object') {
    for (const [k, v] of Object.entries(details as Record<string, unknown>)) {
      out[k] = Array.isArray(v) ? String(v[0]) : String(v);
    }
  }
  return out;
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const pureDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (pureDate && !dateStr.includes('T')) {
    const d = new Date(Number(pureDate[1]), Number(pureDate[2]) - 1, Number(pureDate[3]));
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatQty(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString('en-IN') : '0';
}

export default function InventoryPage() {
  const { hasPermission } = useRole();
  const toast = useToast();
  const canManage = hasPermission('manage_inventory');
  const canRecordMovement = hasPermission('record_stock_movement');

  const [filters, setFilters] = React.useState({
    search: '',
    category: '',
    status: 'all',
    availability: 'all',
    expiry: 'all',
  });
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);

  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<'create' | 'edit'>('create');
  const [editCurrentCategory, setEditCurrentCategory] = React.useState('');
  const lastHydratedEditIdRef = React.useRef<string | null>(null);

  const [stockDialogOpen, setStockDialogOpen] = React.useState(false);
  const [stockDialogIngredient, setStockDialogIngredient] = React.useState<Ingredient | null>(null);
  const [stockDialogMode, setStockDialogMode] = React.useState<'in' | 'out'>('in');
  const [stockQuickPick, setStockQuickPick] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<Ingredient | null>(null);

  const [detailOpen, setDetailOpen] = React.useState(false);
  const [detailIngredient, setDetailIngredient] = React.useState<Ingredient | null>(null);
  const [movementsPage, setMovementsPage] = React.useState(1);
  const [movementsLimit] = React.useState(10);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
    } = useForm<
    z.input<typeof ingredientSchema>,
    unknown,
    z.output<typeof ingredientSchema>
  >({
    resolver: zodResolver(ingredientSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const {
    register: stockRegister,
    handleSubmit: stockHandleSubmit,
    reset: stockReset,
    setError: stockSetError,
    formState: { errors: stockErrors, isSubmitting: stockSubmitting },
    } = useForm<
    z.input<typeof stockInOutSchema>,
    unknown,
    z.output<typeof stockInOutSchema>
  >({
    resolver: zodResolver(stockInOutSchema),
    defaultValues: DEFAULT_STOCK_VALUES,
  });

  const {
    data: listData,
    isLoading: listLoading,
    error: listError,
  } = useIngredients({
    page,
    limit,
    search: filters.search || undefined,
    category: filters.category || undefined,
    status: filters.status === 'all' ? undefined : (filters.status as IngredientStatus),
    availability:
      filters.availability === 'all'
        ? undefined
        : (filters.availability as AvailabilityFilter),
    expiry: filters.expiry === 'all' ? undefined : (filters.expiry as ExpiryFilter),
  });

  const ingredientQuery = useIngredient(editId || undefined);
  const movementsQuery = useIngredientMovements(detailIngredient?._id, {
    page: movementsPage,
    limit: movementsLimit,
  });
  const alertsQuery = useAlerts(7);

  const createMutation = useCreateIngredient();
  const updateMutation = useUpdateIngredient();
  const deleteMutation = useDeleteIngredient();
  const stockInMutation = useStockIn();
  const stockOutMutation = useStockOut();

  const ingredients: Ingredient[] = React.useMemo(() => {
    const raw = listData?.data;
    if (Array.isArray(raw)) return raw as unknown as Ingredient[];
    return raw?.data ?? [];
  }, [listData]);
  const meta =
    (listData as unknown as { meta?: IngredientMeta })?.meta ??
    listData?.data?.meta;
  const isEmpty = ingredients.length === 0 && !listLoading;

  const categoryOptions = React.useMemo(() => {
    const extra = editCurrentCategory && !BASE_CATEGORIES.includes(editCurrentCategory)
      ? [editCurrentCategory]
      : [];
    return [...BASE_CATEGORIES, ...extra];
  }, [editCurrentCategory]);

  const toastRef = React.useRef(toast);
  toastRef.current = toast;

  React.useEffect(() => {
    if (listError) {
      toastRef.current.error(
        'Failed to load ingredients',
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
      category: '',
      status: 'all',
      availability: 'all',
      expiry: 'all',
    });
  };

  const openCreate = () => {
    setMode('create');
    setEditId(null);
    setEditCurrentCategory('');
    lastHydratedEditIdRef.current = null;
    reset(DEFAULT_VALUES);
    setOpen(true);
  };

  const openEdit = (ingredient: Ingredient) => {
    setMode('edit');
    setEditId(ingredient._id);
    setEditCurrentCategory(ingredient.category ?? '');
    lastHydratedEditIdRef.current = null;
    // Prefill immediately from row so the modal never flashes blank
    reset({
      name: ingredient.name,
      category: ingredient.category ?? '',
      unit: ingredient.unit,
      quantity: ingredient.quantity,
      minStockLevel: ingredient.minStockLevel,
      expiryDate: ingredient.expiryDate ? ingredient.expiryDate.slice(0, 10) : '',
      vendor: ingredient.vendor ?? '',
      status: ingredient.status,
    });
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    setEditId(null);
    setMode('create');
    setEditCurrentCategory('');
    lastHydratedEditIdRef.current = null;
    reset(DEFAULT_VALUES);
  };

  React.useEffect(() => {
    if (
      editId &&
      mode === 'edit' &&
      ingredientQuery.data?.data &&
      lastHydratedEditIdRef.current !== editId
    ) {
      const i = ingredientQuery.data.data;
      lastHydratedEditIdRef.current = editId;
      setEditCurrentCategory(i.category ?? '');
      reset({
        name: i.name,
        category: i.category ?? '',
        unit: i.unit,
        quantity: i.quantity,
        minStockLevel: i.minStockLevel,
        expiryDate: i.expiryDate ? i.expiryDate.slice(0, 10) : '',
        vendor: i.vendor ?? '',
        status: i.status,
      });
    }
  }, [editId, mode, ingredientQuery.data?.data, reset]);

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
            setError(field as keyof IngredientFormValues, {
              type: 'server',
              message: fields[field],
            })
          );
          return;
        }
        if (error.statusCode === 409) {
          setError('name', {
            type: 'server',
            message: error.message || 'An ingredient with this name already exists.',
          });
          return;
        }
        if (error.statusCode === 404) {
          toast.error('Not found', 'The requested ingredient could not be found.');
          return;
        }
        toast.error('Server error', error.message || 'Something went wrong.');
        return;
      }
      toast.error(
        'Network error',
        'Unable to communicate with the lunch management server.'
      );
    },
    [setError, toast]
  );

  const onSubmit = async (data: IngredientFormValues) => {
    const payload: IngredientInput = {
      name: data.name.trim(),
      category: data.category?.trim() || undefined,
      unit: data.unit,
      quantity: data.quantity,
      minStockLevel: data.minStockLevel,
      expiryDate: data.expiryDate || undefined,
      vendor: data.vendor?.trim() || undefined,
      status: data.status,
    };

    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(payload);
      } else if (editId) {
        await updateMutation.mutateAsync({ id: editId, payload });
      }
      closeModal();
    } catch (error) {
      handleSubmitError(error);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const isLastOnPage = ingredients.length === 1 && page > 1;
    try {
      await deleteMutation.mutateAsync(deleteTarget._id);
      if (isLastOnPage) {
        setPage((p) => Math.max(1, p - 1));
      }
    } catch {
      // useDeleteIngredient already surfaces the error toast (409 / 404 / network).
    } finally {
      setDeleteTarget(null);
    }
  };

  const openStockDialog = (ingredient: Ingredient, type: 'in' | 'out') => {
    setStockQuickPick(false);
    setStockDialogIngredient(ingredient);
    setStockDialogMode(type);
    stockReset(DEFAULT_STOCK_VALUES);
    setStockDialogOpen(true);
  };

  const openQuickMovementDialog = () => {
    if (ingredients.length === 0) {
      toast.error('No ingredients loaded', 'Add an ingredient first before recording stock movement.');
      return;
    }
    setStockQuickPick(true);
    setStockDialogIngredient(ingredients[0]);
    setStockDialogMode('in');
    stockReset(DEFAULT_STOCK_VALUES);
    setStockDialogOpen(true);
  };

  const closeStockDialog = () => {
    setStockDialogOpen(false);
    setStockDialogIngredient(null);
    setStockQuickPick(false);
    stockReset(DEFAULT_STOCK_VALUES);
  };

  const handleStockSubmit = async (data: StockInOutFormValues) => {
    if (!stockDialogIngredient) return;

    const payload = {
      quantity: data.quantity,
      reason: data.reason?.trim() || undefined,
      reference: data.reference?.trim() || undefined,
    };

    try {
      if (stockDialogMode === 'in') {
        await stockInMutation.mutateAsync({ id: stockDialogIngredient._id, payload });
      } else {
        await stockOutMutation.mutateAsync({ id: stockDialogIngredient._id, payload });
      }
      closeStockDialog();
    } catch (error) {
      if (error instanceof AppApiError) {
        if (error.statusCode === 409) {
          stockSetError('quantity', {
            type: 'server',
            message: error.message || 'Insufficient stock',
          });
          return;
        }
        if (error.statusCode === 404) {
          toast.error('Not found', 'The requested ingredient could not be found.');
          return;
        }
        if (error.statusCode === 400) {
          const fields = extractFieldErrors(error.details);
          Object.keys(fields).forEach((field) =>
            stockSetError(field as keyof StockInOutFormValues, {
              type: 'server',
              message: fields[field],
            })
          );
          return;
        }
        toast.error('Server error', error.message || 'Something went wrong.');
        return;
      }
      toast.error(
        'Network error',
        'Unable to communicate with the lunch management server.'
      );
    }
  };

  const openDetail = (ingredient: Ingredient) => {
    setDetailIngredient(ingredient);
    setMovementsPage(1);
    setDetailOpen(true);
  };

  const closeDetail = () => {
    setDetailOpen(false);
    setDetailIngredient(null);
  };

  const lowStockAlerts = alertsQuery.data?.data?.lowStock ?? [];
  const expiredAlerts = alertsQuery.data?.data?.expired ?? [];
  const expiringSoonAlerts = alertsQuery.data?.data?.expiringSoon ?? [];
  const totalAlerts =
    lowStockAlerts.length + expiredAlerts.length + expiringSoonAlerts.length;
  const hasAlerts = totalAlerts > 0;
  const rawMovements = movementsQuery.data?.data;
  const movementsRows: StockMovement[] = Array.isArray(rawMovements)
    ? (rawMovements as unknown as StockMovement[])
    : rawMovements?.data ?? [];
  const movementsMeta =
    (movementsQuery.data as unknown as { meta?: StockMovementMeta })?.meta ??
    rawMovements?.meta;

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
              <PackageOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
              Stock Ledger &amp; Expiry Control
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Inventory &amp; Ingredient Stock Control
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Real-time stock ledger, non-negative stock movements, and expiry alerts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canRecordMovement && (
              <button
                type="button"
                onClick={openQuickMovementDialog}
                disabled={ingredients.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none sm:text-sm"
              >
                <ArrowDownUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Record Movement</span>
              </button>
            )}
            {canManage && (
              <Button
                type="button"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={openCreate}
                className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 motion-reduce:transition-none"
              >
                Add Ingredient
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Alerts Section */}
      {hasAlerts && (
        <Card className="overflow-hidden rounded-3xl border-amber-200/90 bg-gradient-to-br from-amber-50/70 via-white to-rose-50/40 shadow-sm">
          <CardHeader className="border-b border-amber-100/80 pb-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
                <span className="inline-flex rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 p-2 text-amber-700 ring-1 ring-amber-200/80">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                </span>
                Inventory Alerts
              </CardTitle>
              <span className="inline-flex items-center whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-semibold tabular-nums text-amber-800">
                {totalAlerts.toLocaleString('en-IN')} active
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {lowStockAlerts.length > 0 && (
              <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 p-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold tabular-nums text-amber-900">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                  Low Stock ({lowStockAlerts.length.toLocaleString('en-IN')})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {lowStockAlerts.slice(0, 5).map((ing) => (
                    <Badge key={ing._id} variant="warning" className="max-w-full break-words text-xs tabular-nums">
                      {ing.name} ({formatQty(ing.quantity)}{ing.unit}, min: {formatQty(ing.minStockLevel)}{ing.unit})
                    </Badge>
                  ))}
                  {lowStockAlerts.length > 5 && (
                    <Badge variant="default" className="text-xs tabular-nums">
                      +{(lowStockAlerts.length - 5).toLocaleString('en-IN')} more
                    </Badge>
                  )}
                </div>
              </div>
            )}
            {expiredAlerts.length > 0 && (
              <div className="rounded-2xl border border-rose-200/70 bg-rose-50/60 p-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold tabular-nums text-rose-900">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-hidden="true" />
                  Expired ({expiredAlerts.length.toLocaleString('en-IN')})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {expiredAlerts.slice(0, 5).map((ing) => (
                    <Badge key={ing._id} variant="critical" className="max-w-full break-words text-xs">
                      {ing.name} (expired {formatDate(ing.expiryDate)})
                    </Badge>
                  ))}
                  {expiredAlerts.length > 5 && (
                    <Badge variant="default" className="text-xs tabular-nums">
                      +{(expiredAlerts.length - 5).toLocaleString('en-IN')} more
                    </Badge>
                  )}
                </div>
              </div>
            )}
            {expiringSoonAlerts.length > 0 && (
              <div className="rounded-2xl border border-sky-200/70 bg-sky-50/60 p-3.5">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold tabular-nums text-sky-900">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-sky-500" aria-hidden="true" />
                  Expiring Soon ({expiringSoonAlerts.length.toLocaleString('en-IN')})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {expiringSoonAlerts.slice(0, 5).map((ing) => (
                    <Badge key={ing._id} variant="primary" className="max-w-full break-words text-xs">
                      {ing.name} (expires {formatDate(ing.expiryDate)})
                    </Badge>
                  ))}
                  {expiringSoonAlerts.length > 5 && (
                    <Badge variant="default" className="text-xs tabular-nums">
                      +{(expiringSoonAlerts.length - 5).toLocaleString('en-IN')} more
                    </Badge>
                  )}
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
          onSearchChange={(val) => setFiltersAndResetPage({ search: val })}
          searchPlaceholder="Search by ingredient name..."
          filters={[
            {
              key: 'category',
              label: 'Category',
              options: BASE_CATEGORIES.map((c) => ({ label: c, value: c })),
            },
            {
              key: 'status',
              label: 'Status',
              options: STATUS_OPTIONS.map((opt) => ({
                label: opt.label,
                value: opt.value,
              })),
            },
            {
              key: 'availability',
              label: 'Availability',
              options: AVAILABILITY_OPTIONS.map((opt) => ({
                label: opt.label,
                value: opt.value,
              })),
            },
            {
              key: 'expiry',
              label: 'Expiry',
              options: EXPIRY_OPTIONS.map((opt) => ({
                label: opt.label,
                value: opt.value,
              })),
            },
          ]}
          selectedFilters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
        />
      </div>

      {/* Ingredients Table */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PackageOpen className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Ingredient Ledger</span>
          </div>
          {!listLoading && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-0.5 text-xs font-medium tabular-nums text-emerald-900">
              <strong className="text-emerald-950">
                {(meta?.total ?? ingredients.length).toLocaleString('en-IN')}
              </strong>{' '}
              item{(meta?.total ?? ingredients.length) === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <CardContent className="p-0">
          {listLoading ? (
            <div className="p-6">
              <TableSkeleton rows={6} columns={7} />
            </div>
          ) : isEmpty ? (
            <EmptyState
              icon={PackageOpen}
              title="No ingredients found"
              description="No ingredients match the current filters. Try resetting filters or add a new ingredient."
              actionLabel={canManage ? 'Add Ingredient' : undefined}
              onAction={canManage ? openCreate : undefined}
            />
          ) : (
            <>
              <div className="nk-table-scroll">
                <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
                  <thead className="bg-slate-50/90">
                    <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="whitespace-nowrap px-4 py-3 text-left">Name</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Category</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Qty / Unit</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Min Stock</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Expiry Date</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left">Stock Status</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {ingredients.map((ingredient) => (
                      <tr
                        key={ingredient._id}
                        className="transition-colors hover:bg-emerald-50/40 motion-reduce:transition-none"
                      >
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          <div className="break-words">{ingredient.name}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {ingredient.category || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {formatQty(ingredient.quantity)} {ingredient.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                          {formatQty(ingredient.minStockLevel)} {ingredient.unit}
                        </td>
                        <td className="px-4 py-3">
                          {ingredient.expiryDate ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="whitespace-nowrap text-xs text-slate-700">
                                {formatDate(ingredient.expiryDate)}
                              </span>
                              {ingredient.expiryStatus && (
                                <StatusBadge status={ingredient.expiryStatus} />
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge status={ingredient.stockStatus || 'Out of Stock'} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {canRecordMovement && (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openStockDialog(ingredient, 'in')}
                                  aria-label={`Stock in ${ingredient.name}`}
                                  leftIcon={<ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />}
                                >
                                  In
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openStockDialog(ingredient, 'out')}
                                  aria-label={`Stock out ${ingredient.name}`}
                                  leftIcon={<ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />}
                                >
                                  Out
                                </Button>
                              </>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDetail(ingredient)}
                              aria-label={`View details ${ingredient.name}`}
                              title="Movement history & details"
                            >
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            {canManage && (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openEdit(ingredient)}
                                  aria-label={`Edit ${ingredient.name}`}
                                >
                                  <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setDeleteTarget(ingredient)}
                                  aria-label={`Delete ${ingredient.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {meta && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-xs tabular-nums text-slate-600">
                  <div>
                    Showing{' '}
                    <span className="font-semibold text-slate-900">
                      {meta.total === 0
                        ? 0
                        : Math.min((page - 1) * limit + 1, meta.total).toLocaleString('en-IN')}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-slate-900">
                      {Math.min(page * limit, meta.total).toLocaleString('en-IN')}
                    </span>{' '}
                    of{' '}
                    <span className="font-semibold text-slate-900">
                      {meta.total.toLocaleString('en-IN')}
                    </span>{' '}
                    ingredients
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setPage((p) => Math.max(p - 1, 1))}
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
                      onClick={() => setPage((p) => Math.min(p + 1, meta.totalPages))}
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

      {/* Add/Edit Ingredient Modal */}
      <Modal
        isOpen={open}
        onClose={closeModal}
        title={mode === 'create' ? 'Add Ingredient' : 'Edit Ingredient'}
        description={
          mode === 'create'
            ? 'Create a new ingredient record. Stock levels and expiry are tracked automatically.'
            : 'Update the ingredient record. Changes are saved to the backend.'
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {mode === 'edit' && ingredientQuery.isFetching && (
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Refreshing latest ingredient details...
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="ing-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Ingredient name <span className="ml-0.5 text-rose-500">*</span>
              </label>
              <Input
                id="ing-name"
                {...register('name')}
                placeholder="e.g. Chicken Breast"
                error={errors.name?.message}
              />
              {errors.name && (
                <p className="text-xs font-medium text-rose-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ing-category"
                className="block text-xs font-semibold text-slate-700"
              >
                Category
              </label>
              <Select
                id="ing-category"
                {...register('category')}
                error={errors.category?.message}
              >
                <option value="">None / Uncategorized</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              {errors.category && (
                <p className="text-xs font-medium text-rose-600">{errors.category.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ing-unit"
                className="block text-xs font-semibold text-slate-700"
              >
                Unit <span className="ml-0.5 text-rose-500">*</span>
              </label>
              <Select id="ing-unit" {...register('unit')} error={errors.unit?.message}>
                {UNIT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
              {errors.unit && (
                <p className="text-xs font-medium text-rose-600">{errors.unit.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ing-quantity"
                className="block text-xs font-semibold text-slate-700"
              >
                Current Quantity <span className="ml-0.5 text-rose-500">*</span>
              </label>
              <Input
                id="ing-quantity"
                {...register('quantity', { valueAsNumber: true })}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0"
                error={errors.quantity?.message}
              />
              {errors.quantity && (
                <p className="text-xs font-medium text-rose-600">{errors.quantity.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ing-min-stock"
                className="block text-xs font-semibold text-slate-700"
              >
                Minimum Stock Level <span className="ml-0.5 text-rose-500">*</span>
              </label>
              <Input
                id="ing-min-stock"
                {...register('minStockLevel', { valueAsNumber: true })}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0"
                error={errors.minStockLevel?.message}
              />
              {errors.minStockLevel && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.minStockLevel.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ing-expiry"
                className="block text-xs font-semibold text-slate-700"
              >
                Expiry Date
              </label>
              <Input
                id="ing-expiry"
                {...register('expiryDate')}
                type="date"
                error={errors.expiryDate?.message}
              />
              {errors.expiryDate && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.expiryDate.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ing-vendor"
                className="block text-xs font-semibold text-slate-700"
              >
                Vendor ID
              </label>
              <Input
                id="ing-vendor"
                {...register('vendor')}
                placeholder="Optional vendor ObjectId"
                error={errors.vendor?.message}
              />
              {errors.vendor && (
                <p className="text-xs font-medium text-rose-600">{errors.vendor.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="ing-status"
                className="block text-xs font-semibold text-slate-700"
              >
                Status
              </label>
              <Select id="ing-status" {...register('status')} error={errors.status?.message}>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              loadingText={mode === 'create' ? 'Adding…' : 'Saving…'}
              disabled={isSubmitting}
            >
              {mode === 'create' ? 'Add Ingredient' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock In/Out Dialog */}
      <Modal
        isOpen={stockDialogOpen}
        onClose={closeStockDialog}
        title={stockDialogMode === 'in' ? 'Receive Stock' : 'Issue Stock'}
        description={
          stockDialogMode === 'in'
            ? `Record incoming stock for ${stockDialogIngredient?.name ?? 'ingredient'}.`
            : `Record outgoing stock for ${stockDialogIngredient?.name ?? 'ingredient'}. Stock cannot go negative.`
        }
        maxWidth="md"
      >
        <form onSubmit={stockHandleSubmit(handleStockSubmit)} noValidate className="space-y-4">
          {stockQuickPick && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="stock-ingredient-pick"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Ingredient
                </label>
                <Select
                  id="stock-ingredient-pick"
                  value={stockDialogIngredient?._id ?? ''}
                  onChange={(e) => {
                    const found = ingredients.find((i) => i._id === e.target.value) ?? null;
                    setStockDialogIngredient(found);
                  }}
                >
                  {ingredients.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name} ({formatQty(i.quantity)} {i.unit})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="stock-mode-pick"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Movement Type
                </label>
                <Select
                  id="stock-mode-pick"
                  value={stockDialogMode}
                  onChange={(e) => setStockDialogMode(e.target.value === 'out' ? 'out' : 'in')}
                >
                  <option value="in">Receive Stock (In)</option>
                  <option value="out">Issue Stock (Out)</option>
                </Select>
              </div>
            </div>
          )}

          {stockDialogIngredient && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 text-xs">
              <p className="break-words font-bold text-slate-900">
                {stockDialogIngredient.name}
              </p>
              <p className="mt-0.5 font-mono tabular-nums text-slate-600">
                Current: {formatQty(stockDialogIngredient.quantity)}{' '}
                {stockDialogIngredient.unit} | Min:{' '}
                {formatQty(stockDialogIngredient.minStockLevel)}{' '}
                {stockDialogIngredient.unit}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="stock-quantity"
              className="block text-xs font-semibold text-slate-700"
            >
              Quantity <span className="ml-0.5 text-rose-500">*</span>
            </label>
            <Input
              id="stock-quantity"
              {...stockRegister('quantity', { valueAsNumber: true })}
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              placeholder="Enter quantity"
              error={stockErrors.quantity?.message}
            />
            {stockErrors.quantity && (
              <p className="text-xs font-medium text-rose-600">
                {stockErrors.quantity.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="stock-reason"
              className="block text-xs font-semibold text-slate-700"
            >
              Reason
            </label>
            <Input
              id="stock-reason"
              {...stockRegister('reason')}
              placeholder="e.g. Delivery received, Kitchen usage"
              error={stockErrors.reason?.message}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="stock-reference"
              className="block text-xs font-semibold text-slate-700"
            >
              Reference (optional)
            </label>
            <Input
              id="stock-reference"
              {...stockRegister('reference')}
              placeholder="e.g. PO-12345, Recipe-001"
              error={stockErrors.reference?.message}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={closeStockDialog}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={stockSubmitting}
              loadingText={stockDialogMode === 'in' ? 'Receiving…' : 'Issuing…'}
              disabled={stockSubmitting || !stockDialogIngredient}
            >
              {stockDialogMode === 'in' ? 'Receive Stock' : 'Issue Stock'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(null);
        }}
        title="Delete Ingredient?"
        description={
          deleteTarget
            ? `This will permanently remove "${deleteTarget.name}" from inventory.`
            : undefined
        }
        maxWidth="sm"
      >
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteTarget(null)}
            disabled={deleteMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            isLoading={deleteMutation.isPending}
            loadingText="Deleting…"
            disabled={deleteMutation.isPending}
          >
            Delete
          </Button>
        </div>
      </Modal>

      {/* Ingredient Detail Modal with Movement History */}
      <Modal
        isOpen={detailOpen}
        onClose={closeDetail}
        title="Ingredient Details"
        description="Stock movement history and current status."
        maxWidth="lg"
      >
        {detailIngredient && (
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Name
                </p>
                <p className="mt-1 break-words text-sm font-bold text-slate-900">
                  {detailIngredient.name}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Category
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                  {detailIngredient.category || '—'}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Current Stock
                </p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatQty(detailIngredient.quantity)} {detailIngredient.unit}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Min Stock Level
                </p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatQty(detailIngredient.minStockLevel)} {detailIngredient.unit}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Expiry Date
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                  <span>{detailIngredient.expiryDate ? formatDate(detailIngredient.expiryDate) : '—'}</span>
                  {detailIngredient.expiryStatus && (
                    <StatusBadge status={detailIngredient.expiryStatus} />
                  )}
                </div>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Stock Status
                </p>
                <div className="mt-1.5">
                  <StatusBadge status={detailIngredient.stockStatus || 'Out of Stock'} />
                </div>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </p>
                <div className="mt-1.5">
                  <StatusBadge status={detailIngredient.status} />
                </div>
              </div>
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 sm:col-span-2 lg:col-span-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Vendor ID
                </p>
                <p className="mt-1 break-all font-mono text-xs text-slate-800">
                  {detailIngredient.vendor || '—'}
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200/80 pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Clock className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  Stock Movement History
                </h4>
                {movementsMeta && (
                  <span className="inline-flex whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium tabular-nums text-emerald-900">
                    {movementsMeta.total.toLocaleString('en-IN')} record
                    {movementsMeta.total === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              {movementsQuery.isLoading ? (
                <div className="p-4">
                  <TableSkeleton rows={5} columns={7} />
                </div>
              ) : movementsQuery.isError ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-sm font-medium text-rose-700"
                >
                  Could not load stock movement history. Please close and try again.
                </div>
              ) : movementsRows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                  No stock movements recorded yet.
                </div>
              ) : (
                <>
                  <div className="nk-table-scroll rounded-2xl border border-slate-200/80">
                    <table className="w-full border-collapse divide-y divide-slate-100 text-left text-xs sm:text-sm">
                      <thead className="bg-slate-50/90">
                        <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <th className="whitespace-nowrap px-4 py-2.5 text-left">Date</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-left">Type</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right">Qty</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right">Before</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right">After</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-left">Reason</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-left">Reference</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white text-slate-800">
                        {movementsRows.map((movement: StockMovement) => (
                          <tr
                            key={movement._id}
                            className="transition-colors hover:bg-emerald-50/40 motion-reduce:transition-none"
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                              {formatDate(movement.createdAt)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  MOVEMENT_TYPE_COLORS[movement.type] ||
                                  'border border-slate-200 bg-slate-100 text-slate-700'
                                }`}
                              >
                                {MOVEMENT_TYPE_LABELS[movement.type] || movement.type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {movement.type === 'OUT' ? '-' : '+'}
                              {formatQty(movement.quantity)} {detailIngredient.unit}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">
                              {formatQty(movement.quantityBefore)} {detailIngredient.unit}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                              {formatQty(movement.quantityAfter)} {detailIngredient.unit}
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              <div className="break-words">{movement.reason || '—'}</div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600">
                              {movement.reference || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {movementsMeta && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs tabular-nums text-slate-600">
                      <div>
                        Showing{' '}
                        <span className="font-semibold text-slate-900">
                          {movementsMeta.total === 0
                            ? 0
                            : Math.min(
                                (movementsPage - 1) * movementsLimit + 1,
                                movementsMeta.total
                              ).toLocaleString('en-IN')}
                        </span>{' '}
                        to{' '}
                        <span className="font-semibold text-slate-900">
                          {Math.min(
                            movementsPage * movementsLimit,
                            movementsMeta.total
                          ).toLocaleString('en-IN')}
                        </span>{' '}
                        of{' '}
                        <span className="font-semibold text-slate-900">
                          {movementsMeta.total.toLocaleString('en-IN')}
                        </span>{' '}
                        movements
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => setMovementsPage((p) => Math.max(p - 1, 1))}
                          disabled={movementsPage === 1}
                          aria-label="Previous movements page"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <span className="whitespace-nowrap px-2 font-medium text-slate-700">
                          Page {movementsPage} of {movementsMeta.totalPages || 1}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() =>
                            setMovementsPage((p) =>
                              Math.min(p + 1, movementsMeta.totalPages || 1)
                            )
                          }
                          disabled={movementsPage >= (movementsMeta.totalPages || 1)}
                          aria-label="Next movements page"
                        >
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
