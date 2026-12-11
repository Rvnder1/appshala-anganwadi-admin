import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Lock, Plus, Search } from "lucide-react";
import {
    Badge,
    Button,
    Card,
    DataTable,
    EmptyState,
    ErrorState,
    Input,
    PaginationBar,
    Select,
    TableSkeleton,
    type ColumnDef,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { AROHAN_ACTIVITY_TYPES } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import type { ArohanActivityType, RubricRecord } from "@/lib/types";
import { RubricDetailDrawer } from "./RubricDetailDrawer";
import { RubricFormModal, type RubricModalMode } from "./RubricFormModal";

const PAGE_LIMIT = 20;

export function RubricsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [rubricIdFilter, setRubricIdFilter] = useState("");
    const [activityTypeFilter, setActivityTypeFilter] = useState<"" | ArohanActivityType>("");
    const [offset, setOffset] = useState(0);

    const [modalMode, setModalMode] = useState<RubricModalMode | null>(() =>
        searchParams.get("action") === "create" ? { kind: "create" } : null,
    );
    const [selectedRef, setSelectedRef] = useState<{ rubricId: string; version?: number } | null>(
        null,
    );

    useEffect(() => {
        if (searchParams.get("action") === "create") {
            const next = new URLSearchParams(searchParams);
            next.delete("action");
            setSearchParams(next, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const rubricsQuery = useQuery({
        queryKey: [
            "arohan",
            "rubrics",
            { rubricId: rubricIdFilter, activityType: activityTypeFilter, limit: PAGE_LIMIT, offset },
        ],
        queryFn: () =>
            arohanApi.listRubrics({
                rubricId: rubricIdFilter.trim() || undefined,
                activityType: activityTypeFilter || undefined,
                limit: PAGE_LIMIT,
                offset,
            }),
    });

    const columns: ColumnDef<RubricRecord>[] = [
        {
            key: "rubricId",
            header: "Rubric ID",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium text-slate-900">{row.rubricId}</span>
                    <Badge tone="neutral" className="font-mono">
                        v{row.version}
                    </Badge>
                </div>
            ),
        },
        {
            key: "activityType",
            header: "Activity Type",
            render: (row) => <span className="font-mono text-xs text-slate-700">{row.activityType}</span>,
        },
        {
            key: "scoringSummary",
            header: "Scoring Summary",
            render: (row) => {
                const maxScore = row.scoringRules?.maxScore;
                const pass = row.scoringRules?.passThreshold;
                const strategy = row.scoringRules?.strategy;
                return (
                    <span className="text-xs text-slate-600">
                        {strategy ? `${String(strategy)} · ` : ""}
                        {maxScore !== undefined ? `max ${String(maxScore)}` : "Custom rules"}
                        {pass !== undefined ? ` · pass ${String(pass)}` : ""}
                    </span>
                );
            },
        },
        {
            key: "references",
            header: "References",
            render: (row) =>
                row.referenceCount > 0 ? (
                    <Badge tone="purple">
                        <Lock className="h-3 w-3" />
                        {row.referenceCount} locked
                    </Badge>
                ) : (
                    <Badge tone="green">Editable (0 refs)</Badge>
                ),
        },
        {
            key: "createdAt",
            header: "Created",
            render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.createdAt)}</span>,
        },
        {
            key: "actions",
            header: "",
            align: "right",
            render: (row) => (
                <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedRef({ rubricId: row.rubricId, version: row.version })}
                    >
                        Inspect
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-4">
            <Card>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                        <div className="relative w-full sm:max-w-xs">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                value={rubricIdFilter}
                                onChange={(e) => {
                                    setRubricIdFilter(e.target.value);
                                    setOffset(0);
                                }}
                                placeholder="Filter exact rubricId..."
                                className="pl-8 font-mono text-xs"
                            />
                        </div>
                        <Select
                            value={activityTypeFilter}
                            onChange={(e) => {
                                setActivityTypeFilter(e.target.value as "" | ArohanActivityType);
                                setOffset(0);
                            }}
                            className="w-52"
                        >
                            <option value="">All activity types</option>
                            {AROHAN_ACTIVITY_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() => setModalMode({ kind: "create" })}
                    >
                        New Rubric
                    </Button>
                </div>

                {rubricsQuery.isLoading ? (
                    <TableSkeleton rows={6} cols={5} />
                ) : rubricsQuery.isError ? (
                    <ErrorState
                        detail={normalizeApiError(rubricsQuery.error).detail}
                        onRetry={() => void rubricsQuery.refetch()}
                    />
                ) : rubricsQuery.data!.rubrics.length === 0 ? (
                    <EmptyState
                        title="No rubrics found"
                        description="Create a versioned scoring rubric before creating activities."
                        action={
                            <Button
                                size="sm"
                                variant="primary"
                                leftIcon={<Plus className="h-3.5 w-3.5" />}
                                onClick={() => setModalMode({ kind: "create" })}
                            >
                                Create Rubric
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <DataTable
                            rows={rubricsQuery.data!.rubrics}
                            columns={columns}
                            rowKey={(r) => `${r.rubricId}:${r.version}`}
                            onRowClick={(r) =>
                                setSelectedRef({ rubricId: r.rubricId, version: r.version })
                            }
                        />
                        <PaginationBar
                            pagination={rubricsQuery.data!.pagination}
                            onPageChange={setOffset}
                        />
                    </>
                )}
            </Card>

            <RubricDetailDrawer
                selected={selectedRef}
                open={Boolean(selectedRef)}
                onClose={() => setSelectedRef(null)}
                onSelectVersion={(version) =>
                    setSelectedRef((prev) => (prev ? { ...prev, version } : null))
                }
                onEdit={(rubric) => setModalMode({ kind: "edit", rubric })}
                onCreateNewVersion={(rubric, nextVersion) =>
                    setModalMode({ kind: "new_version", rubric, nextVersion })
                }
            />

            {modalMode && (
                <RubricFormModal
                    mode={modalMode}
                    open={Boolean(modalMode)}
                    onClose={() => setModalMode(null)}
                    onSaved={(saved) =>
                        setSelectedRef({ rubricId: saved.rubricId, version: saved.version })
                    }
                />
            )}
        </div>
    );
}
