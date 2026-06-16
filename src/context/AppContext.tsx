"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

interface User {
  id: string;
  email: string;
  name: string;
}

interface AppContextType {
  user: User | null;
  loading: boolean;
  apiKey: string;
  setApiKey: (key: string) => void;
  login: (email: string, name: string, id: string) => void;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiKey, setApiKeyInternal] = useState("");
  const router = useRouter();
  const pathname = usePathname();

  // Load API key and check session on mount
  useEffect(() => {
    const savedKey = localStorage.getItem("learnsphere_gemini_key") || "";
    setApiKeyInternal(savedKey);
    checkSession();
  }, []);

  // Set up header/cookie sync for routes when API key changes
  const setApiKey = (key: string) => {
    localStorage.setItem("learnsphere_gemini_key", key);
    setApiKeyInternal(key);
    // Set cookie for API route accessibility
    document.cookie = `gemini_key=${key}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
  };

  const checkSession = async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
        // Redirect if trying to access auth pages
        if (pathname !== "/" && !pathname.startsWith("/login") && !pathname.startsWith("/register")) {
          router.push("/login");
        }
      }
    } catch (error) {
      console.error("Session check error:", error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = (email: string, name: string, id: string) => {
    setUser({ email, name, id });
    router.push("/dashboard");
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  // Protect pages that require auth
  useEffect(() => {
    if (!loading) {
      const isAuthPage = pathname === "/" || pathname.startsWith("/login") || pathname.startsWith("/register");
      if (!user && !isAuthPage) {
        router.push("/login");
      } else if (user && isAuthPage) {
        router.push("/dashboard");
      }
    }
  }, [user, loading, pathname]);

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        apiKey,
        setApiKey,
        login,
        logout,
        checkSession,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
