import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { apiFetch, ApiClientError } from '../lib/api';
import type { MeResponse, User } from '../lib/types';

interface RegisterInput {
  email: string;
  password: string;
  username: string;
  ingame_name: string;
}

interface AuthContextValue {
  user: User | null;
  ownedItems: string[];
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setOwnedItems: (items: string[]) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ownedItems, setOwnedItems] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch<MeResponse>('/api/auth/me');
      setUser(data.user);
      setOwnedItems(data.owned_items ?? []);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setUser(null);
        setOwnedItems([]);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<MeResponse>('/api/auth/me');
        if (cancelled) return;
        setUser(data.user);
        setOwnedItems(data.owned_items ?? []);
      } catch {
        if (!cancelled) {
          setUser(null);
          setOwnedItems([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<MeResponse>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setUser(data.user);
    setOwnedItems(data.owned_items ?? []);
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await apiFetch<MeResponse>('/api/auth/register', {
      method: 'POST',
      body: input,
    });
    setUser(data.user);
    setOwnedItems(data.owned_items ?? []);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setOwnedItems([]);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, ownedItems, loading, login, register, logout, refresh, setOwnedItems }),
    [user, ownedItems, loading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
