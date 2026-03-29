import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { AuthUser } from "@shared/schema";

interface AuthContextType {
    user: AuthUser | null;
    isLoading: boolean;
    login: (emailOrMobile: string, password: string) => Promise<void>;
    register: (name: string, email: string, mobile: string, password: string, confirmPassword: string) => Promise<void>;
    loginWithGoogle: (idToken: string) => Promise<void>;
    logout: () => Promise<void>;
    getUsersByIds: (ids: string[]) => Promise<{ id: string; name: string }[]>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Restore session on mount
    useEffect(() => {
        fetchCurrentUser();
    }, []);

    async function fetchCurrentUser() {
        try {
            const res = await fetch("/api/auth/me", { credentials: "include" });
            if (res.ok) {
                const data = await res.json();
                setUser(data.user);
            }
        } catch {
            // Not logged in
        } finally {
            setIsLoading(false);
        }
    }

    const login = useCallback(async (emailOrMobile: string, password: string) => {
        const res = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ emailOrMobile, password }),
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Login failed");
        }
        const data = await res.json();
        setUser(data.user);
    }, []);

    const register = useCallback(async (
        name: string,
        email: string,
        mobile: string,
        password: string,
        confirmPassword: string
    ) => {
        const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
                name,
                email: email || undefined,
                mobile: mobile || undefined,
                password,
                confirmPassword,
            }),
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Registration failed");
        }
        const data = await res.json();
        setUser(data.user);
    }, []);

    const loginWithGoogle = useCallback(async (idToken: string) => {
        const res = await fetch("/api/auth/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ idToken }),
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Google login failed");
        }
        const data = await res.json();
        setUser(data.user);
    }, []);

    const logout = useCallback(async () => {
        await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "include",
        });
        setUser(null);
    }, []);

    const getUsersByIds = useCallback(async (ids: string[]) => {
        const res = await fetch("/api/users/batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ ids }),
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Failed to fetch users");
        }
        const data = await res.json();
        return data.users;
    }, []);

    return (
        <AuthContext.Provider value={{ user, isLoading, login, register, loginWithGoogle, logout, getUsersByIds }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
