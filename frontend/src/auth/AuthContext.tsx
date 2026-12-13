import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, configureApiSession } from "../api/api.client";
import type { AuthResponse, User } from "../api/api.client";
import { clearStoredSession, readStoredSession, storeSession } from "./session";
import type { Session } from "./session";

type AuthContextValue = {
  user: User | null;
  notice: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: (notice?: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readStoredSession());
  const [notice, setNotice] = useState<string | null>(null);

  const logout = useCallback((message?: string) => {
    clearStoredSession();
    setSession(null);
    setNotice(message ?? null);
  }, []);

  const startSession = useCallback((response: AuthResponse) => {
    const next = { token: response.token, user: response.user };
    storeSession(next);
    setNotice(null);
    setSession(next);
  }, []);

  // Layout effect: runs before child components' data-loading effects, so
  // their first requests already carry the token.
  useLayoutEffect(() => {
    configureApiSession(session?.token ?? null, () =>
      logout("Your session has expired. Please log in again."),
    );
  }, [session, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      notice,
      login: async (email, password) => startSession(await api.login({ email, password })),
      register: async (name, email, password) =>
        startSession(await api.register({ name, email, password })),
      logout,
    }),
    [session, notice, startSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}