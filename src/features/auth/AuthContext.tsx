import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { arohanApi, authApi, setSessionExpiredHandler } from "@/lib/api";
import type { AdminUser } from "@/lib/types";

interface AuthContextValue {
    admin: AdminUser | null;
    isBootstrapping: boolean;
    login: (email: string, password: string) => Promise<AdminUser>;
    logout: () => Promise<void>;
    recheckSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [admin, setAdmin] = useState<AdminUser | null>(null);
    const [isBootstrapping, setIsBootstrapping] = useState(true);

    const bootstrap = useCallback(async () => {
        setIsBootstrapping(true);
        try {
            const overview = await arohanApi.getOverview();
            setAdmin(overview.admin);
            queryClient.setQueryData(["arohan", "overview"], overview);
        } catch {
            setAdmin(null);
        } finally {
            setIsBootstrapping(false);
        }
    }, [queryClient]);

    useEffect(() => {
        setSessionExpiredHandler(() => {
            setAdmin(null);
            queryClient.clear();
        });
        return () => setSessionExpiredHandler(null);
    }, [queryClient]);

    useEffect(() => {
        let cancelled = false;
        arohanApi
            .getOverview()
            .then((overview) => {
                if (cancelled) return;
                setAdmin(overview.admin);
                queryClient.setQueryData(["arohan", "overview"], overview);
            })
            .catch(() => {
                if (!cancelled) setAdmin(null);
            })
            .finally(() => {
                if (!cancelled) setIsBootstrapping(false);
            });
        return () => {
            cancelled = true;
        };
    }, [queryClient]);

    const login = useCallback(
        async (email: string, password: string) => {
            const user = await authApi.login({ email, password });
            setAdmin(user);
            await queryClient.invalidateQueries({ queryKey: ["arohan"] });
            return user;
        },
        [queryClient],
    );

    const logout = useCallback(async () => {
        try {
            await authApi.logout();
        } finally {
            setAdmin(null);
            queryClient.clear();
        }
    }, [queryClient]);

    const value = useMemo<AuthContextValue>(
        () => ({
            admin,
            isBootstrapping,
            login,
            logout,
            recheckSession: bootstrap,
        }),
        [admin, isBootstrapping, login, logout, bootstrap],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used within AuthProvider");
    return ctx;
}
