
'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
} from 'react';

export type UserRole =
  | 'Administrator'
  | 'Nutritionist'
  | 'Kitchen Staff'
  | 'Inventory Manager';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  schoolName: string;
  pin?: string;
  badgeText: string;
  description: string;
}

export type Permission =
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

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  Administrator: [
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
  ],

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

export const MOCK_USERS: Record<UserRole, UserProfile> = {
  Administrator: {
    id: 'usr_admin_01',
    name: 'Eleanor Vance',
    email: 'admin@schoollunch.edu',
    role: 'Administrator',
    schoolName: 'Lincoln Unified School District',
    pin: '1234',
    badgeText: 'Full System & Student Roster Access',
    description:
      'Unrestricted access to all modules, student ID/class records, staff registration, and role switching.',
  },

  Nutritionist: {
    id: 'usr_nutr_02',
    name: 'Dr. Marcus Chen, RD',
    email: 'nutrition@schoollunch.edu',
    role: 'Nutritionist',
    schoolName: 'Lincoln Unified School District',
    pin: '2222',
    badgeText: 'Menus, Nutrition & Reports',
    description:
      'Plan weekly/monthly/yearly meals, configure nutrient guidelines, and audit compliance.',
  },

  'Inventory Manager': {
    id: 'usr_inv_03',
    name: 'Sarah Jenkins',
    email: 'inventory@schoollunch.edu',
    role: 'Inventory Manager',
    schoolName: 'Lincoln Unified School District',
    pin: '3333',
    badgeText: 'Stock, Vendors & Purchase Orders',
    description:
      'Control ingredient stock, expiry alerts, vendor pricing, and purchase order receiving.',
  },

  'Kitchen Staff': {
    id: 'usr_kitch_04',
    name: 'Chef Mateo Rodriguez',
    email: 'kitchen@schoollunch.edu',
    role: 'Kitchen Staff',
    schoolName: 'Lincoln Unified School District',
    pin: '4444',
    badgeText: 'Daily Menus, Expiring Prep & Food Waste',
    description:
      'View daily meal schedules, use expiring stock first, and log daily kitchen food waste.',
  },
};

interface RoleContextType {
  activeRole: UserRole;
  isAuthenticated: boolean;
  isAdminSession: boolean;
  isReady: boolean;
  usersByRole: Record<UserRole, UserProfile>;

  setActiveRole: (role: UserRole) => void;
  loginAs: (role: UserRole) => void;

  switchRoleWithPin: (
    targetRole: UserRole,
    pin?: string
  ) => { ok: boolean; message?: string };

  logout: () => void;

  registerSchoolAdmin: (
    schoolName: string,
    adminName: string,
    adminEmail: string,
    pin?: string
  ) => void;

  updateStaffAccount: (
    role: UserRole,
    updates: {
      name: string;
      email: string;
      pin?: string;
    }
  ) => void;

