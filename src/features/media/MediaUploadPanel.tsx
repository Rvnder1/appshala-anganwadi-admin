import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, RefreshCw, UploadCloud } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, useToast } from "@/components/ui";
import { arohanApi, uploadToPresignedUrl } from "@/lib/api";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES_BY_CATEGORY } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import { computeFileSha256 } from "@/lib/sha256";
import type { MediaAssetRecord } from "@/lib/types";

interface LocalUploadJob {
    localId: string;
    file: File;
    progress: number;
    phase: "hashing" | "initiating" | "uploading" | "verifying" | "completed" | "failed";
    uploadId?: string;
    error?: string;
    fileRecord?: MediaAssetRecord;
}

function validateFileClientSide(file: File): string | null {
    const mime = file.type.toLowerCase();
    if (!ALLOWED_UPLOAD_MIME_TYPES.includes(mime as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number])) {
        return `Unsupported file MIME type '${file.type || "unknown"}'. Allowed: PNG, JPEG, WEBP, MP3, MP4 Audio/Video, OGG, WAV, WEBM.`;
    }
    const maxBytes = mime.startsWith("image/")
        ? MAX_UPLOAD_BYTES_BY_CATEGORY.image
        : mime.startsWith("audio/")
          ? MAX_UPLOAD_BYTES_BY_CATEGORY.audio
          : MAX_UPLOAD_BYTES_BY_CATEGORY.video;

    if (file.size <= 0 || file.size > maxBytes) {
        return `File size ${formatBytes(file.size)} exceeds maximum limit (${formatBytes(maxBytes)}).`;
    }
    return null;
}

export function MediaUploadPanel({ onUploaded }: { onUploaded?: (asset: MediaAssetRecord) => void }) {
    const toast = useToast();
    const queryClient = useQueryClient();
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = useState(false);
    const [jobs, setJobs] = useState<LocalUploadJob[]>([]);

    const updateJob = (localId: string, patch: Partial<LocalUploadJob>) => {
        setJobs((prev) => prev.map((j) => (j.localId === localId ? { ...j, ...patch } : j)));
    };

    const runUploadJob = async (job: LocalUploadJob, existingUploadId?: string) => {
        try {
            updateJob(job.localId, { phase: "hashing", error: undefined, progress: 0 });
            const sha256 = await computeFileSha256(job.file);

            updateJob(job.localId, { phase: "initiating" });
            const presigned = existingUploadId
                ? await arohanApi.retryUpload(existingUploadId)
                : await arohanApi.initiateUpload({
                      fileName: job.file.name,
                      mimeType: job.file.type,
                      expectedSizeBytes: job.file.size,
                  });

            updateJob(job.localId, { uploadId: presigned.intent.id, phase: "uploading" });
            await uploadToPresignedUrl(
                presigned.upload.url,
                job.file,
                presigned.upload.requiredHeaders,
                (percent) => updateJob(job.localId, { progress: percent }),
            );

            updateJob(job.localId, { phase: "verifying", progress: 100 });
            const completed = await arohanApi.completeUpload(presigned.intent.id, sha256);

            updateJob(job.localId, {
                phase: "completed",
                fileRecord: completed.file ?? undefined,
            });
            toast.success("Upload verified", `${job.file.name} uploaded to Drive & verified cleanly.`);
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "assets"] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "uploads"] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] }),
            ]);
            if (completed.file) {
                onUploaded?.(completed.file);
            }
        } catch (err) {
            const apiErr = normalizeApiError(err);
            updateJob(job.localId, {
                phase: "failed",
                error: `${apiErr.title}: ${apiErr.detail}`,
            });
            toast.error("Upload failed", apiErr.detail);
            await queryClient.invalidateQueries({ queryKey: ["arohan", "uploads"] });
        }
    };

    const enqueueFiles = (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        for (const file of Array.from(fileList)) {
            const clientError = validateFileClientSide(file);
            const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            if (clientError) {
                setJobs((prev) => [
                    { localId, file, progress: 0, phase: "failed", error: clientError },
                    ...prev,
                ]);
                continue;
            }
            const job: LocalUploadJob = { localId, file, progress: 0, phase: "hashing" };
            setJobs((prev) => [job, ...prev]);
            void runUploadJob(job);
        }
    };

    return (
        <Card>
            <CardHeader
                title="Upload Media Asset"
                description="Presigned direct-to-object-storage PUT with client SHA-256 checksum & server magic-byte validation."
                actions={
                    <Button
                        size="sm"
                        variant="primary"
                        leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
                        onClick={() => inputRef.current?.click()}
                    >
                        Select Files
                    </Button>
                }
            />
            <CardBody className="space-y-3">
                <input
                    ref={inputRef}
                    type="file"
                    multiple
                    accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
                    className="hidden"
                    onChange={(e) => {
                        enqueueFiles(e.target.files);
                        e.target.value = "";
                    }}
                />

                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        enqueueFiles(e.dataTransfer.files);
                    }}
                    onClick={() => inputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-7 text-center transition-colors ${
                        dragOver
                            ? "border-blue-500 bg-blue-50/50"
                            : "border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50"
                    }`}
                >
                    <UploadCloud className="h-6 w-6 text-slate-400" />
                    <p className="mt-2 text-xs font-medium text-slate-800">
                        Drop files here or click to browse
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                        Images up to 10 MB (PNG, JPEG, WEBP) · Audio up to 25 MB · Video up to 100 MB
                    </p>
                </div>

                {jobs.length > 0 && (
                    <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                        {jobs.map((job) => (
                            <div key={job.localId} className="px-3 py-2.5 text-xs">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate font-medium text-slate-900">{job.file.name}</p>
                                        <p className="text-[11px] text-slate-500">
                                            {job.file.type || "unknown"} · {formatBytes(job.file.size)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {job.phase === "completed" ? (
                                            <Badge tone="green">
                                                <CheckCircle2 className="h-3 w-3" />
                                                Verified
                                            </Badge>
                                        ) : job.phase === "failed" ? (
                                            <>
                                                <Badge tone="red">
                                                    <AlertCircle className="h-3 w-3" />
                                                    Failed
                                                </Badge>
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() => void runUploadJob(job, job.uploadId)}
                                                    leftIcon={<RefreshCw className="h-3 w-3" />}
                                                >
                                                    Retry
                                                </Button>
                                            </>
                                        ) : (
                                            <Badge tone="blue">
                                                {job.phase === "hashing"
                                                    ? "Hashing SHA-256..."
                                                    : job.phase === "initiating"
                                                      ? "Presigning..."
                                                      : job.phase === "uploading"
                                                        ? `Uploading ${job.progress}%`
                                                        : "Verifying bytes..."}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                                {job.phase === "uploading" && (
                                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full bg-blue-600 transition-all"
                                            style={{ width: `${job.progress}%` }}
                                        />
                                    </div>
                                )}
                                {job.error && (
                                    <p className="mt-1.5 text-[11px] text-red-600">{job.error}</p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </CardBody>
        </Card>
    );
}
