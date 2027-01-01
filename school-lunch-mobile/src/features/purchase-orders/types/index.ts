export type POStatus = 'Draft' | 'Pending' | 'Ordered' | 'Received' | 'Cancelled';

export type POUnit = 'g' | 'ml' | 'piece';

export const PO_STATUSES: POStatus[] = [
  'Draft',
  'Pending',
  'Ordered',
  'Received',
  'Cancelled',
];

export const PO_UNITS: POUnit[] = ['g', 'ml', 'piece'];

export interface VendorSummary {
  _id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
}

export interface VendorOption extends VendorSummary {
  email?: string;
}

export interface POIngredientRef {
  _id: string;
  name: string;
  unit: POUnit | string;
  quantity?: number;
  minStockLevel?: number;
}

export interface IngredientOption {
  _id: string;
  name: string;
  unit: POUnit | string;
  quantity?: number;
  minStockLevel?: number;
}

export interface POItem {
  ingredient: POIngredientRef | string;
  quantityOrdered: number;
  unit: POUnit;
  unitPrice: number;
}

export interface PurchaseOrder {
  _id: string;
  schoolId?: string | null;
  poNumber: string;
  vendor: VendorSummary | string;
  orderDate?: string;
  expectedDelivery?: string | null;
  receivedDate?: string | null;
  status: POStatus;
  items: POItem[];
  totalAmount: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePOItemInput {
  ingredient: string;
  quantityOrdered: number;
  unit: POUnit;
  unitPrice: number;
}

export interface CreatePOInput {
  vendor: string;
  expectedDelivery?: string | null;
  status: POStatus;
  items: CreatePOItemInput[];
  notes?: string;
}

export interface ListPurchaseOrdersParams {
  status?: POStatus;
  limit?: number;
}