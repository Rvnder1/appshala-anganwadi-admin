import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Lock, RefreshCw, Server, ShieldCheck, UploadCloud } from "lucide-react";
import { PublishingLockBanner } from "@/components/layout/PublishingLockBanner";
import { Badge, Button, Card, CardBody, CardHeader, Spinner } from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES_BY_CATEGORY } from "@/lib/constants";
import { API_BASE_URL } from "@/lib/env";
import { formatBytes, formatDateTime } from "@/lib/format";
import { useAuth } from "@/features/auth/AuthContext";

export function SettingsPage() {
    const { admin } = useAuth();
    const overviewQuery = useQuery({
        queryKey: ["arohan", "overview"],
        queryFn: () => arohanApi.getOverview(),
    });
    const healthQuery = useQuery({
        queryKey: ["arohan", "health"],
        queryFn: () => arohanApi.getHealth(),
    });

    const publishing = overviewQuery.data?.publishing;

    return (
        <div className="space-y-5 max-w-4xl">
            {publishing && !publishing.enabled && <PublishingLockBanner reason={publishing.reason} />}

            {/* Admin Session Card */}
            <Card>
                <CardHeader
                    title="Administrator Session"
                    description="Authenticated via HttpOnly cookies issued by @svc/auth."
                    actions={<Badge tone="green"><ShieldCheck className="h-3 w-3" />Active Admin Session</Badge>}
                />
                <CardBody>
                    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
                        <div>
                            <dt className="text-slate-500">Administrator Name</dt>
                            <dd className="mt-1 font-medium text-slate-900">{admin?.name ?? "—"}</dd>
                        </div>
                        <div>
                            <dt className="text-slate-500">Email</dt>
                            <dd className="mt-1 font-medium text-slate-900">{admin?.email ?? "—"}</dd>
                        </div>
                        <div>
                            <dt className="text-slate-500">Admin UUID</dt>
                            <dd className="mt-1 font-mono text-slate-700 break-all">{admin?.id ?? "—"}</dd>
                        </div>
                    </dl>
                </CardBody>
            </Card>

            {/* Backend & Publishing Gate Diagnostics */}
            <Card>
                <CardHeader
                    title="Arohan Backend & Publishing Gate"
                    description="Live service status from /arohan/health and /arohan/overview."
                    actions={
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                                void overviewQuery.refetch();
                                void healthQuery.refetch();
                            }}
                            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                        >
                            Refresh
                        </Button>
                    }
                />
                <CardBody>
                    {healthQuery.isLoading || overviewQuery.isLoading ? (
                        <Spinner size="sm" label="Checking service status..." />
                    ) : (
                        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                            <div className="flex items-start gap-2.5 rounded-md border border-slate-200 p-3">
                                <Server className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                                <div className="space-y-1">
                                    <dt className="font-medium text-slate-900">Service Health</dt>
                                    <dd className="text-slate-600">
                                        {healthQuery.isSuccess ? (
                                            <span className="inline-flex items-center gap-1 text-emerald-700">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Up since {formatDateTime(healthQuery.data.upSince)} (
                                                {healthQuery.data.totalRunTime})
                                            </span>
                                        ) : (
                                            <span className="text-red-600">Health check unreachable</span>
                                        )}
                                    </dd>
                                    <p className="font-mono text-[11px] text-slate-400">
                                        API Base: {API_BASE_URL || "/"}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-2.5 rounded-md border border-slate-200 p-3">
                                <Lock className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                                <div className="space-y-1">
                                    <dt className="font-medium text-slate-900">
                                        Migration 003 (`sql/003_arohan_integrity_hardening.sql`)
                                    </dt>
                                    <dd className="text-slate-600">
                                        {publishing?.enabled ? (
                                            <Badge tone="green">Applied — Publishing Enabled</Badge>
                                        ) : (
                                            <Badge tone="amber">Not Applied — Publishing Locked</Badge>
                                        )}
                                    </dd>
                                    <p className="text-[11px] text-slate-500">
                                        Draft editing, rubric versioning, media uploads, validation, and preview are enabled.
                                    </p>
                                </div>
                            </div>
                        </dl>
                    )}
                </CardBody>
            </Card>

            {/* Media Upload Policy Reference */}
            <Card>
                <CardHeader
                    title="Media Upload Policy"
                    description="Enforced server-side during upload initiation, S3 HeadObject inspection, and magic-byte verification."
                    actions={<UploadCloud className="h-4 w-4 text-slate-400" />}
                />
                <CardBody className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
                            <p className="font-medium text-slate-900">Images</p>
                            <p className="mt-0.5 text-slate-500">
                                Max {formatBytes(MAX_UPLOAD_BYTES_BY_CATEGORY.image)} · PNG, JPEG, WEBP
                            </p>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
                            <p className="font-medium text-slate-900">Audio</p>
                            <p className="mt-0.5 text-slate-500">
                                Max {formatBytes(MAX_UPLOAD_BYTES_BY_CATEGORY.audio)} · MP3/MPEG, MP4, OGG, WAV
                            </p>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
                            <p className="font-medium text-slate-900">Video</p>
                            <p className="mt-0.5 text-slate-500">
                                Max {formatBytes(MAX_UPLOAD_BYTES_BY_CATEGORY.video)} · MP4, WEBM
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {ALLOWED_UPLOAD_MIME_TYPES.map((mime) => (
                            <span
                                key={mime}
                                className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600"
                            >
                                {mime}
                            </span>
                        ))}
                    </div>
                </CardBody>
            </Card>
        </div>
    );
}
