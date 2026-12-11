import { Lock } from "lucide-react";

export function PublishingLockBanner({
    reason,
    compact = false,
}: {
    reason?: string | null;
    compact?: boolean;
}) {
    return (
        <div
            className={`flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-950 ${
                compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-xs"
            }`}
        >
            <Lock className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
            <div className="min-w-0">
                <p className="font-semibold text-amber-950">
                    Publishing Locked — Pending Migration 003
                </p>
                <p className="mt-0.5 text-amber-900/90 leading-relaxed">
                    {reason ||
                        "Draft authoring, validation checks, media uploads, and previews are active. Live publishing to AWCs stays locked until sql/003_arohan_integrity_hardening.sql is reviewed, applied to PostgreSQL, and AROHAN_MIGRATION_003_APPLIED=true is configured."}
                </p>
            </div>
        </div>
    );
}
