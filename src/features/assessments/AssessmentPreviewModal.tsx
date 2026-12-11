import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ShieldCheck, Volume2 } from "lucide-react";
import { Badge, Button, Dialog, StatusBadge } from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { formatSnakeLabel, pickLocalizedText } from "@/lib/format";
import type { AssessmentDetail, LanguageCode } from "@/lib/types";

export function AssessmentPreviewModal({
    assessment,
    open,
    onClose,
}: {
    assessment: AssessmentDetail | null;
    open: boolean;
    onClose: () => void;
}) {
    const [lang, setLang] = useState<LanguageCode>("en");
    const [stepIdx, setStepIdx] = useState(0);

    const activities = assessment?.activities ?? [];
    const safeIdx = Math.min(stepIdx, Math.max(0, activities.length - 1));
    const currentLink = activities[safeIdx];
    const currentActivity = currentLink?.activity;

    const stepAssets = (currentActivity?.assets ?? []).filter(
        (a) => a.file && !a.file.isArchived && (!a.languageCode || a.languageCode === lang),
    );

    const urlQueries = useQueries({
        queries: stepAssets.map((a) => ({
            queryKey: ["arohan", "asset-url", a.fileId],
            queryFn: () => arohanApi.getAssetUrl(a.fileId, 300),
            enabled: Boolean(open && currentActivity && !a.fileUrl),
            staleTime: 60_000,
        })),
    });

    if (!assessment) return null;

    const resolvedUrlMap = new Map<string, string>();
    stepAssets.forEach((asset, idx) => {
        const direct = asset.fileUrl || urlQueries[idx]?.data?.downloadUrl;
        if (direct) resolvedUrlMap.set(asset.id, direct);
    });

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={`Assessment Sequence Preview: ${pickLocalizedText(assessment.title, lang)}`}
            description={`${assessment.assessmentId} v${assessment.version} · Age Band ${assessment.ageBand}`}
            maxWidth="max-w-3xl"
            footer={
                <div className="flex w-full items-center justify-between">
                    <span className="text-xs text-slate-500 tabular-nums">
                        {activities.length === 0
                            ? "0 activities"
                            : `Step ${safeIdx + 1} of ${activities.length}`}
                    </span>
                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            variant="secondary"
                            disabled={safeIdx <= 0}
                            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                            leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                        >
                            Previous
                        </Button>
                        <Button
                            size="sm"
                            variant="secondary"
                            disabled={safeIdx >= activities.length - 1}
                            onClick={() => setStepIdx((i) => Math.min(activities.length - 1, i + 1))}
                        >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="primary" onClick={onClose}>
                            Close
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                        <span>
                            AWC Assessment Preview: rubric <strong>scoringRules</strong> excluded from runtime payload.
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <StatusBadge status={assessment.status} />
                        {(["en", "hi"] as LanguageCode[]).map((code) => (
                            <button
                                key={code}
                                type="button"
                                onClick={() => setLang(code)}
                                className={`rounded border px-2 py-0.5 text-[11px] font-medium uppercase ${
                                    lang === code
                                        ? "border-blue-600 bg-blue-600 text-white"
                                        : "border-slate-300 bg-white text-slate-700"
                                }`}
                            >
                                {code}
                            </button>
                        ))}
                    </div>
                </div>

                {activities.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-500">
                        This assessment has no activities in its sequence yet.
                    </p>
                ) : (
                    <>
                        {/* Sequence Stepper Pills */}
                        <div className="flex flex-wrap gap-1.5">
                            {activities.map((link, idx) => (
                                <button
                                    key={link.activityId}
                                    type="button"
                                    onClick={() => setStepIdx(idx)}
                                    className={`rounded-md border px-2.5 py-1 text-xs font-mono transition-colors ${
                                        idx === safeIdx
                                            ? "border-blue-600 bg-blue-50 font-semibold text-blue-700"
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                    }`}
                                >
                                    {idx + 1}. {link.activityId}
                                </button>
                            ))}
                        </div>

                        {currentActivity && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Badge tone="blue">
                                            {formatSnakeLabel(currentActivity.activityType)}
                                        </Badge>
                                        <Badge tone="neutral">{currentActivity.domain}</Badge>
                                        {currentLink.isRequired && <Badge tone="purple">Required</Badge>}
                                    </div>
                                    <span className="font-mono text-[11px] text-slate-500">
                                        {currentActivity.activityId} v{currentActivity.version}
                                    </span>
                                </div>

                                <h4 className="text-base font-semibold text-slate-900">
                                    {pickLocalizedText(
                                        currentActivity.contentPayload?.prompt as
                                            | Record<string, unknown>
                                            | undefined,
                                        lang,
                                    )}
                                </h4>

                                {stepAssets.length > 0 && (
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {stepAssets.map((asset) => {
                                            const url = resolvedUrlMap.get(asset.id);
                                            const mime = asset.file?.mimeType ?? "";
                                            return (
                                                <div
                                                    key={asset.id}
                                                    className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5"
                                                >
                                                    <span className="font-mono text-[11px] text-slate-500">
                                                        {asset.slotKey}
                                                    </span>
                                                    {!url ? (
                                                        <p className="py-3 text-center text-xs text-slate-400">
                                                            Loading media...
                                                        </p>
                                                    ) : mime.startsWith("image/") ? (
                                                        <img
                                                            src={url}
                                                            alt={asset.file?.name || asset.slotKey}
                                                            className="h-32 w-full rounded object-contain bg-slate-50"
                                                        />
                                                    ) : mime.startsWith("audio/") ? (
                                                        <div className="flex items-center gap-2 py-1">
                                                            <Volume2 className="h-4 w-4 text-blue-600" />
                                                            <audio controls className="w-full h-8" src={url} />
                                                        </div>
                                                    ) : (
                                                        <video
                                                            controls
                                                            className="h-32 w-full rounded bg-black"
                                                            src={url}
                                                        />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {Array.isArray(currentActivity.contentPayload?.options) && (
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        {(
                                            currentActivity.contentPayload.options as Array<
                                                Record<string, unknown>
                                            >
                                        ).map((opt, idx) => (
                                            <div
                                                key={String(opt.id ?? idx)}
                                                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
                                            >
                                                {pickLocalizedText(
                                                    opt.label as Record<string, unknown> | undefined,
                                                    lang,
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </Dialog>
    );
}
