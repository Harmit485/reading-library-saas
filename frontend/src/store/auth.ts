import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LoginResponse } from '../lib/types';

interface AuthState {
  session: LoginResponse | null;
  setSession: (session: LoginResponse) => void;
  logout: () => void;
  hasRole: (role: string) => boolean;
}

/**
 * Client auth state, persisted to localStorage so a refresh keeps the session.
 * The access token is attached to requests by the axios interceptor.
 */
export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      setSession: (session) => set({ session }),
      logout: () => set({ session: null }),
      hasRole: (role) => get().session?.authorities.includes(role) ?? false,
    }),
    { name: 'library-auth' },
  ),
);
