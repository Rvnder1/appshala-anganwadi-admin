import type { ReactNode } from "react";

export function Card({
    children,
    className = "",
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={`rounded-lg border border-slate-200 bg-white ${className}`}>
            {children}
        </div>
    );
}

export function CardHeader({
    title,
    description,
    actions,
    className = "",
}: {
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    className?: string;
}) {
    return (
        <div className={`flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 ${className}`}>
            <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
            </div>
            {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
    );
}

export function CardBody({
    children,
    className = "",
}: {
    children: ReactNode;
    className?: string;
}) {
    return <div className={`p-4 ${className}`}>{children}</div>;
}
