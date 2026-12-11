import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Layers,
    Lock,
    Plus,
    Save,
    ShieldCheck,
} from "lucide-react";
import {
    Badge,
    Button,
    ErrorState,
    Spinner,
    StatusBadge,
    useToast,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import type { ActivityDetail, LanguageCode } from "@/lib/types";
import {
    hydrateBuilderState,
    serializeBuilderState,
    type BuilderContentState,
} from "./ActivityPayloadSerializer";
import { validateBuilderState } from "./ActivityPreviewValidator";
import {
    AndroidLayoutPreview,
    type SelectedElementRef,
} from "./AndroidLayoutPreview";
import { ElementPropertyEditor } from "./ElementPropertyEditor";
import { getTemplateSpec } from "./TemplateRegistry";

export function ActivityBuilderPage() {
    const { activityId } = useParams<{ activityId: string }>();
    const [searchParams] = useSearchParams();
    const versionParam = searchParams.get("version");
    const requestedVersion = versionParam ? Number(versionParam) : undefined;

    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const detailQuery = useQuery({
        queryKey: ["arohan", "activity", activityId, requestedVersion],
        queryFn: () => arohanApi.getActivity(activityId!, requestedVersion),
        enabled: Boolean(activityId),
    });

    if (detailQuery.isLoading) {
        return (
            <div className="flex h-96 items-center justify-center">
                <Spinner size="lg" />
            </div>
        );
    }

    if (detailQuery.isError || !detailQuery.data) {
        return (
            <div className="p-6">
                <ErrorState
                    detail={normalizeApiError(detailQuery.error).detail}
                    onRetry={() => void detailQuery.refetch()}
                />
            </div>
        );
    }

    const { activity } = detailQuery.data;

    return (
        <ActivityBuilderWorkspace
            key={`${activity.activityId}:${activity.version}:${activity.updatedAt}`}
            activity={activity}
            onBack={() => navigate(`/activities?selected=${encodeURIComponent(activity.activityId)}&version=${activity.version}`)}
            onRefetch={async () => {
                await queryClient.invalidateQueries({
                    queryKey: ["arohan", "activity", activity.activityId],
                });
                await queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] });
            }}
        />
    );
}

