import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  apiClient,
  clearActiveSchool,
  clearAuthToken,
  getAuthToken,
  onAuthExpired,
  setActiveSchool,
  setAuthToken,
} from '@/lib/api/client';
import {
  BackendUser,
  Permission,
  roleHasPermission,
  toUserProfile,
  UserProfile,
  UserRole,
} from '@/lib/auth/roles';

interface LoginPayload {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: BackendUser;
}

interface AuthContextValue {
  user: UserProfile | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<UserProfile | null>;
  hasPermission: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSessionState = useCallback(async () => {
    await Promise.all([clearAuthToken(), clearActiveSchool()]);
    setUser(null);
  }, []);

  const refreshSession = useCallback(async (): Promise<UserProfile | null> => {
    const token = await getAuthToken();
    if (!token) {
      await clearActiveSchool();
      setUser(null);
      return null;
    }

    try {
      const res = await apiClient<BackendUser>('/auth/me', {
        method: 'GET',
        skipAuthExpiredEvent: true,
      });
      const profile = toUserProfile(res.data);
      if (profile.role !== 'Super Admin') {
        await clearActiveSchool();
      }
      setUser(profile);
      return profile;
    } catch {
      await clearSessionState();
      return null;
    }
  }, [clearSessionState]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await refreshSession();
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshSession]);

  useEffect(() => {
    return onAuthExpired(() => {
      void clearSessionState();
    });
  }, [clearSessionState]);

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await apiClient<LoginPayload>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, password }),
        skipAuthExpiredEvent: true,
      });

      const profile = toUserProfile(res.data.user);
      await setAuthToken(res.data.token);
      if (profile.role !== 'Super Admin') {
        await clearActiveSchool();
      } else if (profile.schoolId) {
        await setActiveSchool(profile.schoolId, profile.schoolName);
      }

      setUser(profile);
      return profile;
    },
    []
  );

  const logout = useCallback(async () => {
    await clearSessionState();
  }, [clearSessionState]);

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!user) return false;
      return roleHasPermission(user.role, permission);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role ?? null,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        refreshSession,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
