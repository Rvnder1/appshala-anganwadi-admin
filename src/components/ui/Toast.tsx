import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
    id: string;
    kind: ToastKind;
    title: string;
    detail?: string;
}

interface ToastContextValue {
    toast: {
        success: (title: string, detail?: string) => void;
        error: (title: string, detail?: string) => void;
        info: (title: string, detail?: string) => void;
    };
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<ToastItem[]>([]);

    const dismiss = useCallback((id: string) => {
        setItems((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const push = useCallback(
        (kind: ToastKind, title: string, detail?: string) => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setItems((prev) => [...prev.slice(-3), { id, kind, title, detail }]);
            window.setTimeout(() => {
                dismiss(id);
            }, 4800);
        },
        [dismiss],
    );

    const value = useMemo<ToastContextValue>(
        () => ({
            toast: {
                success: (title, detail) => push("success", title, detail),
                error: (title, detail) => push("error", title, detail),
                info: (title, detail) => push("info", title, detail),
            },
        }),
        [push],
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                aria-live="polite"
                className="pointer-events-none fixed top-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2"
            >
                {items.map((item) => {
                    const icon =
                        item.kind === "success" ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : item.kind === "error" ? (
                            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                        ) : (
                            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                        );
                    const border =
                        item.kind === "error"
                            ? "border-red-200"
                            : item.kind === "success"
                              ? "border-emerald-200"
                              : "border-slate-200";

                    return (
                        <div
                            key={item.id}
                            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border ${border} bg-white px-3.5 py-2.5 shadow-lg`}
                        >
                            {icon}
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                                {item.detail && (
                                    <p className="mt-0.5 text-xs text-slate-600 break-words">{item.detail}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => dismiss(item.id)}
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                                aria-label="Dismiss notification"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue["toast"] {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error("useToast must be used within ToastProvider");
    return ctx.toast;
}
