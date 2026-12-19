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
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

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

const STATUS_TABS = ['', 'Pending', 'Ordered', 'Received', 'Cancelled'] as const;

export default function PurchaseOrdersPage() {
  const { hasPermission } = useRole();
  const canCreate = hasPermission('create_purchase_order');

  const [orders, setOrders] = React.useState<PurchaseOrderRecord[]>([]);
  const [vendors, setVendors] = React.useState<VendorOption[]>([]);
  const [ingredients, setIngredients] = React.useState<IngredientOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Modal state
  const [isOpen, setIsOpen] = React.useState(false);
  const [vendorId, setVendorId] = React.useState('');
  const [expectedDelivery, setExpectedDelivery] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [lineItems, setLineItems] = React.useState<
    Array<{
      ingredient: string;
      quantityOrdered: number;
      unit: 'g' | 'ml' | 'piece';
      unitPrice: number;
    }>
  >([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const qs = statusFilter ? `?status=${statusFilter}` : '';

      const [poRes, vRes, iRes] = await Promise.all([
        apiClient<PurchaseOrderRecord[]>(`/purchase-orders${qs}`),
        apiClient<VendorOption[]>('/vendors?limit=100'),
        apiClient<IngredientOption[]>('/inventory/ingredients?limit=100'),
      ]);

      setOrders(Array.isArray(poRes.data) ? poRes.data : []);
      setVendors(Array.isArray(vRes.data) ? vRes.data : []);
      setIngredients(Array.isArray(iRes.data) ? iRes.data : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load purchase orders'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const lowStockIngredients = React.useMemo(
    () => ingredients.filter((i) => i.quantity <= i.minStockLevel),
    [ingredients]
  );

  const openModal = (prefillLowStock = false) => {
    setFormError(null);
    setVendorId(vendors[0]?._id || '');
    setExpectedDelivery('');
    setNotes('');

    if (prefillLowStock && lowStockIngredients.length > 0) {
      setLineItems(
        lowStockIngredients.map((ing) => ({
          ingredient: ing._id,
          quantityOrdered: Math.max(
            (ing.minStockLevel - ing.quantity) * 2,
            100
          ),
          unit: ing.unit,
          unitPrice: 1,
        }))
      );
    } else if (ingredients.length > 0) {
      setLineItems([
        {
          ingredient: ingredients[0]._id,
          quantityOrdered: 500,
          unit: ingredients[0].unit,
          unitPrice: 1,
        },
      ]);
    } else {
      setLineItems([]);
    }

    setIsOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      await apiClient('/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({
          vendor: vendorId,
          expectedDelivery: expectedDelivery || undefined,
          status: 'Pending',
          items: lineItems,
          notes,
        }),
      });

      setIsOpen(false);
      await loadAll();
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

  const handleUpdateStatus = async (id: string, status: POStatus) => {
    setBusyId(id);

    try {
      await apiClient(`/purchase-orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      await loadAll();
    } catch (err: unknown) {
      alert(
        err instanceof Error ? err.message : 'Failed to update status'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this purchase order?')) return;

    setBusyId(id);

    try {
      await apiClient(`/purchase-orders/${id}`, {
        method: 'DELETE',
      });

      await loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete');
    } finally {
      setBusyId(null);
    }
  };

  const badgeStyle = (status: POStatus) => {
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
  };

  const modalTotal = lineItems.reduce(
    (sum, it) =>
      sum +
      (Number(it.quantityOrdered) || 0) * (Number(it.unitPrice) || 0),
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
            backgroundImage: 'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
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
              Order low-stock ingredients from vendors and automatically replenish inventory upon receipt.
            </p>
          </div>

          {canCreate && (
            <div className="flex flex-wrap items-center gap-2.5">
              {lowStockIngredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => openModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 backdrop-blur-sm transition hover:bg-amber-400/25 sm:text-sm"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>Order {lowStockIngredients.length} Low-Stock Items</span>
                </button>
              )}

              <Button
                type="button"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => openModal(false)}
                className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
              >
                Create Purchase Order
              </Button>
            </div>
          )}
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
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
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
            Showing <strong className="text-emerald-950">{orders.length}</strong> order
            {orders.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span className="break-words">{error}</span>
        </div>
      )}

      {/* Orders List */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Receipt className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Purchase Order Log</span>
          </div>
          {lowStockIngredients.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-semibold whitespace-nowrap text-amber-800">
              {lowStockIngredients.length} low-stock item
              {lowStockIngredients.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <CardContent className="overflow-x-auto p-0">
          {loading ? (
            <div className="flex items-center justify-center p-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
              Loading purchase orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No purchase orders found. Click{' '}
              <strong className="text-slate-800">Create Purchase Order</strong> to order ingredients.
            </div>
          ) : (
            <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50/90">
                <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="whitespace-nowrap px-4 py-3">PO #</th>
                  <th className="whitespace-nowrap px-4 py-3">Vendor</th>
                  <th className="whitespace-nowrap px-4 py-3">Order Date</th>
                  <th className="whitespace-nowrap px-4 py-3">Items Ordered</th>
                  <th className="whitespace-nowrap px-4 py-3">Total (₹)</th>
                  <th className="whitespace-nowrap px-4 py-3">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 text-slate-800">
                {orders.map((po) => (
                  <tr
                    key={po._id}
                    className="transition-colors hover:bg-emerald-50/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {po.poNumber}
                    </td>

                    <td className="px-4 py-3 font-medium text-slate-900">
                      <div className="break-words">{po.vendor?.name || 'Vendor'}</div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                      {new Date(po.orderDate).toISOString().slice(0, 10)}
                    </td>

                    <td className="space-y-0.5 px-4 py-3 text-xs text-slate-700">
                      {po.items.map((it, idx) => {
                        const ingName =
                          typeof it.ingredient === 'object' && it.ingredient
                            ? it.ingredient.name
                            : 'Ingredient';

                        return (
                          <div key={idx} className="break-words">
                            • {ingName}:{' '}
                            <span className="font-mono font-medium text-slate-900">
                              {it.quantityOrdered} {it.unit}
                            </span>
                          </div>
                        );
                      })}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      ₹{po.totalAmount.toLocaleString('en-IN')}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeStyle(
                          po.status
                        )}`}
                      >
                        {po.status}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {canCreate && (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {po.status === 'Pending' && (
                            <button
                              type="button"
                              disabled={busyId === po._id}
                              onClick={() => handleUpdateStatus(po._id, 'Ordered')}
                              className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-50"
                            >
                              <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              Mark Ordered
                            </button>
                          )}

                          {(po.status === 'Pending' || po.status === 'Ordered') && (
                            <button
                              type="button"
                              disabled={busyId === po._id}
                              onClick={() => handleUpdateStatus(po._id, 'Received')}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              Receive Stock
                            </button>
                          )}

                          {po.status !== 'Received' && (
                            <button
                              type="button"
                              disabled={busyId === po._id}
                              onClick={() => handleDelete(po._id)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                              title="Delete PO"
                              aria-label={`Delete purchase order ${po.poNumber}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 id="create-po-modal-title" className="text-base font-bold text-slate-900">
                Create Purchase Order
              </h2>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close modal"
                className="rounded-xl p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Vendor
                  </label>

                  <select
                    required
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">Select vendor...</option>
                    {vendors.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Expected Delivery
                  </label>

                  <input
                    type="date"
                    value={expectedDelivery}
                    onChange={(e) => setExpectedDelivery(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Order Items
                  </label>

                  {ingredients.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLineItems((prev) => [
                          ...prev,
                          {
                            ingredient: ingredients[0]._id,
                            quantityOrdered: 500,
                            unit: ingredients[0].unit,
                            unitPrice: 1,
                          },
                        ])
                      }
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      + Add Ingredient
                    </button>
                  )}
                </div>

                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {lineItems.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 sm:grid-cols-12 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                    >
                      <select
                        aria-label={`Ingredient for line item ${idx + 1}`}
                        value={row.ingredient}
                        onChange={(e) => {
                          const ing = ingredients.find(
                            (i) => i._id === e.target.value
                          );

                          setLineItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    ingredient: e.target.value,
                                    unit: ing?.unit || item.unit,
                                  }
                                : item
                            )
                          );
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:col-span-5"
                      >
                        {ingredients.map((ing) => (
                          <option key={ing._id} value={ing._id}>
                            {ing.name} (Stock: {ing.quantity} {ing.unit})
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={1}
                        step="any"
                        aria-label={`Quantity ordered for line item ${idx + 1}`}
                        placeholder="Qty"
                        value={row.quantityOrdered}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    quantityOrdered: Number(e.target.value),
                                  }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:col-span-3"
                      />

                      <div className="flex items-center gap-1.5 sm:col-span-3">
                        <span className="text-xs font-medium text-slate-400">₹</span>

                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`Unit price for line item ${idx + 1}`}
                          placeholder="Price/unit"
                          value={row.unitPrice}
                          onChange={(e) =>
                            setLineItems((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      unitPrice: Number(e.target.value),
                                    }
                                  : item
                              )
                            )
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>

                      <div className="flex justify-end sm:col-span-1 sm:justify-center">
                        <button
                          type="button"
                          onClick={() =>
                            setLineItems((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remove line item ${idx + 1}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="text-sm font-bold text-slate-900">
                  Order Total:{' '}
                  <span className="font-mono text-emerald-800">
                    ₹{modalTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                  >
                    Cancel
                  </Button>

                  <Button
                    type="submit"
                    disabled={submitting || lineItems.length === 0}
                  >
                    {submitting ? 'Creating...' : 'Create Order'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
