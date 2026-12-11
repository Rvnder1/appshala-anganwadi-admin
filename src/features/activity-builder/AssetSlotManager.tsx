import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
    FolderOpen,
    Image as ImageIcon,
    Loader2,
    Trash2,
    UploadCloud,
    Volume2,
} from "lucide-react";
import { Badge, Button, Dialog, Input, useToast } from "@/components/ui";
import { arohanApi, uploadToPresignedUrl } from "@/lib/api";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES_BY_CATEGORY } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import { computeFileSha256 } from "@/lib/sha256";
import type { LanguageCode, LinkedAssetRecord, MediaAssetRecord } from "@/lib/types";
import type { AssetSlotSpec } from "./TemplateRegistry";

export interface ResolvedAssetPreview {
    asset: LinkedAssetRecord;
    url: string | null;
}

export function AssetSlotCard({
    activityId,
    activityVersion,
    slot,
    slotKeyOverride,
    languageCode,
    existingAsset,
    previewUrl,
    disabled = false,
    onChanged,
}: {
    activityId: string;
    activityVersion: number;
    slot: Pick<AssetSlotSpec, "label" | "description" | "assetRole" | "defaultSlotKey" | "required" | "mediaKind">;
    slotKeyOverride?: string;
    languageCode?: LanguageCode | null;
    existingAsset?: LinkedAssetRecord;
    previewUrl?: string | null;
    disabled?: boolean;
    onChanged: () => Promise<void> | void;
}) {
    const toast = useToast();
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = useState(false);
    const [busyLabel, setBusyLabel] = useState<string | null>(null);
    const [libraryOpen, setLibraryOpen] = useState(false);

    const targetSlotKey = slotKeyOverride ?? slot.defaultSlotKey;

    const attachFileId = async (fileId: string) => {
        if (existingAsset) {
            await arohanApi.removeActivityAsset(activityId, existingAsset.id, activityVersion);
        }
        await arohanApi.attachActivityAsset(activityId, {
            activityVersion,
            fileId,
            assetRole: slot.assetRole,
            slotKey: targetSlotKey,
            languageCode: languageCode ?? null,
        });
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["arohan", "activity", activityId] }),
            queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] }),
        ]);
        await onChanged();
    };

    const handleUploadFile = async (file: File) => {
        if (disabled) return;
        const mime = file.type.toLowerCase();
        if (!ALLOWED_UPLOAD_MIME_TYPES.includes(mime as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number])) {
            toast.error("Unsupported file type", `File type '${file.type || "unknown"}' is not allowed.`);
            return;
        }
        if (slot.mediaKind === "image" && !mime.startsWith("image/")) {
            toast.error("Image expected", "Please upload a PNG, JPEG, or WEBP image for this slot.");
            return;
        }
        if (slot.mediaKind === "audio" && !mime.startsWith("audio/")) {
            toast.error("Audio expected", "Please upload an MP3, WAV, OGG, or M4A audio file for this slot.");
            return;
        }
        const maxBytes =
            slot.mediaKind === "image" ? MAX_UPLOAD_BYTES_BY_CATEGORY.image : MAX_UPLOAD_BYTES_BY_CATEGORY.audio;
        if (file.size <= 0 || file.size > maxBytes) {
            toast.error("File too large", `Maximum size is ${formatBytes(maxBytes)}.`);
            return;
        }

        try {
            setBusyLabel("Hashing…");
            const sha256 = await computeFileSha256(file);

            setBusyLabel("Uploading…");
            const presigned = await arohanApi.initiateUpload({
                fileName: file.name,
                mimeType: file.type,
                expectedSizeBytes: file.size,
            });
            await uploadToPresignedUrl(presigned.upload.url, file, presigned.upload.requiredHeaders);

            setBusyLabel("Verifying…");
            const completed = await arohanApi.completeUpload(presigned.intent.id, sha256);
            if (!completed.file?.id) {
                throw new Error("Upload completed without a Drive file ID.");
            }

            setBusyLabel("Linking…");
            await attachFileId(completed.file.id);
            await queryClient.invalidateQueries({ queryKey: ["arohan", "assets"] });
            toast.success("Asset attached", `${file.name} linked to ${slot.label}.`);
        } catch (err) {
            const apiErr = normalizeApiError(err);
            toast.error("Asset upload failed", apiErr.detail);
        } finally {
            setBusyLabel(null);
        }
    };

    const handleRemove = async () => {
        if (!existingAsset || disabled) return;
        try {
            setBusyLabel("Removing…");
            await arohanApi.removeActivityAsset(activityId, existingAsset.id, activityVersion);
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "activity", activityId] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] }),
            ]);
            await onChanged();
            toast.success("Asset removed", `${slot.label} cleared.`);
        } catch (err) {
            toast.error("Failed to remove asset", normalizeApiError(err).detail);
        } finally {
            setBusyLabel(null);
        }
    };

    const handlePickExisting = async (asset: MediaAssetRecord) => {
        try {
            setBusyLabel("Linking…");
            setLibraryOpen(false);
            await attachFileId(asset.id);
            toast.success("Asset linked", `${asset.name} assigned to ${slot.label}.`);
        } catch (err) {
            toast.error("Failed to link asset", normalizeApiError(err).detail);
        } finally {
            setBusyLabel(null);
        }
    };

    return (
        <div
            onDragOver={(e) => {
                if (disabled) return;
                e.preventDefault();
                setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
                if (disabled) return;
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleUploadFile(file);
            }}
            className={`rounded-lg border p-3 transition-colors ${
                dragOver
                    ? "border-blue-500 bg-blue-50/40"
                    : existingAsset
                      ? "border-slate-200 bg-white"
                      : "border-dashed border-slate-300 bg-slate-50/60"
            }`}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept={slot.mediaKind === "image" ? "image/png,image/jpeg,image/webp" : "audio/*"}
                className="hidden"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadFile(file);
                    e.target.value = "";
                }}
            />

            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-slate-900">{slot.label}</span>
                        {languageCode && (
                            <Badge tone="blue" className="uppercase font-mono">
                                {languageCode}
                            </Badge>
                        )}
                        <Badge tone={slot.required ? "amber" : "neutral"}>
                            {slot.required ? "Required" : "Optional"}
                        </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{slot.description}</p>
                </div>
            </div>

            {busyLabel ? (
                <div className="mt-2.5 flex items-center gap-2 rounded bg-blue-50 px-2.5 py-2 text-xs text-blue-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{busyLabel}</span>
                </div>
            ) : existingAsset ? (
                <div className="mt-2.5 space-y-2">
                    <div className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50 p-2">
                        {slot.mediaKind === "image" && previewUrl ? (
                            <img
                                src={previewUrl}
                                alt={existingAsset.file?.name ?? slot.label}
                                className="h-11 w-11 rounded object-cover border border-slate-200 bg-white shrink-0"
                            />
                        ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 shrink-0">
                                {slot.mediaKind === "audio" ? (
                                    <Volume2 className="h-4 w-4 text-blue-600" />
                                ) : (
                                    <ImageIcon className="h-4 w-4" />
                                )}
                            </div>
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-slate-900">
                                {existingAsset.file?.name ?? existingAsset.fileId}
                            </p>
                            <p className="text-[11px] text-slate-500">
                                {existingAsset.file
                                    ? `${existingAsset.file.mimeType} · ${formatBytes(existingAsset.file.size)}`
                                    : "Attached"}
                            </p>
                        </div>
                        {!disabled && (
                            <button
                                type="button"
                                onClick={() => void handleRemove()}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                title="Remove asset"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>

                    {slot.mediaKind === "audio" && previewUrl && (
                        <audio controls preload="none" src={previewUrl} className="h-8 w-full" />
                    )}

                    {!disabled && (
                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => fileInputRef.current?.click()}
                                leftIcon={<UploadCloud className="h-3 w-3" />}
                            >
                                Replace File
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setLibraryOpen(true)}
                                leftIcon={<FolderOpen className="h-3 w-3" />}
                            >
                                Pick Existing
                            </Button>
                        </div>
                    )}
                </div>
            ) : (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                        {disabled ? "No asset attached." : "Drag & drop a file here, or:"}
                    </span>
                    {!disabled && (
                        <div className="flex items-center gap-1.5">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => fileInputRef.current?.click()}
                                leftIcon={<UploadCloud className="h-3 w-3" />}
                            >
                                Upload
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setLibraryOpen(true)}
                                leftIcon={<FolderOpen className="h-3 w-3" />}
                            >
                                Library
                            </Button>
                        </div>
                    )}
                </div>
            )}

            <MediaLibraryPickerDialog
                open={libraryOpen}
                onClose={() => setLibraryOpen(false)}
                mediaKind={slot.mediaKind}
                onSelect={(asset) => void handlePickExisting(asset)}
            />
        </div>
    );
}

