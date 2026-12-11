import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    CheckCircle2,
    CopyPlus,
    Eye,
    FileImage,
    Link2,
    Lock,
    Pencil,
    Plus,
    Trash2,
} from "lucide-react";
import { PublishingLockBanner } from "@/components/layout/PublishingLockBanner";
import {
    Badge,
    Button,
    Card,
    CardBody,
    CardHeader,
    ErrorState,
    Spinner,
    StatusBadge,
    useToast,
} from "@/components/ui";
import { AssetPickerModal } from "@/features/media/AssetPickerModal";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes, formatDateTime, pickLocalizedText } from "@/lib/format";
import { AddActivityToAssessmentModal } from "./AddActivityToAssessmentModal";
import { AssessmentFormModal, type AssessmentModalMode } from "./AssessmentFormModal";
import { AssessmentPreviewModal } from "./AssessmentPreviewModal";

export function AssessmentBuilderPage() {
    const { assessmentId = "" } = useParams<{ assessmentId: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const toast = useToast();
    const queryClient = useQueryClient();

    const versionParam = searchParams.get("version");
    const requestedVersion = versionParam ? Number(versionParam) : undefined;

    const [validationIssues, setValidationIssues] = useState<string[]>([]);
    const [modalMode, setModalMode] = useState<AssessmentModalMode | null>(null);
    const [showAddActivity, setShowAddActivity] = useState(false);
    const [showAssetPicker, setShowAssetPicker] = useState(false);
    const [showPreview, setShowPreview] = useState(false);

    const overviewQuery = useQuery({
        queryKey: ["arohan", "overview"],
        queryFn: () => arohanApi.getOverview(),
    });

    const detailQuery = useQuery({
        queryKey: ["arohan", "assessment", assessmentId, requestedVersion],
        queryFn: () => arohanApi.getAdminAssessment(assessmentId, requestedVersion),
        enabled: Boolean(assessmentId),
    });

    const invalidateAll = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["arohan", "assessment", assessmentId] }),
            queryClient.invalidateQueries({ queryKey: ["arohan", "admin", "assessments"] }),
            queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] }),
        ]);
    };

    const reorderMutation = useMutation({
        mutationFn: (orderedActivityIds: string[]) =>
            arohanApi.reorderAssessmentActivities(assessmentId, {
                assessmentVersion: detailQuery.data?.assessment.version,
                orderedActivityIds,
            }),
        onSuccess: async () => {
            toast.success("Sequence updated", "Activity order persisted cleanly.");
            await invalidateAll();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const removeActivityMutation = useMutation({
        mutationFn: (activityIdToRemove: string) =>
            arohanApi.removeAssessmentActivity(
                assessmentId,
                activityIdToRemove,
                detailQuery.data?.assessment.version,
            ),
        onSuccess: async () => {
            toast.success("Activity removed", "Activity unlinked from assessment sequence.");
            await invalidateAll();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const removeAssetMutation = useMutation({
        mutationFn: (assetId: string) =>
            arohanApi.removeAssessmentAsset(
                assessmentId,
                assetId,
                detailQuery.data?.assessment.version,
            ),
        onSuccess: async () => {
            toast.success("Asset removed", "Detached asset from assessment.");
            await invalidateAll();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const validateMutation = useMutation({
        mutationFn: async () => {
            setValidationIssues([]);
            return arohanApi.validateAssessment(
                assessmentId,
                detailQuery.data?.assessment.version,
            );
        },
        onSuccess: async (res) => {
            setValidationIssues([]);
            toast.success(
                "Assessment validated",
                `${res.assessment.assessmentId} v${res.assessment.version} passed all checks.`,
            );
            await invalidateAll();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            const issues = apiErr.validationIssues;
            setValidationIssues(issues.length > 0 ? issues : [apiErr.detail]);
            toast.error("Validation failed", apiErr.detail);
        },
    });

    const publishMutation = useMutation({
        mutationFn: () =>
            arohanApi.publishAssessment(assessmentId, detailQuery.data?.assessment.version),
        onSuccess: async () => {
            toast.success("Assessment published", "Now active for entitled AWCs.");
            await invalidateAll();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    if (detailQuery.isLoading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Spinner size="lg" label="Loading assessment builder..." />
            </div>
        );
    }

    if (detailQuery.isError) {
        const err = normalizeApiError(detailQuery.error);
        return (
            <Card>
                <ErrorState title={err.title} detail={err.detail} onRetry={() => void detailQuery.refetch()} />
            </Card>
        );
    }

    const assessment = detailQuery.data!.assessment;
    const versions = detailQuery.data!.versions;
    const maxVersion = versions.reduce((m, v) => Math.max(m, v.version), assessment.version);
    const isDraft = assessment.status === "DRAFT";
    const publishing = overviewQuery.data?.publishing;
    const existingIds = new Set(assessment.activities.map((a) => a.activityId));

    const moveActivity = (index: number, delta: -1 | 1) => {
        const nextIndex = index + delta;
        if (nextIndex < 0 || nextIndex >= assessment.activities.length) return;
        const copy = [...assessment.activities];
        const [moved] = copy.splice(index, 1);
        copy.splice(nextIndex, 0, moved);
        reorderMutation.mutate(copy.map((item) => item.activityId));
    };

    return (
        <div className="space-y-5">
            {/* Top Bar + Breadcrumb */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <Link to="/assessments">
                        <Button size="sm" variant="secondary" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
                            Assessments
                        </Button>
                    </Link>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base font-semibold text-slate-900 truncate">
                                {pickLocalizedText(assessment.title, "en")}
                            </h2>
                            <Badge tone="neutral" className="font-mono">
                                {assessment.assessmentId} v{assessment.version}
                            </Badge>
                            <StatusBadge status={assessment.status} />
                            {assessment.isDefault && <Badge tone="blue">Default</Badge>}
                        </div>
                        <p className="text-xs text-slate-500">
                            Age Band {assessment.ageBand} · Updated {formatDateTime(assessment.updatedAt)}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => setShowPreview(true)}
                    >
                        Preview Sequence
                    </Button>
                    {isDraft && (
                        <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() =>
                                setModalMode({
                                    kind: "edit",
                                    assessment: {
                                        ...assessment,
                                        activityCount: assessment.activities.length,
                                    },
                                })
                            }
                        >
                            Edit Metadata
                        </Button>
                    )}
                    {isDraft && (
                        <Button
                            size="sm"
                            variant="primary"
                            loading={validateMutation.isPending}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => validateMutation.mutate()}
                        >
                            Validate Assessment
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<CopyPlus className="h-3.5 w-3.5" />}
                        onClick={() =>
                            setModalMode({
                                kind: "new_version",
                                assessment: {
                                    ...assessment,
                                    activityCount: assessment.activities.length,
                                },
                                nextVersion: maxVersion + 1,
                            })
                        }
                    >
                        New Version (v{maxVersion + 1})
                    </Button>
                </div>
            </div>

            {publishing && !publishing.enabled && <PublishingLockBanner reason={publishing.reason} compact />}

            {/* Version Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1">Versions:</span>
                {versions.map((v) => {
                    const active = v.version === assessment.version;
                    return (
                        <button
                            key={v.version}
                            type="button"
                            onClick={() => {
                                setValidationIssues([]);
                                setSearchParams({ version: String(v.version) });
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                                active
                                    ? "border-blue-600 bg-blue-50 font-semibold text-blue-700"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                        >
                            v{v.version}
                            <span className="font-sans text-[10px] opacity-75">({v.status})</span>
                        </button>
                    );
                })}
            </div>

            {validationIssues.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                    <div className="flex items-center gap-2 font-semibold">
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                        Assessment Validation Failed ({validationIssues.length} issue
                        {validationIssues.length > 1 ? "s" : ""})
                    </div>
                    <ul className="mt-2 list-disc pl-5 space-y-1">
                        {validationIssues.map((issue, idx) => (
                            <li key={idx}>{issue}</li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {/* Activity Sequence */}
                <Card className="lg:col-span-2">
                    <CardHeader
                        title={`Activity Sequence (${assessment.activities.length})`}
                        description="Ordered checklist delivered to AWCs during this assessment."
                        actions={
                            isDraft && (
                                <Button
                                    size="sm"
                                    variant="primary"
                                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                                    onClick={() => setShowAddActivity(true)}
                                >
                                    Add Activity
                                </Button>
                            )
                        }
                    />
                    {assessment.activities.length === 0 ? (
                        <div className="px-4 py-12 text-center text-xs text-slate-500">
                            No activities linked yet. Add at least one validated or draft activity to sequence this assessment.
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {assessment.activities.map((link, idx) => {
                                const act = link.activity;
                                return (
                                    <div
                                        key={`${link.activityId}:${link.activityVersion}`}
                                        className="flex items-center justify-between gap-3 px-4 py-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                                {idx + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            navigate(
                                                                `/activities?selected=${encodeURIComponent(
                                                                    link.activityId,
                                                                )}&version=${link.activityVersion}`,
                                                            )
                                                        }
                                                        className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                                                    >
                                                        {link.activityId}
                                                    </button>
                                                    <Badge tone="neutral" className="font-mono">
                                                        v{link.activityVersion}
                                                    </Badge>
                                                    {act && <StatusBadge status={act.status} />}
                                                    {link.isRequired && <Badge tone="purple">Required</Badge>}
                                                </div>
                                                <p className="mt-0.5 truncate text-xs text-slate-500">
                                                    {act
                                                        ? `${act.activityType} · ${act.domain} · ${pickLocalizedText(
                                                              act.contentPayload?.prompt as
                                                                  | Record<string, unknown>
                                                                  | undefined,
                                                              act.defaultLanguageCode,
                                                          )}`
                                                        : "Linked activity record"}
                                                </p>
                                            </div>
                                        </div>

                                        {isDraft && (
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    disabled={idx === 0 || reorderMutation.isPending}
                                                    onClick={() => moveActivity(idx, -1)}
                                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                                                    title="Move up"
                                                    aria-label="Move activity up"
                                                >
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={
                                                        idx === assessment.activities.length - 1 ||
                                                        reorderMutation.isPending
                                                    }
                                                    onClick={() => moveActivity(idx, 1)}
                                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                                                    title="Move down"
                                                    aria-label="Move activity down"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={removeActivityMutation.isPending}
                                                    onClick={() =>
                                                        removeActivityMutation.mutate(link.activityId)
                                                    }
                                                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                    title="Remove from sequence"
                                                    aria-label="Remove activity from sequence"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>

                {/* Right Rail: Metadata, Assets, Publish Gate */}
                <div className="space-y-4">
                    <Card>
                        <CardHeader title="Localized Metadata" />
                        <CardBody className="space-y-3 text-xs">
                            <div>
                                <p className="text-slate-500">Title (en)</p>
                                <p className="mt-0.5 font-medium text-slate-900">
                                    {assessment.title.en || "—"}
                                </p>
                            </div>
                            <div>
                                <p className="text-slate-500">Title (hi)</p>
                                <p className="mt-0.5 font-medium text-slate-900">
                                    {assessment.title.hi || "—"}
                                </p>
                            </div>
                            {assessment.description && (
                                <div>
                                    <p className="text-slate-500">Description</p>
                                    <p className="mt-0.5 text-slate-700">
                                        {pickLocalizedText(assessment.description, "en")}
                                    </p>
                                </div>
                            )}
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader
                            title={`Assessment Assets (${assessment.assets.length})`}
                            actions={
                                isDraft && (
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => setShowAssetPicker(true)}
                                        leftIcon={<Link2 className="h-3.5 w-3.5" />}
                                    >
                                        Attach
                                    </Button>
                                )
                            }
                        />
                        <CardBody>
                            {assessment.assets.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                    No cover images or intro audio attached.
                                </p>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {assessment.assets.map((asset) => (
                                        <div
                                            key={asset.id}
                                            className="flex items-center justify-between gap-2 py-2 text-xs"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <FileImage className="h-4 w-4 text-slate-400 shrink-0" />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-slate-900">
                                                        {asset.file?.name ?? asset.fileId}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {asset.slotKey} · {asset.assetRole}
                                                        {asset.file
                                                            ? ` · ${formatBytes(asset.file.size)}`
                                                            : ""}
                                                    </p>
                                                </div>
                                            </div>
                                            {isDraft && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeAssetMutation.mutate(asset.id)}
                                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                    title="Remove asset"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="AWC Publishing" />
                        <CardBody className="space-y-3 text-xs">
                            <Button
                                variant="secondary"
                                className="w-full"
                                disabled={!publishing?.enabled || assessment.status !== "VALIDATED"}
                                loading={publishMutation.isPending}
                                onClick={() => publishMutation.mutate()}
                                leftIcon={<Lock className="h-3.5 w-3.5" />}
                            >
                                {publishing?.enabled
                                    ? assessment.status === "VALIDATED"
                                        ? "Publish to Entitled AWCs"
                                        : "Validate Before Publishing"
                                    : "Publish Locked (Migration 003 Required)"}
                            </Button>
                            {!publishing?.enabled && (
                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                    Live publishing stays disabled until{" "}
                                    <code className="font-mono text-slate-700">
                                        sql/003_arohan_integrity_hardening.sql
                                    </code>{" "}
                                    is applied. Drafts, validation, assets, and previews remain safe from AWC visibility.
                                </p>
                            )}
                        </CardBody>
                    </Card>
                </div>
            </div>

            {modalMode && (
                <AssessmentFormModal
                    mode={modalMode}
                    open={Boolean(modalMode)}
                    onClose={() => setModalMode(null)}
                    onSaved={(saved) => setSearchParams({ version: String(saved.version) })}
                />
            )}

            <AddActivityToAssessmentModal
                assessmentId={assessment.assessmentId}
                assessmentVersion={assessment.version}
                existingActivityIds={existingIds}
                open={showAddActivity}
                onClose={() => setShowAddActivity(false)}
            />

            <AssetPickerModal
                open={showAssetPicker}
                onClose={() => setShowAssetPicker(false)}
                fixedTarget={{
                    kind: "assessment",
                    id: assessment.assessmentId,
                    version: assessment.version,
                }}
            />

            <AssessmentPreviewModal
                assessment={assessment}
                open={showPreview}
                onClose={() => setShowPreview(false)}
            />
        </div>
    );
}
