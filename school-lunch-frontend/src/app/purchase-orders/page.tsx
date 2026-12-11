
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

  const handleUpdateStatus = async (
    id: string,
    status: POStatus
  ) => {
    setBusyId(id);

    try {
      await apiClient(`/purchase-orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      await loadAll();
    } catch (err: unknown) {
      alert(
        err instanceof Error
          ? err.message
          : 'Failed to update status'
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
      alert(
        err instanceof Error ? err.message : 'Failed to delete'
      );
    } finally {
      setBusyId(null);
    }
  };

  const badgeStyle = (status: POStatus) => {
    switch (status) {
      case 'Received':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Ordered':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Cancelled':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  const modalTotal = lineItems.reduce(
    (sum, it) =>
      sum +
      (Number(it.quantityOrdered) || 0) *
        (Number(it.unitPrice) || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Purchase Orders & Receiving
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Order low-stock ingredients from vendors and automatically replenish inventory upon receipt.
          </p>
        </div>

        {canCreate && (
          <div className="flex flex-wrap items-center gap-2">
            {lowStockIngredients.length > 0 && (
              <Button
                variant="outline"
                leftIcon={<Sparkles className="w-4 h-4 text-amber-600" />}
                onClick={() => openModal(true)}
              >
                Order {lowStockIngredients.length} Low-Stock Items
              </Button>
            )}

            <Button
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => openModal(false)}
            >
              Create Purchase Order
            </Button>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(['', 'Pending', 'Ordered', 'Received', 'Cancelled'] as const).map(
          (st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                statusFilter === st
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {st || 'All Orders'}
            </button>
          )
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders List */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-10 flex justify-center text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
              Loading purchase orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No purchase orders found. Click{' '}
              <strong>Create Purchase Order</strong> to order ingredients.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4">PO #</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Order Date</th>
                  <th className="py-3 px-4">Items Ordered</th>
                  <th className="py-3 px-4">Total (₹)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {orders.map((po) => (
                  <tr
                    key={po._id}
                    className="hover:bg-slate-50/60"
                  >
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {po.poNumber}
                    </td>

                    <td className="py-3 px-4 text-slate-800">
                      {po.vendor?.name || 'Vendor'}
                    </td>

                    <td className="py-3 px-4 text-slate-600">
                      {new Date(po.orderDate).toISOString().slice(0, 10)}
                    </td>

                    <td className="py-3 px-4 text-xs text-slate-700 space-y-0.5">
                      {po.items.map((it, idx) => {
                        const ingName =
                          typeof it.ingredient === 'object' &&
                          it.ingredient
                            ? it.ingredient.name
                            : 'Ingredient';

                        return (
                          <div key={idx}>
                            • {ingName}: {it.quantityOrdered} {it.unit}
                          </div>
                        );
                      })}
                    </td>

                    <td className="py-3 px-4 font-semibold text-slate-900">
                      ₹{po.totalAmount.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeStyle(
                          po.status
                        )}`}
                      >
                        {po.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      {canCreate && (
                        <div className="inline-flex items-center gap-1.5">
                          {po.status === 'Pending' && (
                            <button
                              type="button"
                              disabled={busyId === po._id}
                              onClick={() =>
                                handleUpdateStatus(po._id, 'Ordered')
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs hover:bg-blue-700 disabled:opacity-50"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              Mark Ordered
                            </button>
                          )}

                          {(po.status === 'Pending' ||
                            po.status === 'Ordered') && (
                            <button
                              type="button"
                              disabled={busyId === po._id}
                              onClick={() =>
                                handleUpdateStatus(po._id, 'Received')
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white text-xs hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Receive Stock
                            </button>
                          )}

                          {po.status !== 'Received' && (
                            <button
                              type="button"
                              disabled={busyId === po._id}
                              onClick={() => handleDelete(po._id)}
                              className="p-1 text-slate-400 hover:text-red-600"
                              title="Delete PO"
                            >
                              <Trash2 className="w-4 h-4" />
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
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900">
                Create Purchase Order
              </h2>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Vendor
                  </label>

                  <select
                    required
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select vendor...</option>
                    {vendors.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expected Delivery
                  </label>

                  <input
                    type="date"
                    value={expectedDelivery}
                    onChange={(e) =>
                      setExpectedDelivery(e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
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
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      + Add Ingredient
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {lineItems.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <select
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
                        className="col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                        className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />

                      <div className="col-span-3 flex items-center gap-1">
                        <span className="text-xs text-slate-400">₹</span>

                        <input
                          type="number"
                          min={0}
                          step="any"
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
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setLineItems((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="col-span-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="text-sm font-bold text-slate-900">
                  Order Total: ₹{modalTotal.toLocaleString('en-IN')}
                </div>

                <div className="flex gap-2">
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
