import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LayoutTemplate, Plus, Search } from "lucide-react";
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
    StatusBadge,
    TableSkeleton,
    type ColumnDef,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { AROHAN_ACTIVITY_TYPES, AROHAN_DOMAINS } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { formatDateTime, pickLocalizedText } from "@/lib/format";
import type {
    ActivitySummary,
    ArohanActivityType,
    ArohanContentStatus,
    ArohanDomain,
} from "@/lib/types";
import { ActivityDetailDrawer } from "./ActivityDetailDrawer";
import { ActivityFormModal, type ActivityModalMode } from "./ActivityFormModal";

const PAGE_LIMIT = 20;

export function ActivitiesPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [activityIdFilter, setActivityIdFilter] = useState("");
    const [typeFilter, setTypeFilter] = useState<"" | ArohanActivityType>("");
    const [domainFilter, setDomainFilter] = useState<"" | ArohanDomain>("");
    const [statusFilter, setStatusFilter] = useState<"" | ArohanContentStatus>("");
    const [offset, setOffset] = useState(0);

    const [modalMode, setModalMode] = useState<ActivityModalMode | null>(() =>
        searchParams.get("action") === "create" ? { kind: "create" } : null,
    );
    const [selectedRef, setSelectedRef] = useState<{ activityId: string; version?: number } | null>(
        () => {
            const selected = searchParams.get("selected");
            if (!selected) return null;
            const ver = searchParams.get("version");
            return { activityId: selected, version: ver ? Number(ver) : undefined };
        },
    );

    useEffect(() => {
        if (searchParams.get("action") || searchParams.get("selected")) {
            const next = new URLSearchParams(searchParams);
            next.delete("action");
            next.delete("selected");
            next.delete("version");
            setSearchParams(next, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const query = useQuery({
        queryKey: [
            "arohan",
            "activities",
            {
                activityId: activityIdFilter,
                activityType: typeFilter,
                domain: domainFilter,
                status: statusFilter,
                limit: PAGE_LIMIT,
                offset,
            },
        ],
        queryFn: () =>
            arohanApi.listActivities({
                activityId: activityIdFilter.trim() || undefined,
                activityType: typeFilter || undefined,
                domain: domainFilter || undefined,
                status: statusFilter || undefined,
                limit: PAGE_LIMIT,
                offset,
            }),
    });

    const columns: ColumnDef<ActivitySummary>[] = [
        {
            key: "activityId",
            header: "Activity ID",
            render: (row) => (
                <div>
                    <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-slate-900">
                            {row.activityId}
                        </span>
                        <Badge tone="neutral" className="font-mono">
                            v{row.version}
                        </Badge>
                    </div>
                    <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                        {pickLocalizedText(
                            row.contentPayload?.prompt as Record<string, unknown> | undefined,
                            row.defaultLanguageCode,
                        )}
                    </p>
                </div>
            ),
        },
        {
            key: "typeDomain",
            header: "Type & Domain",
            render: (row) => (
                <div className="text-xs">
                    <p className="font-mono text-slate-800">{row.activityType}</p>
                    <p className="text-slate-500">{row.domain}</p>
                </div>
            ),
        },
        {
            key: "rubric",
            header: "Rubric",
            render: (row) => (
                <span className="font-mono text-xs text-slate-700">
                    {row.rubricId} v{row.rubricVersion}
                </span>
            ),
        },
        {
            key: "langs",
            header: "Languages",
            render: (row) => (
                <span className="font-mono text-xs text-slate-600">
                    {row.supportedLanguages.join(", ")}
                </span>
            ),
        },
        {
            key: "status",
            header: "Status",
            render: (row) => <StatusBadge status={row.status} />,
        },
        {
            key: "updatedAt",
            header: "Updated",
            render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.updatedAt)}</span>,
        },
        {
            key: "actions",
            header: "",
            align: "right",
            render: (row) => (
                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<LayoutTemplate className="h-3.5 w-3.5" />}
                        onClick={() =>
                            navigate(
                                `/activities/${encodeURIComponent(row.activityId)}/builder?version=${row.version}`,
                            )
                        }
                    >
                        Visual Builder
                    </Button>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                            setSelectedRef({ activityId: row.activityId, version: row.version })
                        }
                    >
                        Open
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
                        <div className="relative w-full sm:max-w-[220px]">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                value={activityIdFilter}
                                onChange={(e) => {
                                    setActivityIdFilter(e.target.value);
                                    setOffset(0);
                                }}
                                placeholder="Exact activityId..."
                                className="pl-8 font-mono text-xs"
                            />
                        </div>
                        <Select
                            value={typeFilter}
                            onChange={(e) => {
                                setTypeFilter(e.target.value as "" | ArohanActivityType);
                                setOffset(0);
                            }}
                            className="w-44"
                        >
                            <option value="">All types</option>
                            {AROHAN_ACTIVITY_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </Select>
                        <Select
                            value={domainFilter}
                            onChange={(e) => {
                                setDomainFilter(e.target.value as "" | ArohanDomain);
                                setOffset(0);
                            }}
                            className="w-40"
                        >
                            <option value="">All domains</option>
                            {AROHAN_DOMAINS.map((d) => (
                                <option key={d.value} value={d.value}>
                                    {d.label}
                                </option>
                            ))}
                        </Select>
                        <Select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value as "" | ArohanContentStatus);
                                setOffset(0);
                            }}
                            className="w-36"
                        >
                            <option value="">All statuses</option>
                            <option value="DRAFT">DRAFT</option>
                            <option value="VALIDATED">VALIDATED</option>
                            <option value="PUBLISHED">PUBLISHED</option>
                            <option value="ARCHIVED">ARCHIVED</option>
                        </Select>
                    </div>

                    <Button
                        size="sm"
                        variant="primary"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() => setModalMode({ kind: "create" })}
                    >
                        New Activity
                    </Button>
                </div>

                {query.isLoading ? (
                    <TableSkeleton rows={6} cols={6} />
                ) : query.isError ? (
                    <ErrorState
                        detail={normalizeApiError(query.error).detail}
                        onRetry={() => void query.refetch()}
                    />
                ) : query.data!.activities.length === 0 ? (
                    <EmptyState
                        title="No activities found"
                        description="Create an activity bound to a rubric to build interactive ECCE tasks."
                        action={
                            <Button
                                size="sm"
                                variant="primary"
                                leftIcon={<Plus className="h-3.5 w-3.5" />}
                                onClick={() => setModalMode({ kind: "create" })}
                            >
                                Create Activity
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <DataTable
                            rows={query.data!.activities}
                            columns={columns}
                            rowKey={(r) => `${r.activityId}:${r.version}`}
                            onRowClick={(r) =>
                                setSelectedRef({ activityId: r.activityId, version: r.version })
                            }
                        />
                        <PaginationBar pagination={query.data!.pagination} onPageChange={setOffset} />
                    </>
                )}
            </Card>

            <ActivityDetailDrawer
                selected={selectedRef}
                open={Boolean(selectedRef)}
                onClose={() => setSelectedRef(null)}
                onSelectVersion={(version) =>
                    setSelectedRef((prev) => (prev ? { ...prev, version } : null))
                }
                onEdit={(activity) => setModalMode({ kind: "edit", activity })}
                onCreateNewVersion={(activity, nextVersion) =>
                    setModalMode({ kind: "new_version", activity, nextVersion })
                }
            />

            {modalMode && (
                <ActivityFormModal
                    mode={modalMode}
                    open={Boolean(modalMode)}
                    onClose={() => setModalMode(null)}
                    onSaved={(saved) => setSelectedRef(saved)}
                />
            )}
        </div>
    );
}
