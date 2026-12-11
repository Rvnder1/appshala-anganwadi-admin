import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { PublishingLockBanner } from "@/components/layout/PublishingLockBanner";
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
import { COMMON_AGE_BANDS } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { formatDateTime, pickLocalizedText } from "@/lib/format";
import type { ArohanContentStatus, AssessmentSummary } from "@/lib/types";
import { AssessmentFormModal } from "./AssessmentFormModal";

const PAGE_LIMIT = 20;

export function AssessmentsPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [assessmentIdFilter, setAssessmentIdFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState<"" | ArohanContentStatus>("");
    const [ageBandFilter, setAgeBandFilter] = useState("");
    const [offset, setOffset] = useState(0);
    const [createOpen, setCreateOpen] = useState(() => searchParams.get("action") === "create");

    useEffect(() => {
        if (searchParams.get("action") === "create") {
            const next = new URLSearchParams(searchParams);
            next.delete("action");
            setSearchParams(next, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const overviewQuery = useQuery({
        queryKey: ["arohan", "overview"],
        queryFn: () => arohanApi.getOverview(),
    });

    const listQuery = useQuery({
        queryKey: [
            "arohan",
            "admin",
            "assessments",
            {
                assessmentId: assessmentIdFilter,
                status: statusFilter,
                ageBand: ageBandFilter,
                limit: PAGE_LIMIT,
                offset,
            },
        ],
        queryFn: () =>
            arohanApi.listAdminAssessments({
                assessmentId: assessmentIdFilter.trim() || undefined,
                status: statusFilter || undefined,
                ageBand: ageBandFilter || undefined,
                limit: PAGE_LIMIT,
                offset,
            }),
    });

    const columns: ColumnDef<AssessmentSummary>[] = [
        {
            key: "assessment",
            header: "Assessment",
            render: (row) => (
                <div>
                    <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">
                            {pickLocalizedText(row.title, "en")}
                        </span>
                        {row.isDefault && <Badge tone="blue">Default</Badge>}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {row.assessmentId} · v{row.version}
                    </p>
                </div>
            ),
        },
        {
            key: "ageBand",
            header: "Age Band",
            render: (row) => <Badge tone="neutral">{row.ageBand} yrs</Badge>,
        },
        {
            key: "activities",
            header: "Activities",
            render: (row) => (
                <span className="tabular-nums text-xs text-slate-700">
                    {row.activityCount} linked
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
                <div onClick={(e) => e.stopPropagation()}>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                            navigate(
                                `/assessments/${encodeURIComponent(row.assessmentId)}?version=${row.version}`,
                            )
                        }
                    >
                        Builder
                    </Button>
                </div>
            ),
        },
    ];

    const publishing = overviewQuery.data?.publishing;

    return (
        <div className="space-y-4">
            {publishing && !publishing.enabled && (
                <PublishingLockBanner reason={publishing.reason} compact />
            )}

            <Card>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                        <div className="relative w-full sm:max-w-[230px]">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                value={assessmentIdFilter}
                                onChange={(e) => {
                                    setAssessmentIdFilter(e.target.value);
                                    setOffset(0);
                                }}
                                placeholder="Exact assessmentId..."
                                className="pl-8 font-mono text-xs"
                            />
                        </div>
                        <Select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value as "" | ArohanContentStatus);
                                setOffset(0);
                            }}
                            className="w-40"
                        >
                            <option value="">All statuses</option>
                            <option value="DRAFT">DRAFT</option>
                            <option value="VALIDATED">VALIDATED</option>
                            <option value="PUBLISHED">PUBLISHED</option>
                            <option value="ARCHIVED">ARCHIVED</option>
                        </Select>
                        <Select
                            value={ageBandFilter}
                            onChange={(e) => {
                                setAgeBandFilter(e.target.value);
                                setOffset(0);
                            }}
                            className="w-36"
                        >
                            <option value="">All age bands</option>
                            {COMMON_AGE_BANDS.map((band) => (
                                <option key={band} value={band}>
                                    {band} yrs
                                </option>
                            ))}
                        </Select>
                    </div>

                    <Button
                        size="sm"
                        variant="primary"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() => setCreateOpen(true)}
                    >
                        New Assessment
                    </Button>
                </div>

                {listQuery.isLoading ? (
                    <TableSkeleton rows={6} cols={5} />
                ) : listQuery.isError ? (
                    <ErrorState
                        detail={normalizeApiError(listQuery.error).detail}
                        onRetry={() => void listQuery.refetch()}
                    />
                ) : listQuery.data!.assessments.length === 0 ? (
                    <EmptyState
                        title="No assessments found"
                        description="Create an age-banded assessment bundle and assemble ordered activities."
                        action={
                            <Button
                                size="sm"
                                variant="primary"
                                leftIcon={<Plus className="h-3.5 w-3.5" />}
                                onClick={() => setCreateOpen(true)}
                            >
                                Create Assessment
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <DataTable
                            rows={listQuery.data!.assessments}
                            columns={columns}
                            rowKey={(r) => `${r.assessmentId}:${r.version}`}
                            onRowClick={(r) =>
                                navigate(
                                    `/assessments/${encodeURIComponent(r.assessmentId)}?version=${r.version}`,
                                )
                            }
                        />
                        <PaginationBar
                            pagination={listQuery.data!.pagination}
                            onPageChange={setOffset}
                        />
                    </>
                )}
            </Card>

            <AssessmentFormModal
                mode={{ kind: "create" }}
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                onSaved={(saved) =>
                    navigate(
                        `/assessments/${encodeURIComponent(saved.assessmentId)}?version=${saved.version}`,
                    )
                }
            />
        </div>
    );
}