function ActivityBuilderWorkspace({
    activity,
    onBack,
    onRefetch,
}: {
    activity: ActivityDetail;
    onBack: () => void;
    onRefetch: () => Promise<void>;
}) {
    const toast = useToast();
    const template = getTemplateSpec(activity.activityType);
    const isDraft = activity.status === "DRAFT";

    const [draftState, setDraftState] = useState<BuilderContentState>(() =>
        hydrateBuilderState(
            activity.activityType,
            activity.contentPayload,
            activity.defaultLanguageCode,
        ),
    );
    const [isDirty, setIsDirty] = useState(false);
    const [previewLang, setPreviewLang] = useState<LanguageCode>(
        activity.defaultLanguageCode || "en",
    );
    const [selectedElement, setSelectedElement] = useState<SelectedElementRef | null>({
        kind: "header",
    });
    const [backendIssues, setBackendIssues] = useState<string[]>([]);

    // Fetch bound rubric for uiValidationHints parity
    const rubricQuery = useQuery({
        queryKey: ["arohan", "rubric", activity.rubricId, activity.rubricVersion],
        queryFn: () => arohanApi.getRubric(activity.rubricId, activity.rubricVersion),
    });

    // Resolve presigned URLs for all attached assets
    const uniqueFileIds = useMemo(
        () => Array.from(new Set(activity.assets.map((a) => a.fileId))),
        [activity.assets],
    );

    const urlQueries = useQueries({
        queries: uniqueFileIds.map((fileId) => ({
            queryKey: ["arohan", "asset-url", fileId],
            queryFn: () => arohanApi.getAssetUrl(fileId),
            staleTime: 180_000,
        })),
    });

    const urlByFileId = useMemo(() => {
        const map: Record<string, string> = {};
        uniqueFileIds.forEach((fileId, idx) => {
            const url = urlQueries[idx]?.data?.downloadUrl;
            if (url) map[fileId] = url;
        });
        return map;
    }, [uniqueFileIds, urlQueries]);

    const updateState = (next: BuilderContentState) => {
        setDraftState(next);
        setIsDirty(true);
    };

    const saveMutation = useMutation({
        mutationFn: async () => {
            const serialized = serializeBuilderState(draftState);
            return arohanApi.updateActivity(activity.activityId, activity.version, {
                contentPayload: serialized,
            });
        },
        onSuccess: async () => {
            setIsDirty(false);
            setBackendIssues([]);
            toast.success("Activity saved", `${activity.activityId} v${activity.version} updated.`);
            await onRefetch();
        },
        onError: (err) => {
            toast.error("Save failed", normalizeApiError(err).detail);
        },
    });

    const validateMutation = useMutation({
        mutationFn: async () => {
            if (isDirty) {
                const serialized = serializeBuilderState(draftState);
                await arohanApi.updateActivity(activity.activityId, activity.version, {
                    contentPayload: serialized,
                });
                setIsDirty(false);
            }
            return arohanApi.validateActivity(activity.activityId, activity.version);
        },
        onSuccess: async () => {
            setBackendIssues([]);
            toast.success(
                "Validation passed",
                `${activity.activityId} v${activity.version} is now VALIDATED.`,
            );
            await onRefetch();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            setBackendIssues(
                apiErr.validationIssues.length > 0 ? apiErr.validationIssues : [apiErr.detail],
            );
            toast.error("Validation failed", apiErr.detail);
        },
    });

    const clientIssues = useMemo(
        () =>
            validateBuilderState(
                draftState,
                activity.assets,
                activity.supportedLanguages,
            ),
        [draftState, activity.assets, activity.supportedLanguages],
    );

    const addDynamicItem = () => {
        if (!isDraft) return;
        if (template.dynamicCollection === "options") {
            if (draftState.options.length >= template.maxItems) return;
            const nextIdx = draftState.options.length + 1;
            const id = `opt_${Date.now().toString(36).slice(-4)}_${nextIdx}`;
            updateState({
                ...draftState,
                options: [
                    ...draftState.options,
                    {
                        id,
                        label: { en: `Option ${nextIdx}`, hi: `विकल्प ${nextIdx}` },
                        emoji: "⭐",
                        isCorrect: draftState.options.length === 0,
                        _extra: {},
                    },
                ],
            });
            setSelectedElement({ kind: "option", id });
        } else if (template.dynamicCollection === "items") {
            if (draftState.sequenceItems.length >= template.maxItems) return;
            const nextRank =
                draftState.sequenceItems.reduce((m, i) => Math.max(m, i.correctOrderRank), 0) + 1;
            const id = `seq_${Date.now().toString(36).slice(-4)}_${nextRank}`;
            updateState({
                ...draftState,
                sequenceItems: [
                    ...draftState.sequenceItems,
                    {
                        id,
                        label: { en: `Step ${nextRank}`, hi: `कदम ${nextRank}` },
                        emoji: "🔢",
                        correctOrderRank: nextRank,
                        _extra: {},
                    },
                ],
            });
            setSelectedElement({ kind: "sequence", id });
        } else if (template.dynamicCollection === "cards") {
            if (draftState.flipCards.length >= template.maxItems) return;
            const pairNum = Math.floor(draftState.flipCards.length / 2) + 1;
            const suffix = Date.now().toString(36).slice(-3);
            const pairId = `pair_${pairNum}_${suffix}`;
            const c1Id = `card_${pairNum}a_${suffix}`;
            const c2Id = `card_${pairNum}b_${suffix}`;
            updateState({
                ...draftState,
                flipCards: [
                    ...draftState.flipCards,
                    {
                        cardId: c1Id,
                        pairId,
                        label: { en: `Pair ${pairNum}`, hi: `जोड़ी ${pairNum}` },
                        emoji: "🐾",
                        _extra: {},
                    },
                    {
                        cardId: c2Id,
                        pairId,
                        label: { en: `Pair ${pairNum}`, hi: `जोड़ी ${pairNum}` },
                        emoji: "🐾",
                        _extra: {},
                    },
                ],
            });
            setSelectedElement({ kind: "card", id: c1Id });
        }
    };

    return (
        <div className="flex flex-col gap-4">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={onBack}
                        leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                    >
                        Activities
                    </Button>
                    <span className="h-5 w-px bg-slate-200" />
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-semibold text-slate-900">
                                {activity.activityId}
                            </span>
                            <Badge tone="neutral" className="font-mono">
                                v{activity.version}
                            </Badge>
                            <StatusBadge status={activity.status} />
                            <Badge tone="blue">{template.label}</Badge>
                            {isDirty && <Badge tone="amber">Unsaved changes</Badge>}
                        </div>
                        <p className="text-[11px] text-slate-500">
                            Rubric: <span className="font-mono">{activity.rubricId} v{activity.rubricVersion}</span>
                            {" · "}Domain: <span className="font-mono">{activity.domain}</span>
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {isDraft ? (
                        <>
                            <Button
                                size="sm"
                                variant="secondary"
                                disabled={!isDirty || saveMutation.isPending}
                                loading={saveMutation.isPending}
                                onClick={() => saveMutation.mutate()}
                                leftIcon={<Save className="h-3.5 w-3.5" />}
                            >
                                Save Draft
                            </Button>
                            <Button
                                size="sm"
                                disabled={validateMutation.isPending}
                                loading={validateMutation.isPending}
                                onClick={() => validateMutation.mutate()}
                                leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                            >
                                Validate Activity
                            </Button>
                        </>
                    ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                            <Lock className="h-3.5 w-3.5" />
                            Read-only ({activity.status})
                        </div>
                    )}
                </div>
            </div>

            {backendIssues.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                        Backend Validation Issues
                    </div>
                    <ul className="mt-1 list-disc pl-5 space-y-0.5">
                        {backendIssues.map((msg, i) => (
                            <li key={i}>{msg}</li>
                        ))}
                    </ul>
                </div>
            )}

            {/* 3-Column Builder Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left Column: Elements & Validation */}
                <div className="lg:col-span-3 space-y-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                            <Layers className="h-3.5 w-3.5 text-blue-600" />
                            <span>Screen Elements</span>
                        </div>
                        <div className="space-y-1">
                            <ElementNavButton
                                label="Header & Prompt Text"
                                active={selectedElement?.kind === "header"}
                                onClick={() => setSelectedElement({ kind: "header" })}
                            />
                            {template.supportsAudioPrompt && (
                                <ElementNavButton
                                    label="Question Audio (EN / HI)"
                                    active={selectedElement?.kind === "audio_prompt"}
                                    onClick={() => setSelectedElement({ kind: "audio_prompt" })}
                                />
                            )}
                            {template.supportsStimulusImage && (
                                <ElementNavButton
                                    label="Stimulus Image"
                                    active={selectedElement?.kind === "stimulus_image"}
                                    onClick={() => setSelectedElement({ kind: "stimulus_image" })}
                                />
                            )}
                            {template.supportsTracingGuide && (
                                <ElementNavButton
                                    label="Tracing Canvas & Sprites"
                                    active={selectedElement?.kind === "tracing_canvas"}
                                    onClick={() => setSelectedElement({ kind: "tracing_canvas" })}
                                />
                            )}
                            <ElementNavButton
                                label="Scene Background"
                                active={selectedElement?.kind === "background"}
                                onClick={() => setSelectedElement({ kind: "background" })}
                            />
                        </div>

                        {template.dynamicCollection !== "none" && (
                            <div className="pt-2 border-t border-slate-100 space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        {template.collectionLabel}
                                    </span>
                                    {isDraft && (
                                        <button
                                            type="button"
                                            onClick={addDynamicItem}
                                            className="inline-flex items-center gap-0.5 text-xs font-medium text-blue-600 hover:underline"
                                        >
                                            <Plus className="h-3 w-3" />
                                            Add
                                        </button>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    {draftState.options.map((opt) => (
                                        <ElementNavButton
                                            key={opt.id}
                                            label={`${opt.emoji} ${opt.label[previewLang] || opt.id}${opt.isCorrect ? " ✓" : ""}`}
                                            active={
                                                selectedElement?.kind === "option" &&
                                                selectedElement.id === opt.id
                                            }
                                            onClick={() =>
                                                setSelectedElement({ kind: "option", id: opt.id })
                                            }
                                        />
                                    ))}
                                    {draftState.sequenceItems.map((item) => (
                                        <ElementNavButton
                                            key={item.id}
                                            label={`#${item.correctOrderRank} ${item.emoji} ${item.label[previewLang] || item.id}`}
                                            active={
                                                selectedElement?.kind === "sequence" &&
                                                selectedElement.id === item.id
                                            }
                                            onClick={() =>
                                                setSelectedElement({ kind: "sequence", id: item.id })
                                            }
                                        />
                                    ))}
                                    {draftState.flipCards.map((card) => (
                                        <ElementNavButton
                                            key={card.cardId}
                                            label={`${card.emoji} ${card.label[previewLang] || card.cardId} (${card.pairId})`}
                                            active={
                                                selectedElement?.kind === "card" &&
                                                selectedElement.id === card.cardId
                                            }
                                            onClick={() =>
                                                setSelectedElement({ kind: "card", id: card.cardId })
                                            }
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Live Validation Summary */}
                    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-900">
                                Readiness Check
                            </span>
                            {clientIssues.length === 0 ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Ready
                                </span>
                            ) : (
                                <Badge tone="amber">{clientIssues.length} items</Badge>
                            )}
                        </div>
                        {clientIssues.length === 0 ? (
                            <p className="text-[11px] text-slate-500">
                                All required fields for {activity.supportedLanguages.join(", ")} are filled.
                            </p>
                        ) : (
                            <ul className="space-y-1 text-[11px]">
                                {clientIssues.map((issue, i) => (
                                    <li
                                        key={i}
                                        className={
                                            issue.severity === "error"
                                                ? "text-red-700"
                                                : "text-amber-700"
                                        }
                                    >
                                        • {issue.message}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>

                {/* Center Column: Large Android Device Preview */}
                <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <AndroidLayoutPreview
                        state={draftState}
                        assets={activity.assets}
                        urlByFileId={urlByFileId}
                        previewLang={previewLang}
                        onChangeLang={setPreviewLang}
                        defaultLang={activity.defaultLanguageCode}
                        uiValidationHints={rubricQuery.data?.rubric.uiValidationHints}
                        selectedElement={selectedElement}
                        onSelectElement={setSelectedElement}
                    />
                </div>

                {/* Right Column: Selected Element Property Editor */}
                <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4">
                    <ElementPropertyEditor
                        activityId={activity.activityId}
                        activityVersion={activity.version}
                        state={draftState}
                        onChangeState={updateState}
                        assets={activity.assets}
                        urlByFileId={urlByFileId}
                        supportedLanguages={activity.supportedLanguages}
                        selectedElement={selectedElement}
                        disabled={!isDraft}
                        onAssetsChanged={onRefetch}
                    />
                </div>
            </div>
        </div>
    );
}

function ElementNavButton({
    label,
    active,
    onClick,
}: {
    label: string;
    active: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`w-full truncate rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                active
                    ? "bg-blue-50 font-semibold text-blue-700"
                    : "text-slate-700 hover:bg-slate-100"
            }`}
        >
            {label}
        </button>
    );
}
