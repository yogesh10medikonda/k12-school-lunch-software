'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Plus,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  Star,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FilterPanel } from '@/components/shared/filter-panel';
import { EmptyState } from '@/components/shared/empty-state';
import { TableSkeleton } from '@/components/shared/loading-skeleton';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/components/ui/toast';
import { useRole } from '@/lib/auth/roles';
import {
  useVendors,
  useVendor,
  useCreateVendor,
  useUpdateVendor,
  useDeleteVendor,
} from '@/features/vendors/hooks';
import type {
  Vendor,
  VendorInput,
  VendorStatus,
  VendorMeta,
} from '@/features/vendors/types';
import {
  vendorSchema,
  type VendorFormValues,
} from '@/features/vendors/schemas';
import { AppApiError } from '@/features/vendors/api';

const STATUS_OPTIONS = [
  { label: 'Active', value: 'Active' },
  { label: 'Inactive', value: 'Inactive' },
];

const RATING_OPTIONS = [
  { label: 'No rating', value: '' },
  { label: '5 - Excellent', value: '5' },
  { label: '4 - Very Good', value: '4' },
  { label: '3 - Good', value: '3' },
  { label: '2 - Fair', value: '2' },
  { label: '1 - Poor', value: '1' },
];

const DEFAULT_VALUES: VendorFormValues = {
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  status: 'Active',
  rating: '',
  notes: '',
};

function toFormValues(v: Vendor): VendorFormValues {
  return {
    name: v.name,
    contactPerson: v.contactPerson ?? '',
    email: v.email ?? '',
    phone: v.phone ?? '',
    address: v.address ?? '',
    status: v.status,
    rating: v.rating != null ? String(v.rating) : '',
    notes: v.notes ?? '',
  };
}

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

