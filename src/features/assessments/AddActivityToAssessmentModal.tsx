import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Search } from "lucide-react";
import {
    Badge,
    Button,
    Dialog,
    EmptyState,
    ErrorState,
    Input,
    Select,
    Spinner,
    StatusBadge,
    useToast,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { pickLocalizedText } from "@/lib/format";
import type { ActivitySummary, ArohanContentStatus } from "@/lib/types";

export function AddActivityToAssessmentModal({
    assessmentId,
    assessmentVersion,
    existingActivityIds,
    open,
    onClose,
}: {
    assessmentId: string;
    assessmentVersion: number;
    existingActivityIds: Set<string>;
    open: boolean;
    onClose: () => void;
}) {
    const toast = useToast();
    const queryClient = useQueryClient();

    const [searchId, setSearchId] = useState("");
    const [statusFilter, setStatusFilter] = useState<"" | ArohanContentStatus>("");
    const [selectedActivity, setSelectedActivity] = useState<ActivitySummary | null>(null);
    const [isRequired, setIsRequired] = useState(true);

    const activitiesQuery = useQuery({
        queryKey: [
            "arohan",
            "activities",
            { activityId: searchId, status: statusFilter, limit: 30, offset: 0 },
        ],
        queryFn: () =>
            arohanApi.listActivities({
                activityId: searchId.trim() || undefined,
                status: statusFilter || undefined,
                limit: 30,
                offset: 0,
            }),
        enabled: open,
    });

    const addMutation = useMutation({
        mutationFn: async () => {
            if (!selectedActivity) {
                throw new Error("Select an activity version first.");
            }
            return arohanApi.addAssessmentActivity(assessmentId, {
                assessmentVersion,
                activityId: selectedActivity.activityId,
                activityVersion: selectedActivity.version,
                isRequired,
            });
        },
        onSuccess: async () => {
            toast.success(
                "Activity linked",
                `Added '${selectedActivity?.activityId}' v${selectedActivity?.version} to sequence.`,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "assessment", assessmentId] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "admin", "assessments"] }),
            ]);
            setSelectedActivity(null);
            onClose();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const selectable = (activitiesQuery.data?.activities ?? []).filter(
        (a) => a.status !== "ARCHIVED" && !existingActivityIds.has(a.activityId),
    );

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title="Add Activity to Sequence"
            description={`Attach an activity version to ${assessmentId} v${assessmentVersion}.`}
            maxWidth="max-w-2xl"
            footer={
                <div className="flex w-full items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isRequired}
                            onChange={(e) => setIsRequired(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        Mark as required activity
                    </label>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            disabled={!selectedActivity}
                            loading={addMutation.isPending}
                            onClick={() => addMutation.mutate()}
                        >
                            Add to Sequence
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                        <Input
                            value={searchId}
                            onChange={(e) => setSearchId(e.target.value)}
                            placeholder="Filter exact activityId..."
                            className="pl-8 font-mono text-xs"
                        />
                    </div>
                    <Select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as "" | ArohanContentStatus)}
                        className="w-40"
                    >
                        <option value="">All statuses</option>
                        <option value="VALIDATED">VALIDATED</option>
                        <option value="DRAFT">DRAFT</option>
                        <option value="PUBLISHED">PUBLISHED</option>
                    </Select>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-md border border-slate-200">
                    {activitiesQuery.isLoading ? (
                        <div className="flex justify-center py-8">
                            <Spinner size="sm" label="Loading activities..." />
                        </div>
                    ) : activitiesQuery.isError ? (
                        <ErrorState
                            detail={normalizeApiError(activitiesQuery.error).detail}
                            onRetry={() => void activitiesQuery.refetch()}
                        />
                    ) : selectable.length === 0 ? (
                        <EmptyState
                            title="No eligible activities found"
                            description="Activities already in this sequence or marked ARCHIVED are hidden."
                        />
                    ) : (
                        selectable.map((item) => {
                            const isSelected =
                                selectedActivity?.activityId === item.activityId &&
                                selectedActivity?.version === item.version;
                            return (
                                <button
                                    key={`${item.activityId}:${item.version}`}
                                    type="button"
                                    onClick={() => setSelectedActivity(item)}
                                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-xs transition-colors ${
                                        isSelected ? "bg-blue-50" : "hover:bg-slate-50"
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono font-medium text-slate-900">
                                                {item.activityId}
                                            </span>
                                            <Badge tone="neutral" className="font-mono">
                                                v{item.version}
                                            </Badge>
                                            <StatusBadge status={item.status} />
                                        </div>
                                        <p className="mt-0.5 truncate text-slate-500">
                                            {item.activityType} · {item.domain} ·{" "}
                                            {pickLocalizedText(
                                                item.contentPayload?.prompt as
                                                    | Record<string, unknown>
                                                    | undefined,
                                                item.defaultLanguageCode,
                                            )}
                                        </p>
                                    </div>
                                    {isSelected && <Check className="h-4 w-4 shrink-0 text-blue-600" />}
                                </button>
                            );
                        })
                    )}
                </div>
            </div>
        </Dialog>
    );
}
