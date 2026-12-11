import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ShieldCheck, Volume2 } from "lucide-react";
import { Badge, Button, Dialog, StatusBadge } from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { formatSnakeLabel, pickLocalizedText } from "@/lib/format";
import type { ActivityDetail, LanguageCode, LinkedAssetRecord } from "@/lib/types";

export function ActivityPreviewModal({
    activity,
    open,
    onClose,
}: {
    activity: ActivityDetail | null;
    open: boolean;
    onClose: () => void;
}) {
    const [selectedLang, setSelectedLang] = useState<{ key: string; lang: LanguageCode } | null>(
        null,
    );
    const activityKey = activity ? `${activity.activityId}:${activity.version}` : "";
    const lang: LanguageCode =
        selectedLang && selectedLang.key === activityKey
            ? selectedLang.lang
            : (activity?.defaultLanguageCode ?? "en");

    const activeAssets = (activity?.assets ?? []).filter(
        (a) => a.file && !a.file.isArchived && (!a.languageCode || a.languageCode === lang),
    );

    const urlQueries = useQueries({
        queries: activeAssets.map((a) => ({
            queryKey: ["arohan", "asset-url", a.fileId],
            queryFn: () => arohanApi.getAssetUrl(a.fileId, 300),
            enabled: Boolean(open && activity && !a.fileUrl),
            staleTime: 60_000,
        })),
    });

    if (!activity) return null;

    // Strip scoringRules defensively — AWC preview renders strictly child/worker-safe payload + uiValidationHints
    const payload = activity.contentPayload ?? {};
    const prompt = pickLocalizedText(
        payload.prompt as Record<string, unknown> | undefined,
        lang,
    );
    const instructions =
        "instructions" in payload
            ? pickLocalizedText(payload.instructions as Record<string, unknown> | undefined, lang)
            : null;
    const storyText =
        "storyText" in payload
            ? pickLocalizedText(payload.storyText as Record<string, unknown> | undefined, lang)
            : null;
    const options = Array.isArray(payload.options)
        ? (payload.options as Array<Record<string, unknown>>)
        : null;

    const resolvedUrlMap = new Map<string, string>();
    activeAssets.forEach((asset, idx) => {
        const direct = asset.fileUrl || urlQueries[idx]?.data?.downloadUrl;
        if (direct) resolvedUrlMap.set(asset.id, direct);
    });

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={`AWC Preview: ${activity.activityId} (v${activity.version})`}
            description={`${formatSnakeLabel(activity.activityType)} · ${formatSnakeLabel(activity.domain)}`}
            maxWidth="max-w-2xl"
            footer={
                <Button variant="secondary" onClick={onClose}>
                    Close Preview
                </Button>
            }
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                        <span>
                            AWC-safe payload simulation: rubric <strong>scoringRules</strong> omitted.
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <StatusBadge status={activity.status} />
                        {activity.supportedLanguages.map((code) => (
                            <button
                                key={code}
                                type="button"
                                onClick={() => setSelectedLang({ key: activityKey, lang: code })}
                                className={`rounded px-2 py-0.5 text-[11px] font-medium uppercase border ${
                                    lang === code
                                        ? "border-blue-600 bg-blue-600 text-white"
                                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                }`}
                            >
                                {code}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Simulated Child Assessment Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                    <div className="space-y-1">
                        <Badge tone="blue">{formatSnakeLabel(activity.activityType)}</Badge>
                        <h4 className="text-base font-semibold text-slate-900 pt-1">{prompt}</h4>
                        {instructions && instructions !== "—" && (
                            <p className="text-xs text-slate-600">{instructions}</p>
                        )}
                    </div>

                    {storyText && storyText !== "—" && (
                        <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-800 leading-relaxed">
                            {storyText}
                        </div>
                    )}

                    {/* Attached Media */}
                    {activeAssets.length > 0 && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {activeAssets.map((asset: LinkedAssetRecord) => {
                                const url = resolvedUrlMap.get(asset.id);
                                const mime = asset.file?.mimeType ?? "";
                                return (
                                    <div
                                        key={asset.id}
                                        className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2"
                                    >
                                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                                            <span className="font-mono">{asset.slotKey}</span>
                                            <span>{asset.assetRole}</span>
                                        </div>
                                        {!url ? (
                                            <p className="py-4 text-center text-xs text-slate-400">
                                                Loading media...
                                            </p>
                                        ) : mime.startsWith("image/") ? (
                                            <img
                                                src={url}
                                                alt={asset.file?.name || asset.slotKey}
                                                className="h-36 w-full rounded object-contain bg-slate-50"
                                            />
                                        ) : mime.startsWith("audio/") ? (
                                            <div className="flex items-center gap-2 py-2">
                                                <Volume2 className="h-4 w-4 text-blue-600 shrink-0" />
                                                <audio controls className="w-full h-8" src={url} />
                                            </div>
                                        ) : (
                                            <video controls className="h-36 w-full rounded bg-black" src={url} />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Options */}
                    {options && options.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {options.map((opt, idx) => (
                                <div
                                    key={String(opt.id ?? idx)}
                                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 shadow-2xs"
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

                {activity.rubric?.uiValidationHints && (
                    <div className="rounded-md border border-slate-200 bg-white p-3 text-xs">
                        <p className="font-medium text-slate-700">AWC UI Validation Hints</p>
                        <pre className="mt-1.5 font-mono text-[11px] text-slate-600 overflow-auto">
                            {JSON.stringify(activity.rubric.uiValidationHints, null, 2)}
                        </pre>
                    </div>
                )}
            </div>
        </Dialog>
    );
}