export default function VendorsPage() {
  const { hasPermission } = useRole();
  const canManage = hasPermission('manage_vendors');
  const toast = useToast();

  const [filters, setFilters] = React.useState({
    search: '',
    status: 'all',
  });
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);

  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<'create' | 'edit'>('create');

  const [deleteTarget, setDeleteTarget] = React.useState<Vendor | null>(null);
  const hydratedEditIdRef = React.useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<VendorFormValues>({
    resolver: zodResolver(vendorSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const {
    data: listData,
    isLoading: listLoading,
    isFetching: listFetching,
    error: listError,
    refetch,
  } = useVendors({
    page,
    limit,
    search: filters.search.trim() || undefined,
    status: filters.status === 'all' ? undefined : (filters.status as VendorStatus),
  });

  const vendorQuery = useVendor(
    open && mode === 'edit' && editId ? editId : undefined
  );
  const createMutation = useCreateVendor();
  const updateMutation = useUpdateVendor();
  const deleteMutation = useDeleteVendor();

  const isMutating =
    isSubmitting || createMutation.isPending || updateMutation.isPending;

  const rawVendors = listData?.data;
  const vendors: Vendor[] = Array.isArray(rawVendors)
    ? (rawVendors as unknown as Vendor[])
    : (listData?.data?.data ?? []);
  const meta: VendorMeta | undefined =
    (listData as unknown as { meta?: VendorMeta })?.meta ?? listData?.data?.meta;

  const totalCount = meta?.total ?? vendors.length;
  const totalPages = Math.max(1, meta?.totalPages || 1);
  const hasActiveFilters = Boolean(filters.search.trim()) || filters.status !== 'all';
  const isEmpty = vendors.length === 0 && !listLoading && !listError;

  const toastRef = React.useRef(toast);
  toastRef.current = toast;

  const listErrorMessage =
    listError instanceof AppApiError
      ? listError.message
      : listError
        ? 'Unable to communicate with the lunch management server.'
        : null;

  React.useEffect(() => {
    if (listErrorMessage) {
      toastRef.current.error('Failed to load vendors', listErrorMessage);
    }
  }, [listErrorMessage]);

  // Clamp page back if deleting the last row on a later page leaves it empty
  React.useEffect(() => {
    if (!listLoading && meta && meta.totalPages > 0 && page > meta.totalPages) {
      setPage(meta.totalPages);
    }
  }, [listLoading, meta, page]);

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
      status: 'all',
    });
  };

  const openCreate = () => {
    hydratedEditIdRef.current = null;
    setMode('create');
    setEditId(null);
    reset(DEFAULT_VALUES);
    setOpen(true);
  };

  const openEdit = (vendor: Vendor) => {
    hydratedEditIdRef.current = null;
    setMode('edit');
    setEditId(vendor._id);
    reset(toFormValues(vendor));
    setOpen(true);
  };

  const closeModal = () => {
    if (isMutating) return;
    hydratedEditIdRef.current = null;
    setOpen(false);
    setEditId(null);
    setMode('create');
    reset(DEFAULT_VALUES);
  };

  // Hydrate once from fresh server response without overwriting user edits
  React.useEffect(() => {
    if (
      open &&
      editId &&
      mode === 'edit' &&
      vendorQuery.data?.data &&
      hydratedEditIdRef.current !== editId &&
      !isDirty
    ) {
      hydratedEditIdRef.current = editId;
      reset(toFormValues(vendorQuery.data.data));
    }
  }, [open, editId, mode, vendorQuery.data?.data, isDirty, reset]);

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
            setError(field as keyof VendorFormValues, {
              type: 'server',
              message: fields[field],
            })
          );
          return;
        }
        if (error.statusCode === 409) {
          setError('name', {
            type: 'server',
            message: error.message || 'A vendor with this name already exists.',
          });
          return;
        }
        if (error.statusCode === 404) {
          toast.error('Not found', 'The requested vendor could not be found.');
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

  const onSubmit = async (data: VendorFormValues) => {
    if (isMutating) return;

    const payload: VendorInput = {
      name: data.name.trim(),
      contactPerson: data.contactPerson?.trim() || undefined,
      email: data.email?.trim() || undefined,
      phone: data.phone?.trim() || undefined,
      address: data.address?.trim() || undefined,
      status: data.status,
      rating:
        data.rating !== undefined && data.rating !== '' && data.rating !== null
          ? Number(data.rating)
          : undefined,
      notes: data.notes?.trim() || undefined,
    };

    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(payload);
      } else if (editId) {
        await updateMutation.mutateAsync({ id: editId, payload });
      }
      hydratedEditIdRef.current = null;
      setOpen(false);
      setEditId(null);
      setMode('create');
      reset(DEFAULT_VALUES);
    } catch (error) {
      handleSubmitError(error);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget._id);
    } catch {
      // useDeleteVendor already shows the toast (404 / network).
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
      {/* Jet Matte Obsidian Hero Banner */}
      <div className="relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#0d0d0e]/82 p-6 text-stone-100 shadow-lg shadow-black/40 backdrop-blur-sm sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5ce6a5]/55 to-transparent"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5ce6a5]/25 bg-[#5ce6a5]/10 px-3 py-1 text-[11px] font-semibold text-[#5ce6a5]">
              <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              Procurement &amp; Suppliers
            </span>
            <h1 className="break-words font-[family-name:var(--font-fraunces)] text-[clamp(1.4rem,3vw,2rem)] font-bold tracking-tight text-stone-100">
              Vendor Directory &amp; Price Comparisons
            </h1>
            <p className="max-w-2xl break-words text-xs text-stone-400 sm:text-sm">
              Maintain suppliers, contracts, price-per-unit comparisons, and catalogs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={listLoading || listFetching}
              aria-label="Refresh vendor directory"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-stone-200 transition hover:border-[#5ce6a5]/45 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${listFetching && !listLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{listFetching && !listLoading ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            {canManage && (
              <Button
                type="button"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={openCreate}
                className="bg-[#5ce6a5] font-semibold text-[#050806] shadow-sm hover:bg-[#7ef0b9] focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-[#070707]"
              >
                Add Supplier
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="min-w-0">
        <FilterPanel
          searchQuery={filters.search}
          onSearchChange={(val) => setFiltersAndResetPage({ search: val })}
          searchPlaceholder="Search by vendor name or contact person..."
          filters={[
            {
              key: 'status',
              label: 'Status',
              options: STATUS_OPTIONS.map((opt) => ({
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

      {/* Inline Load Error Banner */}
      {listErrorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200 backdrop-blur-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span className="break-words">{listErrorMessage}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={listLoading || listFetching}
            className="shrink-0 border-rose-400/35 bg-transparent text-rose-200 hover:bg-rose-500/20 hover:text-rose-100"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Vendors Directory Table */}
      <Card className="overflow-hidden rounded-xl border-white/[0.09] bg-[#0d0d0e]/82 shadow-xl shadow-black/45 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-4">
          <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-stone-100">
            <Building2 className="h-4 w-4 shrink-0 text-[#5ce6a5]" aria-hidden="true" />
            <span className="break-words">Supplier Directory</span>
          </div>
          {!listLoading && !listErrorMessage && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#5ce6a5]/25 bg-[#5ce6a5]/10 px-3 py-0.5 text-xs font-medium whitespace-nowrap text-stone-300">
              <strong className="tabular-nums text-[#5ce6a5]">
                {totalCount.toLocaleString('en-IN')}
              </strong>{' '}
              supplier{totalCount === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <CardContent className="p-0">
          {listLoading ? (
            <div className="p-6">
              <TableSkeleton rows={6} columns={canManage ? 7 : 6} />
            </div>
          ) : listErrorMessage && vendors.length === 0 ? (
            <div className="p-12 text-center text-sm text-stone-400">
              Could not load suppliers right now. Use <strong className="text-stone-100">Retry</strong> above to reconnect.
            </div>
          ) : isEmpty ? (
            <EmptyState
              icon={Building2}
              title={hasActiveFilters ? 'No matching vendors' : 'No vendors yet'}
              description={
                hasActiveFilters
                  ? 'No vendors match the current search or status filters. Try clearing your filters.'
                  : canManage
                    ? 'Add your first supplier to track contacts, ratings, and procurement details.'
                    : 'No suppliers have been added to the directory yet.'
              }
              actionLabel={
                hasActiveFilters
                  ? 'Reset Filters'
                  : canManage
                    ? 'Add Supplier'
                    : undefined
              }
              onAction={
                hasActiveFilters
                  ? handleResetFilters
                  : canManage
                    ? openCreate
                    : undefined
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse divide-y divide-white/[0.07] text-left text-sm">
                  <thead className="bg-white/[0.03]">
                    <tr className="text-xs font-semibold uppercase tracking-wide text-stone-400">
                      <th className="whitespace-nowrap px-4 py-3">Vendor Name</th>
                      <th className="whitespace-nowrap px-4 py-3">Contact Person</th>
                      <th className="whitespace-nowrap px-4 py-3">Contact Info</th>
                      <th className="whitespace-nowrap px-4 py-3">Address</th>
                      <th className="whitespace-nowrap px-4 py-3">Rating</th>
                      <th className="whitespace-nowrap px-4 py-3">Status</th>
                      {canManage && (
                        <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07] text-stone-300">
                    {vendors.map((vendor) => (
                      <tr
                        key={vendor._id}
                        className="transition-colors hover:bg-[#5ce6a5]/[0.06]"
                      >
                        <td className="px-4 py-3 font-semibold text-stone-100">
                          <div className="break-words">{vendor.name}</div>
                        </td>
                        <td className="px-4 py-3 text-stone-300">
                          <div className="break-words">{vendor.contactPerson || '—'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="break-all text-stone-200">
                            {vendor.email || '—'}
                          </div>
                          {vendor.phone && (
                            <div className="font-mono text-xs tabular-nums text-stone-400">
                              {vendor.phone}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-stone-300">
                          <div className="max-w-xs break-words text-xs sm:text-sm">
                            {vendor.address || '—'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {vendor.rating != null && vendor.rating > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-300">
                              <Star
                                className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400"
                                aria-hidden="true"
                              />
                              {vendor.rating} / 5
                            </span>
                          ) : (
                            <span className="text-stone-500">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge status={vendor.status} />
                        </td>
                        {canManage && (
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openEdit(vendor)}
                                aria-label={`Edit ${vendor.name}`}
                                className="border-white/15 bg-white/[0.04] text-stone-200 hover:border-[#5ce6a5]/45 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5] focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0e]"
                              >
                                <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => setDeleteTarget(vendor)}
                                aria-label={`Delete ${vendor.name}`}
                                className="focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0e]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {meta && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-white/[0.025] px-5 py-3.5 text-xs text-stone-400">
                  <div className="tabular-nums">
                    Showing{' '}
                    <span className="font-semibold text-stone-100">
                      {(meta.total === 0 ? 0 : Math.min((page - 1) * limit + 1, meta.total)).toLocaleString('en-IN')}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-stone-100">
                      {Math.min(page * limit, meta.total).toLocaleString('en-IN')}
                    </span>{' '}
                    of{' '}
                    <span className="font-semibold text-stone-100">
                      {meta.total.toLocaleString('en-IN')}
                    </span>{' '}
                    vendor{meta.total === 1 ? '' : 's'}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setPage((p) => Math.max(p - 1, 1))}
                      disabled={page <= 1 || listFetching}
                      aria-label="Previous page"
                      className="border-white/15 bg-white/[0.04] text-stone-200 hover:border-[#5ce6a5]/45 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <span className="whitespace-nowrap px-2 font-medium tabular-nums text-stone-300">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                      disabled={page >= totalPages || listFetching}
                      aria-label="Next page"
                      className="border-white/15 bg-white/[0.04] text-stone-200 hover:border-[#5ce6a5]/45 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5]"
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

      {/* Create / Edit Vendor Modal */}
      <Modal
        isOpen={open}
        onClose={closeModal}
        title={mode === 'create' ? 'Add Supplier' : 'Edit Supplier'}
        description={
          mode === 'create'
            ? 'Add a new vendor record. Contact and rating information is stored securely.'
            : 'Update the vendor record. Changes are saved to the backend.'
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {mode === 'edit' && vendorQuery.isFetching && (
            <div className="flex items-center gap-2 rounded-xl border border-[#5ce6a5]/25 bg-[#5ce6a5]/10 px-3 py-2 text-xs text-[#d8ffec]">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#5ce6a5]" aria-hidden="true" />
              <span>Syncing latest vendor details…</span>
            </div>
          )}

          {mode === 'edit' && vendorQuery.isError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              <span>Could not refresh latest record from server; showing current table values.</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <label
                htmlFor="vendor-name"
                className="block text-xs font-semibold text-stone-300"
              >
                Vendor name <span className="ml-0.5 text-rose-400">*</span>
              </label>
              <Input
                id="vendor-name"
                {...register('name')}
                placeholder="e.g. Sysco Food Services"
                error={errors.name?.message}
              />
              {errors.name && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="vendor-contact-person"
                className="block text-xs font-semibold text-stone-300"
              >
                Contact person
              </label>
              <Input
                id="vendor-contact-person"
                {...register('contactPerson')}
                placeholder="e.g. John Doe"
                error={errors.contactPerson?.message}
              />
              {errors.contactPerson && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.contactPerson.message}
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="vendor-email"
                className="block text-xs font-semibold text-stone-300"
              >
                Email
              </label>
              <Input
                id="vendor-email"
                {...register('email')}
                type="email"
                placeholder="e.g. orders@sysco.com"
                error={errors.email?.message}
              />
              {errors.email && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="vendor-phone"
                className="block text-xs font-semibold text-stone-300"
              >
                Phone
              </label>
              <Input
                id="vendor-phone"
                {...register('phone')}
                placeholder="e.g. (555) 123-4567"
                error={errors.phone?.message}
              />
              {errors.phone && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="vendor-rating"
                className="block text-xs font-semibold text-stone-300"
              >
                Rating
              </label>
              <Select
                id="vendor-rating"
                {...register('rating')}
                error={errors.rating?.message}
              >
                {RATING_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#0e0e10] text-stone-100">
                    {opt.label}
                  </option>
                ))}
              </Select>
              {errors.rating && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.rating.message}
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <label
                htmlFor="vendor-address"
                className="block text-xs font-semibold text-stone-300"
              >
                Address
              </label>
              <Input
                id="vendor-address"
                {...register('address')}
                placeholder="e.g. 123 Industrial Parkway, Suite 100"
                error={errors.address?.message}
              />
              {errors.address && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.address.message}
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <label
                htmlFor="vendor-status"
                className="block text-xs font-semibold text-stone-300"
              >
                Status
              </label>
              <Select
                id="vendor-status"
                {...register('status')}
                error={errors.status?.message}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#0e0e10] text-stone-100">
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <label
                htmlFor="vendor-notes"
                className="block text-xs font-semibold text-stone-300"
              >
                Notes
              </label>
              <Input
                id="vendor-notes"
                {...register('notes')}
                placeholder="e.g. Delivery on Tuesday and Thursday mornings only."
                error={errors.notes?.message}
              />
              {errors.notes && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errors.notes.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={closeModal}
              disabled={isMutating}
              className="border-white/15 bg-white/[0.04] text-stone-200 hover:border-white/25 hover:bg-white/[0.08] hover:text-stone-100"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isMutating}
              loadingText={mode === 'create' ? 'Adding…' : 'Saving…'}
              disabled={isMutating}
              className="bg-[#5ce6a5] font-semibold text-[#050806] hover:bg-[#7ef0b9]"
            >
              {mode === 'create' ? 'Add Supplier' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(null);
        }}
        onConfirm={executeDelete}
        title="Delete Vendor"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Existing purchase orders referencing this vendor may lose contact details.`}
        confirmLabel="Delete Vendor"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}