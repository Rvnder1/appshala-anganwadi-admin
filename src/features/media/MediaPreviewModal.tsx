import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, FileAudio, FileImage, FileVideo, Link2 } from "lucide-react";
import { Badge, Button, Dialog, ErrorState, Spinner } from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { MediaAssetRecord } from "@/lib/types";

export function MediaPreviewModal({
    asset,
    open,
    onClose,
    onAttach,
}: {
    asset: MediaAssetRecord | null;
    open: boolean;
    onClose: () => void;
    onAttach?: (asset: MediaAssetRecord) => void;
}) {
    const [failedAssetKey, setFailedAssetKey] = useState<string | null>(null);
    const currentAssetKey = asset ? `${asset.id}:${open}` : null;
    const mediaLoadError = failedAssetKey && failedAssetKey === currentAssetKey
        ? "Browser failed to load media from object storage."
        : null;

    const urlQuery = useQuery({
        queryKey: ["arohan", "asset-url", asset?.id],
        queryFn: () => arohanApi.getAssetUrl(asset!.id, 300),
        enabled: Boolean(open && asset && asset.available && !asset.isArchived),
        staleTime: 60_000,
        retry: false,
    });

    if (!asset) return null;

    const category = asset.mimeType.startsWith("image/")
        ? "image"
        : asset.mimeType.startsWith("audio/")
          ? "audio"
          : "video";

    const TypeIcon =
        category === "image" ? FileImage : category === "audio" ? FileAudio : FileVideo;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={asset.name}
            description={`${asset.mimeType} · ${formatBytes(asset.size)}`}
            maxWidth="max-w-2xl"
            footer={
                <>
                    {urlQuery.data?.downloadUrl && (
                        <a
                            href={urlQuery.data.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Button variant="secondary" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                                Open Object URL
                            </Button>
                        </a>
                    )}
                    {onAttach && asset.available && !asset.isArchived && (
                        <Button
                            variant="primary"
                            leftIcon={<Link2 className="h-3.5 w-3.5" />}
                            onClick={() => {
                                onClose();
                                onAttach(asset);
                            }}
                        >
                            Attach to Activity / Assessment
                        </Button>
                    )}
                    <Button variant="ghost" onClick={onClose}>
                        Close
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                {(asset.isArchived || !asset.available) && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                        <span>
                            {asset.isArchived
                                ? "This asset is archived in Drive and cannot be used in newly validated activities or assessments."
                                : "This asset is currently marked unavailable for presigned download."}
                        </span>
                    </div>
                )}

                {asset.available && !asset.isArchived && (
                    <div className="flex min-h-56 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-4">
                        {urlQuery.isLoading ? (
                            <Spinner label="Fetching presigned object URL..." />
                        ) : urlQuery.isError ? (
                            <ErrorState
                                title="Unable to load preview URL"
                                detail={normalizeApiError(urlQuery.error).detail}
                                onRetry={() => void urlQuery.refetch()}
                            />
                        ) : mediaLoadError ? (
                            <ErrorState
                                title="Media playback error"
                                detail={mediaLoadError}
                                onRetry={() => {
                                    setFailedAssetKey(null);
                                    void urlQuery.refetch();
                                }}
                            />
                        ) : urlQuery.data ? (
                            category === "image" ? (
                                <img
                                    src={urlQuery.data.downloadUrl}
                                    alt={asset.name}
                                    className="max-h-80 rounded border border-slate-200 bg-white object-contain"
                                    onError={() => setFailedAssetKey(currentAssetKey)}
                                />
                            ) : category === "audio" ? (
                                <div className="w-full max-w-md space-y-3 text-center">
                                    <TypeIcon className="mx-auto h-10 w-10 text-slate-400" />
                                    <audio
                                        controls
                                        className="w-full"
                                        src={urlQuery.data.downloadUrl}
                                        onError={() => setFailedAssetKey(currentAssetKey)}
                                    />
                                </div>
                            ) : (
                                <video
                                    controls
                                    className="max-h-80 w-full rounded border border-slate-200 bg-black"
                                    src={urlQuery.data.downloadUrl}
                                    onError={() => setFailedAssetKey(currentAssetKey)}
                                />
                            )
                        ) : null}
                    </div>
                )}

                <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 text-xs sm:grid-cols-2">
                    <div>
                        <dt className="text-slate-500">Asset UUID</dt>
                        <dd className="mt-0.5 font-mono text-slate-900 break-all">{asset.id}</dd>
                    </div>
                    <div>
                        <dt className="text-slate-500">Status</dt>
                        <dd className="mt-0.5 flex items-center gap-1.5">
                            {asset.isArchived ? (
                                <Badge tone="neutral">Archived</Badge>
                            ) : (
                                <Badge tone="green">Active</Badge>
                            )}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-slate-500">SHA-256</dt>
                        <dd className="mt-0.5 font-mono text-[11px] text-slate-700 break-all">
                            {asset.sha256 || "Not computed"}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-slate-500">Uploaded</dt>
                        <dd className="mt-0.5 text-slate-800">{formatDateTime(asset.createdAt)}</dd>
                    </div>
                </dl>
            </div>
        </Dialog>
    );
}
