import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({
    open,
    onClose,
    title,
    description,
    maxWidth = "max-w-lg",
    children,
    footer,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    maxWidth?: string;
    children: ReactNode;
    footer?: ReactNode;
}) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className={`flex max-h-[90vh] w-full ${maxWidth} flex-col rounded-lg border border-slate-200 bg-white shadow-xl`}
            >
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                    <div>
                        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Close modal"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
                {footer && (
                    <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3 rounded-b-lg">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

export function Drawer({
    open,
    onClose,
    title,
    description,
    width = "max-w-2xl",
    children,
    footer,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    width?: string;
    children: ReactNode;
    footer?: ReactNode;
}) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-40 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={`flex h-full w-full ${width} flex-col border-l border-slate-200 bg-white shadow-2xl`}>
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">{title}</h3>
                        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Close drawer"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
                {footer && (
                    <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
