import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { API_BASE_URL, AuthContext } from "./auth-context";
import type { AuthUser } from "./auth-context";

const TOKEN_STORAGE_KEY = "auth_token";
const USER_STORAGE_KEY = "auth_user";

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function readStoredAuth(): { token: string | null; user: AuthUser | null } {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);

    if (!token || !rawUser || isTokenExpired(token)) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      return { token: null, user: null };
    }

    const parsedUser = JSON.parse(rawUser) as Partial<AuthUser>;
    if (
      typeof parsedUser.id !== "string" ||
      typeof parsedUser.name !== "string" ||
      typeof parsedUser.email !== "string"
    ) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      return { token: null, user: null };
    }

    return {
      token,
      user: {
        id: parsedUser.id,
        name: parsedUser.name,
        email: parsedUser.email,
      },
    };
  } catch {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authState, setAuthState] = useState<{
    token: string | null;
    user: AuthUser | null;
  }>(() => readStoredAuth());
  const [adminCheck, setAdminCheck] = useState<{
    token: string;
    isAdmin: boolean;
  } | null>(null);

  const logout = useCallback(() => {
    // Note: localStorage is used here for learning; HttpOnly cookies are preferable in production.
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setAuthState({ token: null, user: null });
    setAdminCheck(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    });

    const data: {
      success?: boolean;
      message?: string;
      token?: string;
      user?: AuthUser;
    } | null = await response.json().catch(() => null);

    if (!response.ok || !data?.success || !data.token || !data.user) {
      throw new Error(data?.message || "Invalid email or password");
    }

    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
    setAuthState({ token: data.token, user: data.user });
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<string> => {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data: {
        success?: boolean;
        message?: string;
      } | null = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(data?.message || "Unable to register user");
      }

      return data.message || "User registered successfully";
    },
    []
  );

  const authFetch = useCallback(
    async (path: string, options: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(options.headers);
      if (authState.token) {
        headers.set("Authorization", `Bearer ${authState.token}`);
      }

      const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
      });

      if (response.status === 401) {
        logout();
      }

      return response;
    },
    [authState.token, logout]
  );

  useEffect(() => {
    const activeToken = authState.token;
    if (!activeToken) return;

    const controller = new AbortController();

    async function verifyAdminRole(verifiedToken: string) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/admin-test`, {
          headers: {
            Authorization: `Bearer ${verifiedToken}`,
          },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (response.status === 401) {
          logout();
          return;
        }

        setAdminCheck({
          token: verifiedToken,
          isAdmin: response.ok,
        });
      } catch {
        if (!controller.signal.aborted) {
          setAdminCheck({
            token: verifiedToken,
            isAdmin: false,
          });
        }
      }
    }

    void verifyAdminRole(activeToken);

    return () => {
      controller.abort();
    };
  }, [authState.token, logout]);

  const isAdmin =
    authState.token && adminCheck?.token === authState.token
      ? adminCheck.isAdmin
      : null;

  return (
    <AuthContext.Provider
      value={{
        user: authState.user,
        token: authState.token,
        isAuthenticated: Boolean(authState.token && authState.user),
        isAdmin,
        login,
        register,
        logout,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
