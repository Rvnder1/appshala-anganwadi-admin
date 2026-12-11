import type { ReactNode } from "react";
import type { ArohanContentStatus, DriveUploadIntentStatus } from "@/lib/types";

export type BadgeTone = "neutral" | "blue" | "amber" | "green" | "red" | "purple";

const toneClasses: Record<BadgeTone, string> = {
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    red: "bg-red-50 text-red-700 border-red-200",
    purple: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

export function Badge({
    tone = "neutral",
    children,
    className = "",
}: {
    tone?: BadgeTone;
    children: ReactNode;
    className?: string;
}) {
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap ${toneClasses[tone]} ${className}`}
        >
            {children}
        </span>
    );
}

const statusToneMap: Record<ArohanContentStatus | DriveUploadIntentStatus, BadgeTone> = {
    DRAFT: "amber",
    VALIDATED: "blue",
    PUBLISHED: "green",
    ARCHIVED: "neutral",
    PENDING: "amber",
    CONFIRMED: "green",
    FAILED: "red",
    EXPIRED: "neutral",
    CANCELLED: "neutral",
};

export function StatusBadge({
    status,
}: {
    status: ArohanContentStatus | DriveUploadIntentStatus | string;
}) {
    const tone =
        status in statusToneMap
            ? statusToneMap[status as ArohanContentStatus | DriveUploadIntentStatus]
            : "neutral";
    return <Badge tone={tone}>{status}</Badge>;
}
