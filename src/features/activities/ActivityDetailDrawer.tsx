import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlertTriangle,
    CheckCircle2,
    CopyPlus,
    Eye,
    FileImage,
    LayoutTemplate,
    Link2,
    Lock,
    Pencil,
    Trash2,
} from "lucide-react";
import {
    Badge,
    Button,
    Drawer,
    ErrorState,
    Spinner,
    StatusBadge,
    useToast,
} from "@/components/ui";
import { AssetPickerModal } from "@/features/media/AssetPickerModal";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { ActivityDetail } from "@/lib/types";
import { ActivityPreviewModal } from "./ActivityPreviewModal";

export function ActivityDetailDrawer({
    selected,
    open,
    onClose,
    onSelectVersion,
    onEdit,
    onCreateNewVersion,
}: {
    selected: { activityId: string; version?: number } | null;
    open: boolean;
    onClose: () => void;
    onSelectVersion: (version: number) => void;
    onEdit: (activity: ActivityDetail) => void;
    onCreateNewVersion: (activity: ActivityDetail, nextVersion: number) => void;
}) {
    const toast = useToast();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [validationIssues, setValidationIssues] = useState<string[]>([]);
    const [showPicker, setShowPicker] = useState(false);
    const [showPreview, setShowPreview] = useState(false);

    const detailQuery = useQuery({
        queryKey: ["arohan", "activity", selected?.activityId, selected?.version],
        queryFn: () => arohanApi.getActivity(selected!.activityId, selected?.version),
        enabled: Boolean(open && selected?.activityId),
    });

    const validateMutation = useMutation({
        mutationFn: async () => {
            if (!detailQuery.data) return;
            setValidationIssues([]);
            return arohanApi.validateActivity(
                detailQuery.data.activity.activityId,
                detailQuery.data.activity.version,
            );
        },
        onSuccess: async (res) => {
            if (!res) return;
            setValidationIssues([]);
            toast.success(
                "Activity validated",
                `${res.activity.activityId} v${res.activity.version} is now VALIDATED.`,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] }),
                queryClient.invalidateQueries({
                    queryKey: ["arohan", "activity", res.activity.activityId],
                }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] }),
            ]);
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            const issues = apiErr.validationIssues;
            setValidationIssues(issues.length > 0 ? issues : [apiErr.detail]);
            toast.error("Validation failed", apiErr.detail);
        },
    });

    const publishMutation = useMutation({
        mutationFn: async () => {
            if (!detailQuery.data) return;
            return arohanApi.publishActivity(
                detailQuery.data.activity.activityId,
                detailQuery.data.activity.version,
            );
        },
        onSuccess: async (res) => {
            if (!res) return;
            toast.success(
                "Activity published",
                `${res.activity.activityId} v${res.activity.version} is now PUBLISHED.`,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] }),
                queryClient.invalidateQueries({
                    queryKey: ["arohan", "activity", res.activity.activityId],
                }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "assessments"] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] }),
            ]);
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const removeAssetMutation = useMutation({
        mutationFn: (assetId: string) =>
            arohanApi.removeActivityAsset(
                detailQuery.data!.activity.activityId,
                assetId,
                detailQuery.data!.activity.version,
            ),
        onSuccess: async () => {
            toast.success("Asset removed", "Detached asset from activity draft.");
            await queryClient.invalidateQueries({
                queryKey: ["arohan", "activity", selected?.activityId],
            });
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const activity = detailQuery.data?.activity;
    const versions = detailQuery.data?.versions ?? [];
    const maxVersion = versions.reduce((m, v) => Math.max(m, v.version), activity?.version ?? 1);
    const isDraft = activity?.status === "DRAFT";
    const isValidated = activity?.status === "VALIDATED";

    return (
        <>
            <Drawer
                open={open}
                onClose={onClose}
                title={selected ? `Activity: ${selected.activityId}` : "Activity"}
                description="Inspect version details, attach media assets, validate draft, or preview AWC experience."
                width="max-w-2xl"
                footer={
                    activity ? (
                        <>
                            <Button
                                variant="secondary"
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => setShowPreview(true)}
                            >
                                AWC Preview
                            </Button>
                            <Button
                                variant="secondary"
                                leftIcon={<LayoutTemplate className="h-3.5 w-3.5" />}
                                onClick={() => {
                                    onClose();
                                    navigate(
                                        `/activities/${encodeURIComponent(activity.activityId)}/builder?version=${activity.version}`,
                                    );
                                }}
                            >
                                Visual Builder
                            </Button>
                            {isDraft && (
                                <Button
                                    variant="secondary"
                                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                    onClick={() => onEdit(activity)}
                                >
                                    Edit Draft
                                </Button>
                            )}
                            {isDraft && (
                                <Button
                                    variant="primary"
                                    loading={validateMutation.isPending}
                                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                    onClick={() => validateMutation.mutate()}
                                >
                                    Validate Draft
                                </Button>
                            )}
                            {isValidated && (
                                <Button
                                    variant="primary"
                                    loading={publishMutation.isPending}
                                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                    onClick={() => publishMutation.mutate()}
                                >
                                    Publish Activity
                                </Button>
                            )}
                            <Button
                                variant={isDraft || isValidated ? "ghost" : "primary"}
                                leftIcon={<CopyPlus className="h-3.5 w-3.5" />}
                                onClick={() => onCreateNewVersion(activity, maxVersion + 1)}
                            >
                                New Version (v{maxVersion + 1})
                            </Button>
                        </>
                    ) : null
                }
            >
                {detailQuery.isLoading ? (
                    <div className="flex justify-center py-12">
                        <Spinner label="Loading activity..." />
                    </div>
                ) : detailQuery.isError ? (
                    <ErrorState
                        detail={normalizeApiError(detailQuery.error).detail}
                        onRetry={() => void detailQuery.refetch()}
                    />
                ) : activity ? (
                    <div className="space-y-5 text-xs">
                        {/* Version Tabs */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1.5">
                                {versions.map((v) => {
                                    const active = v.version === activity.version;
                                    return (
                                        <button
                                            key={v.version}
                                            type="button"
                                            onClick={() => {
                                                setValidationIssues([]);
                                                onSelectVersion(v.version);
                                            }}
                                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                                                active
                                                    ? "border-blue-600 bg-blue-50 font-semibold text-blue-700"
                                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                            }`}
                                        >
                                            v{v.version}
                                            <span className="font-sans text-[10px] opacity-75">
                                                ({v.status})
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            <StatusBadge status={activity.status} />
                        </div>

                        {!isDraft && (
                            <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
                                <Lock className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
                                <span>
                                    Version v{activity.version} is <strong>{activity.status}</strong> and read-only. Create v{maxVersion + 1} to make changes.
                                </span>
                            </div>
                        )}

                        {validationIssues.length > 0 && (
                            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-900">
                                <div className="flex items-center gap-1.5 font-semibold">
                                    <AlertTriangle className="h-4 w-4 text-red-600" />
                                    Validation Issues
                                </div>
                                <ul className="mt-1.5 list-disc pl-5 space-y-1">
                                    {validationIssues.map((issue, idx) => (
                                        <li key={idx}>{issue}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Metadata */}
                        <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3.5">
                            <div>
                                <dt className="text-slate-500">Activity Type</dt>
                                <dd className="mt-0.5 font-mono font-medium text-slate-900">
                                    {activity.activityType}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-500">Domain</dt>
                                <dd className="mt-0.5 font-mono font-medium text-slate-900">
                                    {activity.domain}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-500">Rubric Binding</dt>
                                <dd className="mt-0.5 font-mono text-slate-800">
                                    {activity.rubricId} v{activity.rubricVersion}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-500">Languages</dt>
                                <dd className="mt-0.5 font-mono text-slate-800">
                                    {activity.supportedLanguages.join(", ")} (default:{" "}
                                    {activity.defaultLanguageCode})
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-500">Updated</dt>
                                <dd className="mt-0.5 text-slate-700">{formatDateTime(activity.updatedAt)}</dd>
                            </div>
                        </dl>

                        {/* Attached Media Assets */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-900">
                                    Attached Media Slots ({activity.assets.length})
                                </span>
                                {isDraft && (
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => setShowPicker(true)}
                                        leftIcon={<Link2 className="h-3.5 w-3.5" />}
                                    >
                                        Attach Media
                                    </Button>
                                )}
                            </div>

                            {activity.assets.length === 0 ? (
                                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/50 px-3 py-4 text-center text-slate-500">
                                    No media attached to this activity version.
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                                    {activity.assets.map((asset) => (
                                        <div
                                            key={asset.id}
                                            className="flex items-center justify-between gap-3 px-3 py-2.5"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <FileImage className="h-4 w-4 text-slate-400 shrink-0" />
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="font-medium text-slate-900 truncate">
                                                            {asset.file?.name ?? asset.fileId}
                                                        </span>
                                                        <Badge tone="neutral" className="font-mono">
                                                            {asset.slotKey}
                                                        </Badge>
                                                        <Badge tone="blue">{asset.assetRole}</Badge>
                                                        {asset.languageCode && (
                                                            <Badge tone="purple">{asset.languageCode}</Badge>
                                                        )}
                                                        {asset.file?.isArchived && (
                                                            <Badge tone="red">Archived File</Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-slate-500">
                                                        {asset.file
                                                            ? `${asset.file.mimeType} · ${formatBytes(asset.file.size)}`
                                                            : "Missing Drive file"}
                                                    </p>
                                                </div>
                                            </div>
                                            {isDraft && (
                                                <button
                                                    type="button"
                                                    disabled={removeAssetMutation.isPending}
                                                    onClick={() => removeAssetMutation.mutate(asset.id)}
                                                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                    title="Detach asset"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Payload JSON Snapshot */}
                        <div className="space-y-1.5">
                            <p className="font-semibold text-slate-900">Content Payload</p>
                            <pre className="max-h-56 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                                {JSON.stringify(activity.contentPayload, null, 2)}
                            </pre>
                        </div>
                    </div>
                ) : null}
            </Drawer>

            {activity && (
                <>
                    <AssetPickerModal
                        open={showPicker}
                        onClose={() => setShowPicker(false)}
                        fixedTarget={{
                            kind: "activity",
                            id: activity.activityId,
                            version: activity.version,
                        }}
                    />
                    <ActivityPreviewModal
                        activity={activity}
                        open={showPreview}
                        onClose={() => setShowPreview(false)}
                    />
                </>
            )}
        </>
    );
}