  currentUser: UserProfile;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeRole, setActiveRoleState] =
    useState<UserRole>('Administrator');

  const [isAuthenticated, setIsAuthenticated] =
    useState<boolean>(false);

  const [isAdminSession, setIsAdminSession] =
    useState<boolean>(false);

  const [isReady, setIsReady] = useState<boolean>(false);

  const [usersByRole, setUsersByRole] =
    useState<Record<UserRole, UserProfile>>(MOCK_USERS);

  useEffect(() => {
    const savedRole = localStorage.getItem(
      'k12_active_role'
    ) as UserRole | null;

    const isAuth =
      localStorage.getItem('k12_is_authenticated') === 'true';

    const adminSess =
      localStorage.getItem('k12_admin_session') === 'true';

    const savedProfiles =
      localStorage.getItem('k12_staff_profiles');

    if (
      savedRole &&
      Object.keys(ROLE_PERMISSIONS).includes(savedRole)
    ) {
      setActiveRoleState(savedRole);
    }

    setIsAuthenticated(isAuth);
    setIsAdminSession(adminSess);

    if (savedProfiles) {
      try {
        setUsersByRole((prev) => ({
          ...prev,
          ...JSON.parse(savedProfiles),
        }));
      } catch {
        console.error('Could not load saved staff profiles.');
      }
    }

    setIsReady(true);
  }, []);

  const persistProfiles = (
    next: Record<UserRole, UserProfile>
  ) => {
    setUsersByRole(next);
    localStorage.setItem(
      'k12_staff_profiles',
      JSON.stringify(next)
    );
  };

  const loginAs = (role: UserRole) => {
    const adminMaster = role === 'Administrator';

    setActiveRoleState(role);
    setIsAuthenticated(true);
    setIsAdminSession(adminMaster);

    localStorage.setItem('k12_active_role', role);
    localStorage.setItem('k12_is_authenticated', 'true');
    localStorage.setItem(
      'k12_admin_session',
      adminMaster ? 'true' : 'false'
    );

    localStorage.removeItem('k12_logged_out');
  };

  // Always require the target role's PIN when switching roles.
  // This applies to Administrators as well as all other roles.
  const switchRoleWithPin = (
    targetRole: UserRole,
    pin?: string
  ): { ok: boolean; message?: string } => {
    if (targetRole === activeRole) {
      return { ok: true };
    }

    const targetProfile =
      usersByRole[targetRole] ?? MOCK_USERS[targetRole];

    const expectedPin = targetProfile.pin || '1234';

    if (!pin || pin.trim() !== expectedPin) {
      return {
        ok: false,
        message: `Enter the PIN for ${targetRole} to switch.`,
      };
    }

    setActiveRoleState(targetRole);
    setIsAuthenticated(true);
    setIsAdminSession(targetRole === 'Administrator');

    localStorage.setItem('k12_active_role', targetRole);
    localStorage.setItem('k12_is_authenticated', 'true');

    localStorage.setItem(
      'k12_admin_session',
      targetRole === 'Administrator' ? 'true' : 'false'
    );

    return { ok: true };
  };

  const setActiveRole = (role: UserRole) => {
    switchRoleWithPin(role);
  };

  const logout = () => {
    setIsAuthenticated(false);
    setIsAdminSession(false);

    localStorage.setItem('k12_is_authenticated', 'false');
    localStorage.setItem('k12_admin_session', 'false');
    localStorage.setItem('k12_logged_out', 'true');
  };

  // Registers the school Administrator during onboarding.
  // The Administrator must sign in through the login page.
  const registerSchoolAdmin = (
    schoolName: string,
    adminName: string,
    adminEmail: string,
    pin = '1234'
  ) => {
    const updated: Record<UserRole, UserProfile> = {
      ...usersByRole,
    };

    (Object.keys(updated) as UserRole[]).forEach((role) => {
      updated[role] = {
        ...updated[role],
        schoolName,
      };
    });

    updated.Administrator = {
      ...updated.Administrator,
      name: adminName,
      email: adminEmail,
      schoolName,
      pin,
    };

    persistProfiles(updated);

    setActiveRoleState('Administrator');
    setIsAuthenticated(false);
    setIsAdminSession(false);

    localStorage.setItem(
      'k12_active_role',
      'Administrator'
    );

    localStorage.setItem(
      'k12_is_authenticated',
      'false'
    );

    localStorage.setItem(
      'k12_admin_session',
      'false'
    );
  };

  const updateStaffAccount = (
    role: UserRole,
    updates: {
      name: string;
      email: string;
      pin?: string;
    }
  ) => {
    const updated: Record<UserRole, UserProfile> = {
      ...usersByRole,

      [role]: {
        ...usersByRole[role],
        name: updates.name,
        email: updates.email,
        pin:
          updates.pin ||
          usersByRole[role].pin ||
          '1234',
      },
    };

    persistProfiles(updated);
  };

  const currentUser =
    usersByRole[activeRole] ?? MOCK_USERS[activeRole];

  const hasPermission = (
    permission: Permission
  ): boolean => {
    return ROLE_PERMISSIONS[activeRole].includes(permission);
  };

  const hasAnyPermission = (
    permissions: Permission[]
  ): boolean => {
    return permissions.some((permission) =>
      hasPermission(permission)
    );
  };

  return (
    <RoleContext.Provider
      value={{
        activeRole,
        isAuthenticated,
        isAdminSession,
        isReady,
        usersByRole,
        setActiveRole,
        loginAs,
        switchRoleWithPin,
        logout,
        registerSchoolAdmin,
        updateStaffAccount,
        currentUser,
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
    throw new Error(
      'useRole must be used within a RoleProvider'
    );
  }

  return context;
}
