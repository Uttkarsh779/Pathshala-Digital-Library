import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, clearToken, getToken, setToken } from "../api/client";
import type { AdminUser, LibrarySettings } from "../types";

interface AuthContextValue {
  user: AdminUser | null;
  settings: LibrarySettings | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [settings, setSettings] = useState<LibrarySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSettings = async () => {
    try {
      const s = await api.get<LibrarySettings>("/settings");
      setSettings(s);
    } catch {
      // ignore if not logged in
    }
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    Promise.all([
      api.get<{ user: AdminUser }>("/auth/me"),
      api.get<LibrarySettings>("/settings"),
    ])
      .then(([authRes, settingsRes]) => {
        setUser(authRes.user);
        setSettings(settingsRes);
      })
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (username: string, password: string) => {
    const res = await api.post<{ token: string; user: AdminUser }>("/auth/login", {
      username,
      password,
    });
    setToken(res.token);
    setUser(res.user);
    await refreshSettings();
  };

  const logout = () => {
    clearToken();
    setUser(null);
    setSettings(null);
  };

  return (
    <AuthContext.Provider value={{ user, settings, loading, login, logout, refreshSettings }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
