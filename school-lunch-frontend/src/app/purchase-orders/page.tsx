'use client';

import * as React from 'react';
import {
  Receipt,
  Plus,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Truck,
  Trash2,
  Sparkles,
  RefreshCw,
  Send,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

type POStatus = 'Draft' | 'Pending' | 'Ordered' | 'Received' | 'Cancelled';

interface VendorOption {
  _id: string;
  name: string;
}

interface IngredientOption {
  _id: string;
  name: string;
  unit: 'g' | 'ml' | 'piece';
  quantity: number;
  minStockLevel: number;
  vendor?: string | { _id: string } | null;
}

interface POItemRow {
  ingredient: IngredientOption | string;
  quantityOrdered: number;
  unit: 'g' | 'ml' | 'piece';
  unitPrice: number;
}

interface POItemFormRow {
  rowId: string;
  ingredient: string;
  quantityOrdered: number;
  unit: 'g' | 'ml' | 'piece';
  unitPrice: number;
}

interface PurchaseOrderRecord {
  _id: string;
  poNumber: string;
  vendor: { _id: string; name: string } | null;
  orderDate: string;
  expectedDelivery?: string | null;
  receivedDate?: string | null;
  status: POStatus;
  items: POItemRow[];
  totalAmount: number;
  notes?: string;
}

const STATUS_TABS = [
  '',
  'Draft',
  'Pending',
  'Ordered',
  'Received',
  'Cancelled',
] as const;

function formatDateKey(value?: string | null): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toISOString().slice(0, 10);
}

function getBadgeStyle(status: POStatus): string {
  switch (status) {
    case 'Received':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'Ordered':
      return 'border-sky-200 bg-sky-50 text-sky-700';
    case 'Cancelled':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'Draft':
      return 'border-slate-200 bg-slate-100 text-slate-700';
    default:
      return 'border-amber-200 bg-amber-50 text-amber-800';
  }
}