function MediaLibraryPickerDialog({
    open,
    onClose,
    mediaKind,
    onSelect,
}: {
    open: boolean;
    onClose: () => void;
    mediaKind: "image" | "audio";
    onSelect: (asset: MediaAssetRecord) => void;
}) {
    const [search, setSearch] = useState("");
    const query = useQuery({
        queryKey: ["arohan", "assets", { mediaKind, search }],
        queryFn: () =>
            arohanApi.listAssets({
                mediaType: mediaKind,
                search: search.trim() || undefined,
                status: "active",
                limit: 30,
                offset: 0,
            }),
        enabled: open,
    });

    const assets = query.data?.assets ?? [];

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={`Select ${mediaKind === "image" ? "Image" : "Audio"} from Media Library`}
            maxWidth="max-w-lg"
        >
            <div className="space-y-3">
                <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Search ${mediaKind} files by name…`}
                />
                {query.isLoading ? (
                    <div className="py-8 text-center text-xs text-slate-500">Loading media library…</div>
                ) : assets.length === 0 ? (
                    <div className="rounded-md border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                        No matching {mediaKind} assets found. Upload a new file directly into the slot.
                    </div>
                ) : (
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
                        {assets.map((asset) => (
                            <button
                                key={asset.id}
                                type="button"
                                onClick={() => onSelect(asset)}
                                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-blue-50/50"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-slate-900">{asset.name}</p>
                                    <p className="text-[11px] text-slate-500">
                                        {asset.mimeType} · {formatBytes(asset.size)}
                                    </p>
                                </div>
                                <span className="shrink-0 text-xs font-medium text-blue-600">Select</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </Dialog>
    );
}
