import { useQuery } from "@tanstack/react-query";
import { CopyPlus, Lock, Pencil } from "lucide-react";
import { Badge, Button, Drawer, ErrorState, Spinner } from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import type { RubricRecord } from "@/lib/types";

export function RubricDetailDrawer({
    selected,
    open,
    onClose,
    onSelectVersion,
    onEdit,
    onCreateNewVersion,
}: {
    selected: { rubricId: string; version?: number } | null;
    open: boolean;
    onClose: () => void;
    onSelectVersion: (version: number) => void;
    onEdit: (rubric: RubricRecord) => void;
    onCreateNewVersion: (rubric: RubricRecord, nextVersion: number) => void;
}) {
    const query = useQuery({
        queryKey: ["arohan", "rubric", selected?.rubricId, selected?.version],
        queryFn: () => arohanApi.getRubric(selected!.rubricId, selected?.version),
        enabled: Boolean(open && selected?.rubricId),
    });

    const rubric = query.data?.rubric;
    const versions = query.data?.versions ?? [];
    const maxVersion = versions.reduce((max, v) => Math.max(max, v.version), rubric?.version ?? 1);

    return (
        <Drawer
            open={open}
            onClose={onClose}
            title={selected ? `Rubric: ${selected.rubricId}` : "Rubric"}
            description="Inspect version history, active references, scoring rules, and UI validation hints."
            footer={
                rubric ? (
                    <>
                        {rubric.referenceCount === 0 && (
                            <Button
                                variant="secondary"
                                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                                onClick={() => onEdit(rubric)}
                            >
                                Edit v{rubric.version}
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            leftIcon={<CopyPlus className="h-3.5 w-3.5" />}
                            onClick={() => onCreateNewVersion(rubric, maxVersion + 1)}
                        >
                            Create Version {maxVersion + 1}
                        </Button>
                    </>
                ) : null
            }
        >
            {query.isLoading ? (
                <div className="flex justify-center py-12">
                    <Spinner label="Loading rubric details..." />
                </div>
            ) : query.isError ? (
                <ErrorState
                    detail={normalizeApiError(query.error).detail}
                    onRetry={() => void query.refetch()}
                />
            ) : rubric ? (
                <div className="space-y-5 text-xs">
                    {/* Version Switcher */}
                    <div>
                        <p className="mb-1.5 font-medium text-slate-700">Versions</p>
                        <div className="flex flex-wrap gap-1.5">
                            {versions.map((v) => {
                                const active = v.version === rubric.version;
                                return (
                                    <button
                                        key={v.version}
                                        type="button"
                                        onClick={() => onSelectVersion(v.version)}
                                        className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                                            active
                                                ? "border-blue-600 bg-blue-50 font-semibold text-blue-700"
                                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                        }`}
                                    >
                                        v{v.version}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {rubric.referenceCount > 0 && (
                        <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-700">
                            <Lock className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
                            <span>
                                Immutable version: referenced by{" "}
                                <strong className="font-semibold">{rubric.referenceCount}</strong>{" "}
                                activity or evaluation record(s). Create v{maxVersion + 1} to evolve scoring logic.
                            </span>
                        </div>
                    )}

                    <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3.5">
                        <div>
                            <dt className="text-slate-500">Activity Type</dt>
                            <dd className="mt-1 font-mono font-medium text-slate-900">
                                {rubric.activityType}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-slate-500">References</dt>
                            <dd className="mt-1 tabular-nums font-medium text-slate-900">
                                {rubric.referenceCount}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-slate-500">Created At</dt>
                            <dd className="mt-1 text-slate-800">{formatDateTime(rubric.createdAt)}</dd>
                        </div>
                        <div>
                            <dt className="text-slate-500">Created By Admin</dt>
                            <dd className="mt-1 font-mono text-[11px] text-slate-600 truncate">
                                {rubric.createdBy || "System"}
                            </dd>
                        </div>
                    </dl>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-900">Scoring Rules</span>
                            <Badge tone="purple">Backend Evaluation Only</Badge>
                        </div>
                        <pre className="max-h-60 overflow-auto rounded-md border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                            {JSON.stringify(rubric.scoringRules, null, 2)}
                        </pre>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-900">UI Validation Hints</span>
                            <Badge tone="neutral">Client Hints</Badge>
                        </div>
                        <pre className="max-h-48 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800">
                            {rubric.uiValidationHints
                                ? JSON.stringify(rubric.uiValidationHints, null, 2)
                                : "null (No custom UI hints)"}
                        </pre>
                    </div>
                </div>
            ) : null}
        </Drawer>
    );
}
