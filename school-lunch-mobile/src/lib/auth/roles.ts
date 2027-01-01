export type UserRole =
  | 'Super Admin'
  | 'Administrator'
  | 'Nutritionist'
  | 'Kitchen Staff'
  | 'Inventory Manager';

// School-assignable roles (kept without Super Admin so staff dropdowns stay safe).
export const USER_ROLES: UserRole[] = [
  'Administrator',
  'Nutritionist',
  'Inventory Manager',
  'Kitchen Staff',
];

export const ALL_USER_ROLES: UserRole[] = ['Super Admin', ...USER_ROLES];

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  schoolId?: string | null;
  schoolName?: string;
  isActive?: boolean;
  emailVerified?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string | null;
  badgeText: string;
  description: string;
}

export interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: string;
  schoolId?: string | null;
  schoolName?: string;
  isActive?: boolean;
  emailVerified?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string | null;
}

export type Permission =
  | 'manage_platform'
  | 'view_dashboard'
  | 'manage_students'
  | 'view_students'
  | 'manage_menus'
  | 'publish_menus'
  | 'view_menus'
  | 'manage_nutrition'
  | 'configure_guidelines'
  | 'view_nutrition'
  | 'manage_inventory'
  | 'record_stock_movement'
  | 'view_inventory'
  | 'manage_vendors'
  | 'view_vendors'
  | 'create_purchase_order'
  | 'approve_purchase_order'
  | 'receive_purchase_order'
  | 'view_purchase_orders'
  | 'record_food_waste'
  | 'view_food_waste'
  | 'view_reports'
  | 'export_reports'
  | 'manage_settings';

export const ROLE_METADATA: Record<
  UserRole,
  { badgeText: string; description: string }
> = {
  'Super Admin': {
    badgeText: 'Platform Owner · All Schools',
    description:
      'Full control over school approvals, onboarding requests, CMS, analytics, and monitoring across all schools.',
  },
  Administrator: {
    badgeText: 'Full School & Staff Access',
    description:
      'Full access to this school’s modules, student records, reports, and staff accounts.',
  },
  Nutritionist: {
    badgeText: 'Menus, Nutrition & Reports',
    description:
      'Plan meals, configure nutrient guidelines, and review nutritional compliance reports.',
  },
  'Inventory Manager': {
    badgeText: 'Stock, Vendors & Purchase Orders',
    description:
      'Manage ingredient inventory, expiry alerts, vendor pricing, and purchase orders.',
  },
  'Kitchen Staff': {
    badgeText: 'Daily Menus, Expiring Prep & Food Waste',
    description:
      'View daily meal schedules, log stock usage, and record kitchen food waste.',
  },
};

const ADMIN_PERMISSIONS: Permission[] = [
  'view_dashboard',
  'manage_students',
  'view_students',
  'manage_menus',
  'publish_menus',
  'view_menus',
  'manage_nutrition',
  'configure_guidelines',
  'view_nutrition',
  'manage_inventory',
  'record_stock_movement',
  'view_inventory',
  'manage_vendors',
  'view_vendors',
  'create_purchase_order',
  'approve_purchase_order',
  'receive_purchase_order',
  'view_purchase_orders',
  'record_food_waste',
  'view_food_waste',
  'view_reports',
  'export_reports',
  'manage_settings',
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  'Super Admin': ['manage_platform', ...ADMIN_PERMISSIONS],
  Administrator: ADMIN_PERMISSIONS,
  Nutritionist: [
    'view_dashboard',
    'manage_menus',
    'publish_menus',
    'view_menus',
    'manage_nutrition',
    'configure_guidelines',
    'view_nutrition',
    'view_reports',
    'export_reports',
  ],
  'Inventory Manager': [
    'view_dashboard',
    'manage_inventory',
    'record_stock_movement',
    'view_inventory',
    'manage_vendors',
    'view_vendors',
    'create_purchase_order',
    'approve_purchase_order',
    'receive_purchase_order',
    'view_purchase_orders',
    'view_reports',
  ],
  'Kitchen Staff': [
    'view_dashboard',
    'view_menus',
    'view_inventory',
    'record_stock_movement',
    'record_food_waste',
    'view_food_waste',
  ],
};

export function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && ALL_USER_ROLES.includes(value as UserRole);
}

export function toUserProfile(raw: BackendUser): UserProfile {
  if (!isValidRole(raw.role)) {
    throw new Error('Server returned an unrecognized user role.');
  }

  const meta = ROLE_METADATA[raw.role];
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: raw.role,
    schoolId: raw.schoolId ?? null,
    schoolName: raw.schoolName,
    isActive: raw.isActive,
    emailVerified: raw.emailVerified,
    lastLoginAt: raw.lastLoginAt ?? null,
    createdAt: raw.createdAt ?? null,
    badgeText: meta.badgeText,
    description: meta.description,
  };
}

export function roleHasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
