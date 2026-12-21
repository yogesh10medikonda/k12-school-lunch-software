'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient, AppApiError, setActiveSchoolId } from '@/lib/api/client';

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

interface LoginPayload {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: BackendUser;
}

const LEGACY_KEYS = [
  'k12_active_role',
  'k12_is_authenticated',
  'k12_admin_session',
  'k12_staff_profiles',
  'k12_logged_out',
];

function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && ALL_USER_ROLES.includes(value as UserRole);
}

function toUserProfile(raw: BackendUser): UserProfile {
  if (!isValidRole(raw.role)) {
    throw new Error('Server returned an unrecognized user role.');
  }
  const meta = ROLE_METADATA[raw.role];
  return {
    id: String(raw.id),
    name: raw.name || raw.email || 'Staff User',
    email: raw.email || '',
    role: raw.role,
    schoolId: raw.schoolId ?? null,
    schoolName:
      raw.schoolName ||
      (raw.role === 'Super Admin' ? 'NutriKitchen OS (All Schools)' : 'NutriKitchen School'),
    isActive: raw.isActive,
    emailVerified:
      typeof raw.emailVerified === 'boolean' ? raw.emailVerified : undefined,
    lastLoginAt: raw.lastLoginAt ?? null,
    createdAt: raw.createdAt ?? null,
    badgeText: meta.badgeText,
    description: meta.description,
  };
}

function clearLegacyMockKeys() {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function readStoredToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem('token') || localStorage.getItem('authToken') || '';
  } catch {
    return '';
  }
}

function saveToken(token: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('token', token);
    localStorage.removeItem('authToken');
    clearLegacyMockKeys();
  } catch {
    // ignore storage errors
  }
}

function clearStoredAuth() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('authToken');
    clearLegacyMockKeys();
  } catch {
    // ignore storage errors
  }
}

interface RoleContextType {
  user: UserProfile | null;
  currentUser: UserProfile | null;
  activeRole: UserRole;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  isAdminSession: boolean;
  isReady: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<UserProfile>;
  logout: () => void;
  refreshSession: () => Promise<UserProfile | null>;
  applyAuthSession: (token: string, rawUser: BackendUser) => UserProfile;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const sessionSeqRef = useRef(0);

  const logout = useCallback(() => {
    sessionSeqRef.current += 1;
    clearStoredAuth();
    setActiveSchoolId(null);
    setUser(null);
    setIsAuthenticated(false);
    setAuthError(null);
    queryClient.clear();
  }, [queryClient]);

  const refreshSession = useCallback(async (): Promise<UserProfile | null> => {
    const reqSeq = ++sessionSeqRef.current;
    clearLegacyMockKeys();

    const token = readStoredToken();
    if (!token) {
      if (reqSeq === sessionSeqRef.current) {
        setUser(null);
        setIsAuthenticated(false);
      }
      return null;
    }

    try {
      const res = await apiClient<BackendUser>('/auth/me');
      if (reqSeq !== sessionSeqRef.current) return null;

      const profile = toUserProfile(res.data);
      setUser(profile);
      setIsAuthenticated(true);
      setAuthError(null);
      return profile;
    } catch (err) {
      if (reqSeq !== sessionSeqRef.current) return null;

      const isUnauthorized =
        err instanceof AppApiError &&
        (err.statusCode === 401 || err.statusCode === 403);

      if (isUnauthorized) {
        clearStoredAuth();
        setActiveSchoolId(null);
        queryClient.clear();
        setAuthError('Your session has expired. Please sign in again.');
      } else {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Could not verify your session with the server.'
        );
      }

      setUser(null);
      setIsAuthenticated(false);
      return null;
    }
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshSession();
      if (active) setIsReady(true);
    })();
    return () => {
      active = false;
    };
  }, [refreshSession]);

  useEffect(() => {
    const handleAuthExpired = () => {
      sessionSeqRef.current += 1;
      clearStoredAuth();
      setActiveSchoolId(null);
      setUser(null);
      setIsAuthenticated(false);
      setAuthError('Your session has expired. Please sign in again.');
      queryClient.clear();
    };
    window.addEventListener('nk:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('nk:auth-expired', handleAuthExpired);
  }, [queryClient]);

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      const reqSeq = ++sessionSeqRef.current;
      setAuthError(null);

      const res = await apiClient<LoginPayload>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      const token = res.data?.token;
      const rawUser = res.data?.user;
      if (!token || !rawUser) {
        throw new Error('Server returned an incomplete login response.');
      }

      const profile = toUserProfile(rawUser);
      if (reqSeq !== sessionSeqRef.current) {
        return profile;
      }

      saveToken(token);
      setActiveSchoolId(null);
      queryClient.clear();
      setUser(profile);
      setIsAuthenticated(true);
      setIsReady(true);
      return profile;
    },
    [queryClient]
  );

  const applyAuthSession = useCallback(
    (token: string, rawUser: BackendUser): UserProfile => {
      sessionSeqRef.current += 1;
      const profile = toUserProfile(rawUser);
      saveToken(token);
      setUser(profile);
      setIsAuthenticated(true);
      setIsReady(true);
      setAuthError(null);
      return profile;
    },
    []
  );

  const activeRole: UserRole = user?.role ?? 'Kitchen Staff';
  const isSuperAdmin = isAuthenticated && user?.role === 'Super Admin';
  const isAdminSession =
    isAuthenticated &&
    (user?.role === 'Administrator' || user?.role === 'Super Admin');

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!isAuthenticated || !user) return false;
      return ROLE_PERMISSIONS[user.role].includes(permission);
    },
    [isAuthenticated, user]
  );

  const hasAnyPermission = useCallback(
    (permissions: Permission[]): boolean => {
      if (!isAuthenticated || !user) return false;
      return permissions.some((permission) =>
        ROLE_PERMISSIONS[user.role].includes(permission)
      );
    },
    [isAuthenticated, user]
  );

  return (
    <RoleContext.Provider
      value={{
        user,
        currentUser: user,
        activeRole,
        isAuthenticated,
        isSuperAdmin,
        isAdminSession,
        isReady,
        authError,
        login,
        logout,
        refreshSession,
        applyAuthSession,
        hasPermission,
        hasAnyPermission,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextType {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
}