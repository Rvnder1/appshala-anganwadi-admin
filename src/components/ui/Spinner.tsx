import { Loader2 } from "lucide-react";

export function Spinner({ size = "md", label }: { size?: "sm" | "md" | "lg"; label?: string }) {
    const sizeCls = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5";
    return (
        <div className="inline-flex items-center gap-2 text-slate-500">
            <Loader2 className={`${sizeCls} animate-spin text-blue-600`} />
            {label && <span className="text-xs font-medium">{label}</span>}
        </div>
    );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
    return (
        <div className="divide-y divide-slate-100">
            {Array.from({ length: rows }).map((_, rIdx) => (
                <div key={rIdx} className="flex items-center gap-4 px-4 py-3">
                    {Array.from({ length: cols }).map((__, cIdx) => (
                        <div
                            key={cIdx}
                            className="h-3.5 rounded bg-slate-100 animate-pulse flex-1"
                            style={{ maxWidth: cIdx === 0 ? "180px" : undefined }}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}
