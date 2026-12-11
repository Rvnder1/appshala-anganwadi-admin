import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FileAudio, FileImage, FileVideo, Search } from "lucide-react";
import {
    Badge,
    Button,
    Dialog,
    EmptyState,
    ErrorState,
    FormField,
    Input,
    Select,
    Spinner,
    useToast,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { ASSET_ROLES } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import type { LanguageCode, MediaAssetRecord } from "@/lib/types";

export interface AttachTarget {
    kind: "activity" | "assessment";
    id: string;
    version: number;
}

export function AssetPickerModal({
    open,
    onClose,
    initialAsset,
    fixedTarget,
}: {
    open: boolean;
    onClose: () => void;
    initialAsset?: MediaAssetRecord | null;
    fixedTarget?: AttachTarget;
}) {
    const toast = useToast();
    const queryClient = useQueryClient();

    const [selectedAsset, setSelectedAsset] = useState<MediaAssetRecord | null>(initialAsset ?? null);
    const [search, setSearch] = useState("");
    const [mediaType, setMediaType] = useState<"" | "image" | "audio" | "video">("");
    const [targetKind, setTargetKind] = useState<"activity" | "assessment">(fixedTarget?.kind ?? "activity");
    const [targetId, setTargetId] = useState(fixedTarget?.id ?? "");
    const [targetVersion, setTargetVersion] = useState<string>(
        fixedTarget?.version ? String(fixedTarget.version) : "",
    );
    const [assetRole, setAssetRole] = useState("stimulus_image");
    const [slotKey, setSlotKey] = useState("main_stimulus");
    const [languageCode, setLanguageCode] = useState<"" | LanguageCode>("");

    const effectiveAsset = initialAsset ?? selectedAsset;

    const assetsQuery = useQuery({
        queryKey: ["arohan", "assets", { search, mediaType, status: "active", limit: 12, offset: 0 }],
        queryFn: () =>
            arohanApi.listAssets({
                search: search.trim() || undefined,
                mediaType: mediaType || undefined,
                status: "active",
                limit: 12,
                offset: 0,
            }),
        enabled: open && !initialAsset,
    });

    const activitiesQuery = useQuery({
        queryKey: ["arohan", "activities", { status: "DRAFT", limit: 50, offset: 0 }],
        queryFn: () => arohanApi.listActivities({ status: "DRAFT", limit: 50, offset: 0 }),
        enabled: open && !fixedTarget && targetKind === "activity",
    });

    const assessmentsQuery = useQuery({
        queryKey: ["arohan", "admin", "assessments", { status: "DRAFT", limit: 50, offset: 0 }],
        queryFn: () => arohanApi.listAdminAssessments({ status: "DRAFT", limit: 50, offset: 0 }),
        enabled: open && !fixedTarget && targetKind === "assessment",
    });

    const attachMutation = useMutation({
        mutationFn: async () => {
            if (!effectiveAsset) {
                throw new Error("Select a media asset first.");
            }
            const resolvedKind = fixedTarget?.kind ?? targetKind;
            const resolvedId = (fixedTarget?.id ?? targetId).trim();
            const resolvedVersion = fixedTarget?.version ?? (targetVersion ? Number(targetVersion) : undefined);

            if (!resolvedId) {
                throw new Error(`Select a draft ${resolvedKind} to attach this asset to.`);
            }
            if (!slotKey.trim()) {
                throw new Error("Slot key is required (for example: main_stimulus, option_1, audio_prompt).");
            }

            if (resolvedKind === "activity") {
                return arohanApi.attachActivityAsset(resolvedId, {
                    activityVersion: resolvedVersion,
                    fileId: effectiveAsset.id,
                    assetRole,
                    languageCode: languageCode || null,
                    slotKey: slotKey.trim(),
                });
            }
            return arohanApi.attachAssessmentAsset(resolvedId, {
                assessmentVersion: resolvedVersion,
                fileId: effectiveAsset.id,
                assetRole,
                languageCode: languageCode || null,
                slotKey: slotKey.trim(),
            });
        },
        onSuccess: async () => {
            const resolvedKind = fixedTarget?.kind ?? targetKind;
            const resolvedId = fixedTarget?.id ?? targetId;
            toast.success("Asset attached", `Linked '${effectiveAsset?.name}' cleanly.`);
            if (resolvedKind === "activity") {
                await queryClient.invalidateQueries({ queryKey: ["arohan", "activity", resolvedId] });
                await queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] });
            } else {
                await queryClient.invalidateQueries({ queryKey: ["arohan", "assessment", resolvedId] });
                await queryClient.invalidateQueries({ queryKey: ["arohan", "admin", "assessments"] });
            }
            onClose();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={initialAsset ? `Attach '${initialAsset.name}'` : "Attach Media Asset"}
            description="Bind an uploaded active file from Drive to a specific content slot."
            maxWidth="max-w-2xl"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        variant="primary"
                        loading={attachMutation.isPending}
                        disabled={!effectiveAsset || (!(fixedTarget?.id ?? targetId))}
                        onClick={() => attachMutation.mutate()}
                    >
                        Attach Asset
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                {!initialAsset && (
                    <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative flex-1 min-w-[180px]">
                                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search uploaded files by filename..."
                                    className="pl-8"
                                />
                            </div>
                            <Select
                                value={mediaType}
                                onChange={(e) => setMediaType(e.target.value as "" | "image" | "audio" | "video")}
                                className="w-36"
                            >
                                <option value="">All types</option>
                                <option value="image">Images</option>
                                <option value="audio">Audio</option>
                                <option value="video">Video</option>
                            </Select>
                        </div>

                        <div className="max-h-56 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100">
                            {assetsQuery.isLoading ? (
                                <div className="flex justify-center py-6">
                                    <Spinner size="sm" label="Loading active media..." />
                                </div>
                            ) : assetsQuery.isError ? (
                                <ErrorState
                                    detail={normalizeApiError(assetsQuery.error).detail}
                                    onRetry={() => void assetsQuery.refetch()}
                                />
                            ) : (assetsQuery.data?.assets.length ?? 0) === 0 ? (
                                <EmptyState
                                    title="No active assets found"
                                    description="Upload a PNG/JPEG/WEBP image, audio, or video in the Media Library first."
                                />
                            ) : (
                                assetsQuery.data!.assets.map((asset) => {
                                    const selected = selectedAsset?.id === asset.id;
                                    const Icon = asset.mimeType.startsWith("image/")
                                        ? FileImage
                                        : asset.mimeType.startsWith("audio/")
                                          ? FileAudio
                                          : FileVideo;
                                    return (
                                        <button
                                            key={asset.id}
                                            type="button"
                                            onClick={() => setSelectedAsset(asset)}
                                            className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                                                selected ? "bg-blue-50" : "hover:bg-slate-50"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Icon className="h-4 w-4 text-slate-400 shrink-0" />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-slate-900">{asset.name}</p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {asset.mimeType} · {formatBytes(asset.size)}
                                                    </p>
                                                </div>
                                            </div>
                                            {selected && <Check className="h-4 w-4 text-blue-600 shrink-0" />}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}

                {effectiveAsset && (
                    <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                        <div className="min-w-0">
                            <span className="font-medium text-slate-900">{effectiveAsset.name}</span>
                            <span className="ml-2 text-slate-500">{effectiveAsset.mimeType}</span>
                        </div>
                        <Badge tone="green">Selected</Badge>
                    </div>
                )}

                {!fixedTarget && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <FormField label="Target Type">
                            <Select
                                value={targetKind}
                                onChange={(e) => {
                                    setTargetKind(e.target.value as "activity" | "assessment");
                                    setTargetId("");
                                    setTargetVersion("");
                                }}
                            >
                                <option value="activity">Draft Activity</option>
                                <option value="assessment">Draft Assessment</option>
                            </Select>
                        </FormField>

                        <FormField label={targetKind === "activity" ? "Activity Draft" : "Assessment Draft"}>
                            <Select
                                value={targetId && targetVersion ? `${targetId}:${targetVersion}` : ""}
                                onChange={(e) => {
                                    const [id, ver] = e.target.value.split(":");
                                    setTargetId(id ?? "");
                                    setTargetVersion(ver ?? "");
                                }}
                            >
                                <option value="">Select draft...</option>
                                {targetKind === "activity"
                                    ? activitiesQuery.data?.activities.map((a) => (
                                          <option key={`${a.activityId}-${a.version}`} value={`${a.activityId}:${a.version}`}>
                                              {a.activityId} (v{a.version} · {a.activityType})
                                          </option>
                                      ))
                                    : assessmentsQuery.data?.assessments.map((s) => (
                                          <option
                                              key={`${s.assessmentId}-${s.version}`}
                                              value={`${s.assessmentId}:${s.version}`}
                                          >
                                              {s.assessmentId} (v{s.version} · {s.ageBand})
                                          </option>
                                      ))}
                            </Select>
                        </FormField>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField label="Asset Role" required>
                        <Select value={assetRole} onChange={(e) => setAssetRole(e.target.value)}>
                            {ASSET_ROLES.map((r) => (
                                <option key={r.value} value={r.value}>
                                    {r.label}
                                </option>
                            ))}
                        </Select>
                    </FormField>

                    <FormField
                        label="Slot Key"
                        required
                        hint="Unique per slot & language"
                    >
                        <Input
                            value={slotKey}
                            onChange={(e) => setSlotKey(e.target.value)}
                            placeholder="main_stimulus"
                        />
                    </FormField>

                    <FormField label="Language Scope">
                        <Select
                            value={languageCode}
                            onChange={(e) => setLanguageCode(e.target.value as "" | LanguageCode)}
                        >
                            <option value="">All languages (Shared)</option>
                            <option value="en">English (en)</option>
                            <option value="hi">Hindi (hi)</option>
                        </Select>
                    </FormField>
                </div>
            </div>
        </Dialog>
    );
}
