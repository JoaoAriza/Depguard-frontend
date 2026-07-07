import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import type { AuthResponse, UserDto } from '../api/types';

interface RegisterInput {
  organizationName: string;
  name: string;
  email: string;
  password: string;
}

interface LoginInput {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: UserDto | null;
  isAuthenticated: boolean;
  login(input: LoginInput): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const USER_STORAGE_KEY = 'depguard.user';

function loadStoredUser(): UserDto | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as UserDto) : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(loadStoredUser);

  const applyAuthResponse = useCallback((data: AuthResponse) => {
    tokenStore.set(data.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
    setUser(data.user);
  }, []);

  const login = useCallback(
    async (input: LoginInput) => {
      const { data } = await api.post<AuthResponse>('/auth/login', input);
      applyAuthResponse(data);
    },
    [applyAuthResponse],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const { data } = await api.post<AuthResponse>('/auth/register', input);
      applyAuthResponse(data);
    },
    [applyAuthResponse],
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: user !== null, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth precisa estar dentro de um AuthProvider');
  }
  return ctx;
}
