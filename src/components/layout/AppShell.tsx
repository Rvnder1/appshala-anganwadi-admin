import { useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
    Activity,
    BookOpenCheck,
    ClipboardList,
    FolderKanban,
    LayoutDashboard,
    LogOut,
    Menu,
    Scale,
    Settings,
    X,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { arohanApi } from "@/lib/api";
import { Badge } from "@/components/ui";

const PRIMARY_NAV = [
    { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/rubrics", label: "Rubrics", icon: Scale },
    { to: "/activities", label: "Activities", icon: Activity },
    { to: "/assessments", label: "Assessments", icon: ClipboardList },
    { to: "/media", label: "Media Library", icon: FolderKanban },
];

const SECONDARY_NAV = [{ to: "/settings", label: "Settings", icon: Settings }];

function pageMeta(pathname: string): { title: string; subtitle: string } {
    if (pathname === "/") {
        return {
            title: "Overview",
            subtitle: "Arohan ECCE authoring inventory, recent edits, and publishing gates.",
        };
    }
    if (pathname.startsWith("/rubrics")) {
        return {
            title: "Rubrics",
            subtitle: "Immutable scoring rules and UI hints versioned per activity archetype.",
        };
    }
    if (pathname.startsWith("/activities") && pathname.endsWith("/builder")) {
        return {
            title: "Visual Activity Builder",
            subtitle: "Design localized prompts, attach media slots, and preview the Android experience live.",
        };
    }
    if (pathname.startsWith("/activities")) {
        return {
            title: "Activities",
            subtitle: "Localized ECCE activity payloads, attached media slots, and draft validation.",
        };
    }
    if (pathname.startsWith("/assessments")) {
        return {
            title: "Assessments",
            subtitle: "Age-banded assessment bundles, ordered activity sequences, and publishing checks.",
        };
    }
    if (pathname.startsWith("/media")) {
        return {
            title: "Media Library",
            subtitle: "Presigned object uploads, SHA-256 verification, and reusable Drive assets.",
        };
    }
    if (pathname.startsWith("/settings")) {
        return {
            title: "Settings",
            subtitle: "Session identity, service health, upload limits, and Migration 003 lock state.",
        };
    }
    return { title: "Arohan Console", subtitle: "ECCE Assessment Administration" };
}

export function AppShell({ children }: { children: ReactNode }) {
    const { admin, logout } = useAuth();
    const location = useLocation();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const meta = pageMeta(location.pathname);

    const overviewQuery = useQuery({
        queryKey: ["arohan", "overview"],
        queryFn: () => arohanApi.getOverview(),
    });
    const publishingEnabled = overviewQuery.data?.publishing.enabled ?? false;

    const handleLogout = async () => {
        setLoggingOut(true);
        try {
            await logout();
        } finally {
            setLoggingOut(false);
        }
    };

    const sidebarContent = (
        <div className="flex h-full flex-col bg-white">
            {/* Brand Header */}
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
                        <BookOpenCheck className="h-4 w-4" />
                    </div>
                    <div className="leading-tight">
                        <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold tracking-tight text-slate-900">
                                Arohan
                            </span>
                            <Badge tone="blue" className="px-1.5 py-0 text-[10px]">
                                Console
                            </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500">ECCE Curriculum Studio</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
                    aria-label="Close navigation"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {/* Primary Navigation */}
            <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
                <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Curriculum
                </p>
                {PRIMARY_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            onClick={() => setMobileOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                                    isActive
                                        ? "bg-blue-50 text-blue-700"
                                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                                }`
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <Icon
                                        className={`h-4 w-4 shrink-0 ${
                                            isActive ? "text-blue-600" : "text-slate-400"
                                        }`}
                                    />
                                    <span>{item.label}</span>
                                </>
                            )}
                        </NavLink>
                    );
                })}
            </nav>

            {/* Bottom Navigation + Profile */}
            <div className="border-t border-slate-200 px-2.5 py-3 space-y-1">
                {SECONDARY_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={() => setMobileOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                                    isActive
                                        ? "bg-blue-50 text-blue-700"
                                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                                }`
                            }
                        >
                            <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                            <span>{item.label}</span>
                        </NavLink>
                    );
                })}

                <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                    <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900">
                            {admin?.name || "Admin"}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">{admin?.email}</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        title="Sign out"
                        aria-label="Sign out"
                        className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-50"
                    >
                        <LogOut className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="flex min-h-screen bg-slate-50 text-slate-900">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:block lg:w-60 lg:shrink-0 lg:border-r lg:border-slate-200">
                <div className="sticky top-0 h-screen">{sidebarContent}</div>
            </aside>

            {/* Mobile Drawer Sidebar */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-50 flex lg:hidden"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setMobileOpen(false);
                    }}
                >
                    <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
                    <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white shadow-xl">
                        {sidebarContent}
                    </aside>
                </div>
            )}

            {/* Main Content Column */}
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
                            aria-label="Open navigation"
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-sm font-semibold text-slate-900 truncate">{meta.title}</h1>
                            <p className="hidden text-xs text-slate-500 sm:block truncate">{meta.subtitle}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {overviewQuery.data && (
                            <Badge
                                tone={publishingEnabled ? "green" : "amber"}
                                className="hidden sm:inline-flex"
                            >
                                {publishingEnabled ? "Publishing Enabled" : "Migration 003 Pending"}
                            </Badge>
                        )}
                    </div>
                </header>

                <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-5 sm:px-6">{children}</main>
            </div>
        </div>
    );
}