export default function PurchaseOrdersPage() {
  const { hasPermission } = useRole();
  const canCreate = hasPermission('create_purchase_order');

  const [orders, setOrders] = React.useState<PurchaseOrderRecord[]>([]);
  const [vendors, setVendors] = React.useState<VendorOption[]>([]);
  const [ingredients, setIngredients] = React.useState<IngredientOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [busyState, setBusyState] = React.useState<{
    id: string;
    action: POStatus | 'delete';
  } | null>(null);

  // Create modal state
  const [isOpen, setIsOpen] = React.useState(false);
  const [vendorId, setVendorId] = React.useState('');
  const [expectedDelivery, setExpectedDelivery] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [lineItems, setLineItems] = React.useState<POItemFormRow[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] =
    React.useState<PurchaseOrderRecord | null>(null);

  const requestIdRef = React.useRef(0);
  const hasLoadedRef = React.useRef(false);
  const rowCounterRef = React.useRef(0);

  const nextRowId = React.useCallback(() => {
    rowCounterRef.current += 1;
    return `po-row-${rowCounterRef.current}`;
  }, []);

  const loadAll = React.useCallback(
    async (isRefresh = false) => {
      const requestId = ++requestIdRef.current;
      if (isRefresh || hasLoadedRef.current) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const qs = statusFilter
          ? `?status=${encodeURIComponent(statusFilter)}`
          : '';

        const [poRes, vRes, iRes] = await Promise.all([
          apiClient<PurchaseOrderRecord[]>(`/purchase-orders${qs}`),
          apiClient<VendorOption[]>('/vendors?limit=100'),
          apiClient<IngredientOption[]>('/inventory/ingredients?limit=100'),
        ]);

        if (requestId !== requestIdRef.current) return;

        hasLoadedRef.current = true;
        setOrders(Array.isArray(poRes.data) ? poRes.data : []);
        setVendors(Array.isArray(vRes.data) ? vRes.data : []);
        setIngredients(Array.isArray(iRes.data) ? iRes.data : []);
      } catch (err: unknown) {
        if (requestId !== requestIdRef.current) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Failed to load purchase orders'
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [statusFilter]
  );

  React.useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  // Close create modal on Escape when idle
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting]);

  const lowStockIngredients = React.useMemo(
    () => ingredients.filter((i) => i.quantity <= i.minStockLevel),
    [ingredients]
  );

  const totalDisplayedValue = React.useMemo(
    () => orders.reduce((sum, po) => sum + (Number(po.totalAmount) || 0), 0),
    [orders]
  );

  const openModal = (prefillLowStock = false) => {
    setFormError(null);
    setExpectedDelivery('');
    setNotes('');

    let defaultVendorId = vendors[0]?._id || '';
    if (prefillLowStock && lowStockIngredients.length > 0) {
      const firstPreferred = lowStockIngredients[0].vendor;
      const preferredId =
        typeof firstPreferred === 'string'
          ? firstPreferred
          : firstPreferred?._id;
      if (preferredId && vendors.some((v) => v._id === preferredId)) {
        defaultVendorId = preferredId;
      }

      setLineItems(
        lowStockIngredients.map((ing) => ({
          rowId: nextRowId(),
          ingredient: ing._id,
          quantityOrdered: Math.max((ing.minStockLevel - ing.quantity) * 2, 100),
          unit: ing.unit,
          unitPrice: 1,
        }))
      );
      setNotes('Auto-prefilled from low-stock inventory alerts');
    } else if (ingredients.length > 0) {
      setLineItems([
        {
          rowId: nextRowId(),
          ingredient: ingredients[0]._id,
          quantityOrdered: 500,
          unit: ingredients[0].unit,
          unitPrice: 1,
        },
      ]);
    } else {
      setLineItems([]);
    }

    setVendorId(defaultVendorId);
    setIsOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setIsOpen(false);
    setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!vendorId) {
      setFormError('Please select a vendor before creating this order.');
      return;
    }
    if (lineItems.length === 0) {
      setFormError('Add at least one ingredient to the purchase order.');
      return;
    }
    for (let i = 0; i < lineItems.length; i += 1) {
      const row = lineItems[i];
      if (!row.ingredient) {
        setFormError(`Select an ingredient for item #${i + 1}.`);
        return;
      }
      if (!Number.isFinite(row.quantityOrdered) || row.quantityOrdered <= 0) {
        setFormError(`Quantity for item #${i + 1} must be greater than 0.`);
        return;
      }
      if (!Number.isFinite(row.unitPrice) || row.unitPrice < 0) {
        setFormError(`Unit price for item #${i + 1} cannot be negative.`);
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await apiClient<PurchaseOrderRecord>('/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({
          vendor: vendorId,
          expectedDelivery: expectedDelivery || undefined,
          status: 'Pending',
          items: lineItems.map(
            ({ ingredient, quantityOrdered, unit, unitPrice }) => ({
              ingredient,
              quantityOrdered: Number(quantityOrdered),
              unit,
              unitPrice: Number(unitPrice),
            })
          ),
          notes: notes.trim(),
        }),
      });

      setIsOpen(false);
      setActionSuccess(
        res.data?.poNumber
          ? `Created purchase order ${res.data.poNumber}.`
          : 'Purchase order created successfully.'
      );
      await loadAll(true);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Failed to create purchase order'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (
    po: PurchaseOrderRecord,
    status: POStatus
  ) => {
    if (busyState !== null) return;
    setBusyState({ id: po._id, action: status });
    setActionError(null);
    setActionSuccess(null);

    try {
      await apiClient(`/purchase-orders/${po._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      setActionSuccess(
        status === 'Received'
          ? `${po.poNumber} marked as Received — inventory replenished.`
          : `${po.poNumber} updated to ${status}.`
      );
      await loadAll(true);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : `Failed to update ${po.poNumber} status`
      );
    } finally {
      setBusyState(null);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget || busyState !== null) return;
    const target = deleteTarget;
    setBusyState({ id: target._id, action: 'delete' });
    setActionError(null);
    setActionSuccess(null);

    try {
      await apiClient(`/purchase-orders/${target._id}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      setActionSuccess(`Deleted purchase order ${target.poNumber}.`);
      await loadAll(true);
    } catch (err: unknown) {
      setDeleteTarget(null);
      setActionError(
        err instanceof Error
          ? err.message
          : `Failed to delete ${target.poNumber}`
      );
    } finally {
      setBusyState(null);
    }
  };

  const modalTotal = lineItems.reduce(
    (sum, it) =>
      sum + (Number(it.quantityOrdered) || 0) * (Number(it.unitPrice) || 0),
    0
  );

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
              <Receipt className="h-3 w-3 shrink-0" aria-hidden="true" />
              Procurement &amp; Receiving
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Purchase Orders &amp; Receiving
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Order low-stock ingredients from vendors and automatically
              replenish inventory upon receipt.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadAll(true)}
              disabled={loading || refreshing}
              aria-label="Refresh purchase orders"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            {canCreate && lowStockIngredients.length > 0 && (
              <button
                type="button"
                onClick={() => openModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 backdrop-blur-sm transition hover:bg-amber-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 sm:text-sm"
              >
                <Sparkles
                  className="h-4 w-4 shrink-0 text-amber-300"
                  aria-hidden="true"
                />
                <span>
                  Order {lowStockIngredients.length} Low-Stock Item
                  {lowStockIngredients.length === 1 ? '' : 's'}
                </span>
              </button>
            )}

            {canCreate && (
              <Button
                type="button"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => openModal(false)}
                className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
              >
                Create Purchase Order
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Status Filter Pill Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-3 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter purchase orders by status"
            className="inline-flex flex-wrap gap-1.5"
          >
            {STATUS_TABS.map((st) => {
              const isSelected = statusFilter === st;
              return (
                <button
                  key={st || 'ALL'}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:text-sm ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20'
                      : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  {st || 'All Orders'}
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-emerald-900">
            Showing{' '}
            <strong className="tabular-nums text-emerald-950">
              {orders.length.toLocaleString('en-IN')}
            </strong>{' '}
            order{orders.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Load Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{loadError}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadAll(orders.length > 0)}
            disabled={loading || refreshing}
            className="shrink-0 border-rose-300 text-rose-800 hover:bg-rose-100"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Action Error Banner */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error message"
            className="shrink-0 rounded-lg p-1 text-rose-600 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Action Success Banner */}
      {actionSuccess && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 sm:text-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="break-words">{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            aria-label="Dismiss confirmation message"
            className="shrink-0 rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Orders List */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900">
            <Receipt
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="break-words">Purchase Order Log</span>
          </div>
          {lowStockIngredients.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums text-amber-800">
              {lowStockIngredients.length} low-stock item
              {lowStockIngredients.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center p-12 text-sm text-slate-500">
              <Loader2
                className="mr-2 h-5 w-5 animate-spin text-emerald-700"
                aria-hidden="true"
              />
              Loading purchase orders...
            </div>
          ) : loadError && orders.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Could not load purchase orders right now. Use{' '}
              <strong className="text-slate-800">Retry</strong> above to
              reconnect.
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {statusFilter ? (
                <>
                  No <strong className="text-slate-800">{statusFilter}</strong>{' '}
                  purchase orders found.{' '}
                  <button
                    type="button"
                    onClick={() => setStatusFilter('')}
                    className="rounded font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    View all orders
                  </button>
                </>
              ) : (
                <>
                  No purchase orders found.
                  {canCreate && (
                    <>
                      {' '}
                      Click{' '}
                      <strong className="text-slate-800">
                        Create Purchase Order
                      </strong>{' '}
                      to order ingredients.
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50/90">
                  <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="whitespace-nowrap px-4 py-3">PO #</th>
                    <th className="whitespace-nowrap px-4 py-3">Vendor</th>
                    <th className="whitespace-nowrap px-4 py-3">Order Date</th>
                    <th className="whitespace-nowrap px-4 py-3">
                      Items Ordered
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">
                      Total (₹)
                    </th>
                    <th className="whitespace-nowrap px-4 py-3">Status</th>
                    {canCreate && (
                      <th className="whitespace-nowrap px-4 py-3 text-right">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {orders.map((po) => {
                    const poItems = Array.isArray(po.items) ? po.items : [];
                    const isRowBusy = busyState?.id === po._id;
                    return (
                      <tr
                        key={po._id}
                        className="transition-colors hover:bg-emerald-50/40"
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="whitespace-nowrap font-mono text-xs font-bold text-slate-900">
                            {po.poNumber}
                          </div>
                          {po.notes && (
                            <div className="mt-0.5 max-w-[200px] break-words text-[11px] text-slate-500">
                              {po.notes}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top font-medium text-slate-900">
                          <div className="break-words">
                            {po.vendor?.name || 'Vendor'}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-xs tabular-nums text-slate-600">
                          <div>{formatDateKey(po.orderDate)}</div>
                          {po.status === 'Received' && po.receivedDate ? (
                            <div className="mt-0.5 font-sans text-[11px] font-medium text-emerald-700">
                              Rec’d {formatDateKey(po.receivedDate)}
                            </div>
                          ) : po.expectedDelivery ? (
                            <div className="mt-0.5 font-sans text-[11px] text-slate-500">
                              Due {formatDateKey(po.expectedDelivery)}
                            </div>
                          ) : null}
                        </td>

                        <td className="space-y-0.5 px-4 py-3 align-top text-xs text-slate-700">
                          {poItems.map((it, idx) => {
                            const ingName =
                              typeof it.ingredient === 'object' && it.ingredient
                                ? it.ingredient.name
                                : 'Ingredient';
                            const ingKey =
                              typeof it.ingredient === 'object' && it.ingredient
                                ? `${po._id}-${it.ingredient._id}-${idx}`
                                : `${po._id}-${String(it.ingredient)}-${idx}`;

                            return (
                              <div key={ingKey} className="break-words">
                                • {ingName}:{' '}
                                <span className="font-mono font-medium tabular-nums text-slate-900">
                                  {(Number(it.quantityOrdered) || 0).toLocaleString(
                                    'en-IN'
                                  )}{' '}
                                  {it.unit}
                                </span>
                              </div>
                            );
                          })}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 align-top text-right font-mono text-xs font-bold tabular-nums text-slate-900">
                          ₹{(Number(po.totalAmount) || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 align-top">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getBadgeStyle(
                              po.status
                            )}`}
                          >
                            {po.status}
                          </span>
                        </td>

                        {canCreate && (
                          <td className="whitespace-nowrap px-4 py-3 align-top text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {po.status === 'Draft' && (
                                <button
                                  type="button"
                                  disabled={busyState !== null}
                                  onClick={() =>
                                    handleUpdateStatus(po, 'Pending')
                                  }
                                  aria-label={`Submit draft order ${po.poNumber}`}
                                  className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isRowBusy &&
                                  busyState?.action === 'Pending' ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 shrink-0 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Send
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>Submit PO</span>
                                </button>
                              )}

                              {po.status === 'Pending' && (
                                <button
                                  type="button"
                                  disabled={busyState !== null}
                                  onClick={() =>
                                    handleUpdateStatus(po, 'Ordered')
                                  }
                                  aria-label={`Mark ${po.poNumber} as ordered`}
                                  className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isRowBusy &&
                                  busyState?.action === 'Ordered' ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 shrink-0 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Truck
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>Mark Ordered</span>
                                </button>
                              )}

                              {(po.status === 'Pending' ||
                                po.status === 'Ordered') && (
                                <button
                                  type="button"
                                  disabled={busyState !== null}
                                  onClick={() =>
                                    handleUpdateStatus(po, 'Received')
                                  }
                                  aria-label={`Receive stock for ${po.poNumber}`}
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isRowBusy &&
                                  busyState?.action === 'Received' ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 shrink-0 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <CheckCircle2
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>Receive Stock</span>
                                </button>
                              )}

                              {po.status !== 'Received' && (
                                <button
                                  type="button"
                                  disabled={busyState !== null}
                                  onClick={() => setDeleteTarget(po)}
                                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Delete PO"
                                  aria-label={`Delete purchase order ${po.poNumber}`}
                                >
                                  <Trash2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot className="border-t-2 border-slate-200 bg-slate-50/90 text-xs font-bold text-slate-900">
                  <tr>
                    <td
                      colSpan={4}
                      className="whitespace-nowrap px-4 py-3 uppercase tracking-wide text-slate-600"
                    >
                      Total ({orders.length} order
                      {orders.length === 1 ? '' : 's'})
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-emerald-800">
                      ₹{totalDisplayedValue.toLocaleString('en-IN')}
                    </td>
                    <td colSpan={canCreate ? 2 : 1} className="px-4 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create PO Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-po-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <h2
                id="create-po-modal-title"
                className="min-w-0 break-words text-base font-bold text-slate-900"
              >
                Create Purchase Order
              </h2>

              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                aria-label="Close modal"
                className="shrink-0 rounded-xl p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 p-6">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="break-words">{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor="po-vendor"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Vendor <span className="text-rose-500">*</span>
                  </label>

                  <select
                    id="po-vendor"
                    required
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">Select vendor...</option>
                    {vendors.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  {vendors.length === 0 && (
                    <p className="text-[11px] text-amber-700">
                      No vendors available. Add a supplier on the Vendors page
                      first.
                    </p>
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor="po-expected-delivery"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Expected Delivery
                  </label>

                  <input
                    id="po-expected-delivery"
                    type="date"
                    value={expectedDelivery}
                    onChange={(e) => setExpectedDelivery(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Order Items <span className="text-rose-500">*</span>
                  </span>

                  {ingredients.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLineItems((prev) => [
                          ...prev,
                          {
                            rowId: nextRowId(),
                            ingredient: ingredients[0]._id,
                            quantityOrdered: 500,
                            unit: ingredients[0].unit,
                            unitPrice: 1,
                          },
                        ])
                      }
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      + Add Ingredient
                    </button>
                  )}
                </div>

                {ingredients.length === 0 ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    No ingredients found in inventory yet. Add ingredients
                    before creating a purchase order.
                  </div>
                ) : lineItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                    No items added yet. Click{' '}
                    <strong className="text-slate-700">+ Add Ingredient</strong>{' '}
                    above.
                  </div>
                ) : (
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {lineItems.map((row, idx) => {
                      const rowSubtotal =
                        (Number(row.quantityOrdered) || 0) *
                        (Number(row.unitPrice) || 0);
                      return (
                        <div
                          key={row.rowId}
                                                    className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5"
                        >
                          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
                            <select
                              aria-label={`Ingredient for line item ${idx + 1}`}
                              value={row.ingredient}
                              onChange={(e) => {
                                const ing = ingredients.find(
                                  (i) => i._id === e.target.value
                                );

                                setLineItems((prev) =>
                                  prev.map((item) =>
                                    item.rowId === row.rowId
                                      ? {
                                          ...item,
                                          ingredient: e.target.value,
                                          unit: ing?.unit || item.unit,
                                        }
                                      : item
                                  )
                                );
                              }}
                              className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:col-span-5"
                            >
                              {ingredients.map((ing) => (
                                <option key={ing._id} value={ing._id}>
                                  {ing.name} (Stock:{' '}
                                  {ing.quantity.toLocaleString('en-IN')}{' '}
                                  {ing.unit})
                                </option>
                              ))}
                            </select>

                            <div className="flex min-w-0 items-center gap-1 sm:col-span-3">
                              <input
                                type="number"
                                min={1}
                                step="any"
                                aria-label={`Quantity ordered for line item ${idx + 1}`}
                                placeholder="Qty"
                                value={row.quantityOrdered}
                                onChange={(e) =>
                                  setLineItems((prev) =>
                                    prev.map((item) =>
                                      item.rowId === row.rowId
                                        ? {
                                            ...item,
                                            quantityOrdered: Number(
                                              e.target.value
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                              />
                              <span className="shrink-0 text-[11px] font-medium text-slate-500">
                                {row.unit}
                              </span>
                            </div>

                            <div className="flex min-w-0 items-center gap-1 sm:col-span-3">
                              <span className="shrink-0 text-xs font-medium text-slate-400">
                                ₹
                              </span>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                aria-label={`Unit price per ${row.unit} for line item ${idx + 1}`}
                                placeholder="Price"
                                value={row.unitPrice}
                                onChange={(e) =>
                                  setLineItems((prev) =>
                                    prev.map((item) =>
                                      item.rowId === row.rowId
                                        ? {
                                            ...item,
                                            unitPrice: Number(e.target.value),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                              />
                              <span className="shrink-0 text-[11px] text-slate-400">
                                /{row.unit}
                              </span>
                            </div>

                            <div className="flex justify-end sm:col-span-1 sm:justify-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setLineItems((prev) =>
                                    prev.filter(
                                      (item) => item.rowId !== row.rowId
                                    )
                                  )
                                }
                                aria-label={`Remove line item ${idx + 1}`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>

                          <div className="text-right text-[11px] font-medium tabular-nums text-slate-500">
                            Subtotal:{' '}
                            <span className="font-mono font-semibold text-slate-700">
                              ₹{rowSubtotal.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="po-notes"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Notes
                </label>
                <input
                  id="po-notes"
                  type="text"
                  placeholder="Optional delivery or billing notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="text-sm font-bold text-slate-900">
                  Order Total:{' '}
                  <span className="font-mono tabular-nums text-emerald-800">
                    ₹{modalTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeModal}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>

                  <Button
                    type="submit"
                    isLoading={submitting}
                    loadingText="Creating…"
                    disabled={
                      submitting ||
                      lineItems.length === 0 ||
                      vendors.length === 0
                    }
                  >
                    Create Order
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (busyState?.action !== 'delete') setDeleteTarget(null);
        }}
        onConfirm={executeDelete}
        title="Delete Purchase Order"
        description={`Are you sure you want to delete ${deleteTarget?.poNumber}${deleteTarget?.vendor?.name ? ` (${deleteTarget.vendor.name})` : ''}? This action cannot be undone.`}
        confirmLabel="Delete Order"
        variant="danger"
        isLoading={busyState?.action === 'delete'}
      />
    </div>
  );
}

