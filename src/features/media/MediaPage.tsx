import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    Copy,
    Eye,
    FileAudio,
    FileImage,
    FileVideo,
    Link2,
    RefreshCw,
    Search,
} from "lucide-react";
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
    Tabs,
    useToast,
    type ColumnDef,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { DriveUploadIntentStatus, MediaAssetRecord, UploadHistoryItem } from "@/lib/types";
import { AssetPickerModal } from "./AssetPickerModal";
import { MediaPreviewModal } from "./MediaPreviewModal";
import { MediaUploadPanel } from "./MediaUploadPanel";

const PAGE_LIMIT = 20;

export function MediaPage() {
    const toast = useToast();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState<"assets" | "intents">("assets");
    const [search, setSearch] = useState("");
    const [mediaType, setMediaType] = useState<"" | "image" | "audio" | "video">("");
    const [assetStatus, setAssetStatus] = useState<"active" | "archived" | "all">("active");
    const [assetOffset, setAssetOffset] = useState(0);

    const [intentStatus, setIntentStatus] = useState<"" | DriveUploadIntentStatus>("");
    const [intentOffset, setIntentOffset] = useState(0);

    const [previewAsset, setPreviewAsset] = useState<MediaAssetRecord | null>(null);
    const [attachAsset, setAttachAsset] = useState<MediaAssetRecord | null>(null);

    const assetsQuery = useQuery({
        queryKey: ["arohan", "assets", { search, mediaType, status: assetStatus, limit: PAGE_LIMIT, offset: assetOffset }],
        queryFn: () =>
            arohanApi.listAssets({
                search: search.trim() || undefined,
                mediaType: mediaType || undefined,
                status: assetStatus,
                limit: PAGE_LIMIT,
                offset: assetOffset,
            }),
    });

    const uploadsQuery = useQuery({
        queryKey: ["arohan", "uploads", { status: intentStatus, limit: PAGE_LIMIT, offset: intentOffset }],
        queryFn: () =>
            arohanApi.listUploads({
                status: intentStatus || undefined,
                limit: PAGE_LIMIT,
                offset: intentOffset,
            }),
    });

    const completeRetryMutation = useMutation({
        mutationFn: (uploadId: string) => arohanApi.completeUpload(uploadId),
        onSuccess: async () => {
            toast.success("Upload confirmed", "Existing S3 object verified and promoted to Drive.");
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "assets"] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "uploads"] }),
            ]);
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            toast.error(apiErr.title, apiErr.detail);
        },
    });

    const copyAssetId = async (id: string) => {
        try {
            await navigator.clipboard.writeText(id);
            toast.info("Copied asset ID", id);
        } catch {
            toast.error("Copy failed", "Unable to write to clipboard.");
        }
    };

    const assetColumns: ColumnDef<MediaAssetRecord>[] = [
        {
            key: "name",
            header: "Asset",
            render: (row) => {
                const Icon = row.mimeType.startsWith("image/")
                    ? FileImage
                    : row.mimeType.startsWith("audio/")
                      ? FileAudio
                      : FileVideo;
                return (
                    <div className="flex items-center gap-2.5 min-w-[200px]">
                        <div className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500 shrink-0">
                            <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{row.name}</p>
                            <p className="font-mono text-[11px] text-slate-400 truncate max-w-[220px]">
                                {row.id}
                            </p>
                        </div>
                    </div>
                );
            },
        },
        {
            key: "mimeType",
            header: "Type",
            render: (row) => <span className="font-mono text-xs text-slate-600">{row.mimeType}</span>,
        },
        {
            key: "size",
            header: "Size",
            render: (row) => <span className="text-xs tabular-nums text-slate-600">{formatBytes(row.size)}</span>,
        },
        {
            key: "status",
            header: "Status",
            render: (row) =>
                row.isArchived ? (
                    <Badge tone="neutral">Archived</Badge>
                ) : row.available ? (
                    <Badge tone="green">Active</Badge>
                ) : (
                    <Badge tone="amber">Unavailable</Badge>
                ),
        },
        {
            key: "createdAt",
            header: "Created",
            render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.createdAt)}</span>,
        },
        {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (row) => (
                <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button
                        size="sm"
                        variant="ghost"
                        title="Preview asset"
                        onClick={() => setPreviewAsset(row)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                        Preview
                    </Button>
                    {row.available && !row.isArchived && (
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setAttachAsset(row)}
                            leftIcon={<Link2 className="h-3.5 w-3.5" />}
                        >
                            Attach
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant="ghost"
                        title="Copy Asset UUID"
                        onClick={() => void copyAssetId(row.id)}
                    >
                        <Copy className="h-3.5 w-3.5" />
                    </Button>
                </div>
            ),
        },
    ];

    const intentColumns: ColumnDef<UploadHistoryItem>[] = [
        {
            key: "file",
            header: "File",
            render: (row) => (
                <div>
                    <p className="font-medium text-slate-900">{row.intent.fileName}</p>
                    <p className="font-mono text-[11px] text-slate-400">{row.intent.id}</p>
                </div>
            ),
        },
        {
            key: "mime",
            header: "MIME & Size",
            render: (row) => (
                <div className="text-xs text-slate-600">
                    <span className="font-mono">{row.intent.mimeType}</span> ·{" "}
                    <span className="tabular-nums">{formatBytes(row.intent.expectedSizeBytes)}</span>
                </div>
            ),
        },
        {
            key: "status",
            header: "Intent Status",
            render: (row) => (
                <div className="space-y-0.5">
                    <StatusBadge status={row.intent.status} />
                    {row.intent.failureReason && (
                        <p className="max-w-xs text-[11px] text-red-600 truncate" title={row.intent.failureReason}>
                            {row.intent.failureReason}
                        </p>
                    )}
                </div>
            ),
        },
        {
            key: "updated",
            header: "Updated",
            render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.intent.updatedAt)}</span>,
        },
        {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (row) => (
                <div className="flex items-center justify-end gap-1.5">
                    {row.intent.status === "PENDING" && (
                        <Button
                            size="sm"
                            variant="secondary"
                            loading={completeRetryMutation.isPending}
                            onClick={() => completeRetryMutation.mutate(row.intent.id)}
                            leftIcon={<RefreshCw className="h-3 w-3" />}
                        >
                            Verify &amp; Complete
                        </Button>
                    )}
                    {row.file && (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setPreviewAsset(row.file)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                            View Asset
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-5">
            <MediaUploadPanel />

            <Card>
                <div className="px-4 pt-2">
                    <Tabs
                        active={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            {
                                key: "assets",
                                label: "Drive Assets",
                                badge: assetsQuery.data ? (
                                    <Badge tone="neutral">{assetsQuery.data.pagination.total}</Badge>
                                ) : null,
                            },
                            {
                                key: "intents",
                                label: "Upload Intents & Recovery",
                                badge: uploadsQuery.data ? (
                                    <Badge tone="neutral">{uploadsQuery.data.pagination.total}</Badge>
                                ) : null,
                            },
                        ]}
                    />
                </div>

                {activeTab === "assets" ? (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2 flex-1">
                                <div className="relative w-full sm:max-w-xs">
                                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                                    <Input
                                        value={search}
                                        onChange={(e) => {
                                            setSearch(e.target.value);
                                            setAssetOffset(0);
                                        }}
                                        placeholder="Search filename..."
                                        className="pl-8"
                                    />
                                </div>
                                <Select
                                    value={mediaType}
                                    onChange={(e) => {
                                        setMediaType(e.target.value as "" | "image" | "audio" | "video");
                                        setAssetOffset(0);
                                    }}
                                    className="w-36"
                                >
                                    <option value="">All media</option>
                                    <option value="image">Images</option>
                                    <option value="audio">Audio</option>
                                    <option value="video">Video</option>
                                </Select>
                                <Select
                                    value={assetStatus}
                                    onChange={(e) => {
                                        setAssetStatus(e.target.value as "active" | "archived" | "all");
                                        setAssetOffset(0);
                                    }}
                                    className="w-36"
                                >
                                    <option value="active">Active only</option>
                                    <option value="archived">Archived only</option>
                                    <option value="all">All statuses</option>
                                </Select>
                            </div>
                        </div>

                        {assetsQuery.isLoading ? (
                            <TableSkeleton rows={6} cols={5} />
                        ) : assetsQuery.isError ? (
                            <ErrorState
                                detail={normalizeApiError(assetsQuery.error).detail}
                                onRetry={() => void assetsQuery.refetch()}
                            />
                        ) : assetsQuery.data!.assets.length === 0 ? (
                            <EmptyState
                                title="No matching media assets"
                                description="Upload images, audio, or video above or broaden your filters."
                            />
                        ) : (
                            <>
                                <DataTable
                                    rows={assetsQuery.data!.assets}
                                    columns={assetColumns}
                                    rowKey={(r) => r.id}
                                    onRowClick={(r) => setPreviewAsset(r)}
                                />
                                <PaginationBar
                                    pagination={assetsQuery.data!.pagination}
                                    onPageChange={setAssetOffset}
                                />
                            </>
                        )}
                    </>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                            <Select
                                value={intentStatus}
                                onChange={(e) => {
                                    setIntentStatus(e.target.value as "" | DriveUploadIntentStatus);
                                    setIntentOffset(0);
                                }}
                                className="w-44"
                            >
                                <option value="">All intent statuses</option>
                                <option value="PENDING">PENDING</option>
                                <option value="CONFIRMED">CONFIRMED</option>
                                <option value="FAILED">FAILED</option>
                                <option value="EXPIRED">EXPIRED</option>
                                <option value="CANCELLED">CANCELLED</option>
                            </Select>
                        </div>

                        {uploadsQuery.isLoading ? (
                            <TableSkeleton rows={5} cols={5} />
                        ) : uploadsQuery.isError ? (
                            <ErrorState
                                detail={normalizeApiError(uploadsQuery.error).detail}
                                onRetry={() => void uploadsQuery.refetch()}
                            />
                        ) : uploadsQuery.data!.uploads.length === 0 ? (
                            <EmptyState
                                title="No upload intents recorded"
                                description="Initiated presigned uploads and verification statuses appear here."
                            />
                        ) : (
                            <>
                                <DataTable
                                    rows={uploadsQuery.data!.uploads}
                                    columns={intentColumns}
                                    rowKey={(r) => r.intent.id}
                                />
                                <PaginationBar
                                    pagination={uploadsQuery.data!.pagination}
                                    onPageChange={setIntentOffset}
                                />
                            </>
                        )}
                    </>
                )}
            </Card>

            <MediaPreviewModal
                asset={previewAsset}
                open={Boolean(previewAsset)}
                onClose={() => setPreviewAsset(null)}
                onAttach={(asset) => setAttachAsset(asset)}
            />

            <AssetPickerModal
                open={Boolean(attachAsset)}
                initialAsset={attachAsset}
                onClose={() => setAttachAsset(null)}
            />
        </div>
    );
}
