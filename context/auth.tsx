import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import {
  api,
  ApiError,
  getCachedUser,
  getToken,
  setApiUrl,
  setCachedUser,
  setToken,
} from "@/lib/api";
import { unregisterFromPush } from "@/lib/push";
import type { SessionUser } from "@/lib/types";

type AuthContextValue = {
  user: SessionUser | null;
  ready: boolean;
  /** Signed in, but the server could not be reached to confirm it. */
  unreachable: boolean;
  login: (email: string, password: string, serverUrl?: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const [unreachable, setUnreachable] = useState(false);

  async function clearSession() {
    await Promise.all([setToken(null), setCachedUser(null)]);
    setUser(null);
  }

  const refresh = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      setUser(null);
      setUnreachable(false);
      return;
    }
    // Open right away as the last known user, then confirm with the server.
    const cached = await getCachedUser();
    if (cached) {
      setUser((current) => current ?? cached);
      setReady(true);
    }
    try {
      const data = await api<{ user: SessionUser }>("/api/mobile/auth/me");
      // Ignore the answer if the rep signed out or switched accounts meanwhile.
      if ((await getToken()) !== token) return;
      setUnreachable(false);
      if (data.user.role !== "REP") {
        await clearSession();
        return;
      }
      await setCachedUser(data.user);
      setUser(data.user);
    } catch (err) {
      if ((await getToken()) !== token) return;
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUnreachable(false);
        await clearSession();
        return;
      }
      // Offline or server trouble: stay signed in.
      setUnreachable(true);
    }
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => {})
      .finally(() => setReady(true));
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh().catch(() => {});
    });
    return () => subscription.remove();
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      unreachable,
      async login(email, password, serverUrl) {
        const base = (serverUrl ?? "").trim();
        if (base) {
          await setApiUrl(base);
        }
        const data = await api<{ token: string; user: SessionUser }>(
          "/api/mobile/auth/login",
          {
            method: "POST",
            body: JSON.stringify({ email, password }),
          },
          base || undefined
        );
        if (data.user.role !== "REP") {
          throw new Error("This app is for device representatives only");
        }
        await setToken(data.token);
        await setCachedUser(data.user);
        setUnreachable(false);
        setUser(data.user);
      },
      async logout() {
        await unregisterFromPush();
        setUnreachable(false);
        await clearSession();
      },
      refresh,
    }),
    [user, ready, unreachable, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
