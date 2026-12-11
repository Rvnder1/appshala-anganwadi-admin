import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
    Activity,
    ArrowRight,
    ClipboardList,
    FolderKanban,
    Lock,
    Plus,
    Scale,
    Unlock,
} from "lucide-react";
import { PublishingLockBanner } from "@/components/layout/PublishingLockBanner";
import {
    Badge,
    Button,
    Card,
    CardBody,
    CardHeader,
    EmptyState,
    ErrorState,
    Spinner,
    StatusBadge,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { formatDateTime, formatRelativeTime } from "@/lib/format";

export function OverviewPage() {
    const query = useQuery({
        queryKey: ["arohan", "overview"],
        queryFn: () => arohanApi.getOverview(),
    });

    if (query.isLoading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Spinner size="lg" label="Loading workspace overview..." />
            </div>
        );
    }

    if (query.isError) {
        const err = normalizeApiError(query.error);
        return (
            <Card>
                <ErrorState title={err.title} detail={err.detail} onRetry={() => void query.refetch()} />
            </Card>
        );
    }

    const data = query.data!;
    const { stats, recentUpdates, publishing, admin } = data;

    const metricCards = [
        {
            label: "Rubrics",
            value: stats.rubricsTotal,
            sub: "Versioned scoring definitions",
            to: "/rubrics",
            icon: Scale,
        },
        {
            label: "Activities",
            value: stats.activitiesTotal,
            sub: `${stats.activitiesDraft} draft · ${stats.activitiesValidated} validated · ${stats.activitiesPublished} published`,
            to: "/activities",
            icon: Activity,
        },
        {
            label: "Assessments",
            value: stats.assessmentsTotal,
            sub: `${stats.assessmentsDraft} draft · ${stats.assessmentsValidated} validated · ${stats.assessmentsPublished} published`,
            to: "/assessments",
            icon: ClipboardList,
        },
        {
            label: "Media Assets",
            value: stats.mediaAssetsTotal,
            sub: `${stats.mediaAssetsArchived} archived in Drive`,
            to: "/media",
            icon: FolderKanban,
        },
    ];

    return (
        <div className="space-y-5">
            {!publishing.enabled && <PublishingLockBanner reason={publishing.reason} />}

            {/* Metrics Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {metricCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <Link
                            key={card.label}
                            to={card.to}
                            className="group rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                                <Icon className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
                            </div>
                            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                                {card.value}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
                        </Link>
                    );
                })}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {/* Recent Content Updates */}
                <Card className="lg:col-span-2">
                    <CardHeader
                        title="Recent Content Updates"
                        description="Latest modified activities and assessments across Arohan."
                        actions={
                            <Link to="/activities">
                                <Button size="sm" variant="ghost">
                                    View all
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            </Link>
                        }
                    />
                    {recentUpdates.length === 0 ? (
                        <EmptyState
                            title="No curriculum content yet"
                            description="Create a rubric, activity, or assessment draft to see activity here."
                            action={
                                <Link to="/rubrics">
                                    <Button size="sm" variant="primary" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                                        Create First Rubric
                                    </Button>
                                </Link>
                            }
                        />
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {recentUpdates.map((item) => {
                                const targetPath =
                                    item.kind === "activity"
                                        ? `/activities?selected=${encodeURIComponent(item.id)}&version=${item.version}`
                                        : `/assessments/${encodeURIComponent(item.id)}?version=${item.version}`;
                                return (
                                    <Link
                                        key={`${item.kind}-${item.id}-${item.version}`}
                                        to={targetPath}
                                        className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <Badge tone={item.kind === "assessment" ? "purple" : "neutral"}>
                                                    {item.kind === "assessment" ? "Assessment" : "Activity"}
                                                </Badge>
                                                <span className="truncate text-sm font-medium text-slate-900">
                                                    {item.label}
                                                </span>
                                                <span className="font-mono text-[11px] text-slate-500">
                                                    v{item.version}
                                                </span>
                                            </div>
                                            <p className="mt-0.5 text-xs text-slate-500 truncate">{item.meta}</p>
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0">
                                            <StatusBadge status={item.status} />
                                            <span
                                                className="hidden sm:inline text-xs text-slate-400 tabular-nums"
                                                title={formatDateTime(item.updatedAt)}
                                            >
                                                {formatRelativeTime(item.updatedAt)}
                                            </span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </Card>

                {/* Quick Actions + Gate Status */}
                <div className="space-y-4">
                    <Card>
                        <CardHeader title="Authoring Shortcuts" description={`Signed in as ${admin.name}`} />
                        <CardBody className="space-y-2">
                            <Link to="/rubrics?action=create" className="block">
                                <Button variant="secondary" className="w-full justify-between">
                                    <span>New Scoring Rubric</span>
                                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                                </Button>
                            </Link>
                            <Link to="/activities?action=create" className="block">
                                <Button variant="secondary" className="w-full justify-between">
                                    <span>New Activity Draft</span>
                                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                                </Button>
                            </Link>
                            <Link to="/assessments?action=create" className="block">
                                <Button variant="secondary" className="w-full justify-between">
                                    <span>New Assessment Bundle</span>
                                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                                </Button>
                            </Link>
                            <Link to="/media" className="block">
                                <Button variant="secondary" className="w-full justify-between">
                                    <span>Upload Media Asset</span>
                                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                                </Button>
                            </Link>
                        </CardBody>
                    </Card>

                    <Card>
                        <CardHeader title="Publishing Gate" />
                        <CardBody className="space-y-2.5 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="text-slate-600">Migration 003 Status</span>
                                {publishing.migration003Applied ? (
                                    <Badge tone="green">
                                        <Unlock className="h-3 w-3" />
                                        Applied
                                    </Badge>
                                ) : (
                                    <Badge tone="amber">
                                        <Lock className="h-3 w-3" />
                                        Not Applied
                                    </Badge>
                                )}
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-600">Live AWC Publishing</span>
                                <span className="font-medium text-slate-900">
                                    {publishing.enabled ? "Enabled" : "Blocked (409 Conflict)"}
                                </span>
                            </div>
                        </CardBody>
                    </Card>
                </div>
            </div>
        </div>
    );
}
