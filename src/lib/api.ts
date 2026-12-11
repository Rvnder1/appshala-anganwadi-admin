import { apiUrl } from "./env";
import { ApiError } from "./errors";
import type {
    ActivityDetail,
    ActivitySummary,
    ActivityVersionSummary,
    AdminUser,
    ApiSuccessEnvelope,
    ArohanActivityType,
    ArohanContentStatus,
    ArohanDomain,
    AssessmentActivityLink,
    AssessmentDetail,
    AssessmentSummary,
    AssessmentVersionSummary,
    AssetUrlResponse,
    DriveUploadIntentStatus,
    HealthResponse,
    LanguageCode,
    LinkedAssetRecord,
    LocalizedText,
    MediaAssetRecord,
    OverviewResponse,
    PaginationMeta,
    RubricRecord,
    UploadHistoryItem,
    UploadPresignResponse,
} from "./types";

let refreshPromise: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
    onSessionExpired = handler;
}

async function refreshAdminSession(): Promise<boolean> {
    if (!refreshPromise) {
        refreshPromise = (async () => {
            try {
                const res = await fetch(apiUrl("/auth/admins/refresh"), {
                    method: "POST",
                    credentials: "include",
                });
                return res.ok;
            } catch {
                return false;
            } finally {
                refreshPromise = null;
            }
        })();
    }
    return refreshPromise;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
    let payload: unknown = null;
    try {
        payload = await res.json();
    } catch {
        // fallback when response body is non-JSON
    }

    if (payload && typeof payload === "object") {
        const obj = payload as Record<string, unknown>;
        return new ApiError({
            status: typeof obj.status === "number" ? obj.status : res.status,
            title: typeof obj.title === "string" ? obj.title : res.statusText || "Request Error",
            detail:
                typeof obj.detail === "string"
                    ? obj.detail
                    : `Request failed with HTTP status ${res.status}`,
            instance: typeof obj.instance === "string" ? obj.instance : undefined,
            type: typeof obj.type === "string" ? obj.type : undefined,
            data: obj.data,
        });
    }

    return new ApiError({
        status: res.status,
        title: res.statusText || "Request Failed",
        detail: `Request failed with HTTP status ${res.status}`,
    });
}

interface RequestOptions extends Omit<RequestInit, "body"> {
    body?: unknown;
    skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { body, skipAuthRefresh = false, headers: customHeaders, ...rest } = options;

    const headers = new Headers(customHeaders);
    if (body !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const doFetch = () =>
        fetch(apiUrl(path), {
            ...rest,
            headers,
            credentials: "include",
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });

    let res = await doFetch();

    if (res.status === 401 && !skipAuthRefresh) {
        const refreshed = await refreshAdminSession();
        if (refreshed) {
            res = await doFetch();
        } else {
            onSessionExpired?.();
        }
    }

    if (!res.ok) {
        throw await parseErrorResponse(res);
    }

    const json = (await res.json()) as ApiSuccessEnvelope<T>;
    return json.data;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== "") {
            qs.set(key, String(value));
        }
    }
    const str = qs.toString();
    return str ? `?${str}` : "";
}

export const authApi = {
    login(input: { email: string; password: string }) {
        return apiRequest<AdminUser>("/auth/admins/login", {
            method: "POST",
            body: input,
            skipAuthRefresh: true,
        });
    },
    refresh() {
        return apiRequest<AdminUser>("/auth/admins/refresh", {
            method: "POST",
            skipAuthRefresh: true,
        });
    },
    logout() {
        return apiRequest<null>("/auth/admins/logout", {
            method: "DELETE",
            skipAuthRefresh: true,
        });
    },
};

export const arohanApi = {
    getHealth() {
        return apiRequest<HealthResponse>("/arohan/health", { skipAuthRefresh: true });
    },
    getOverview() {
        return apiRequest<OverviewResponse>("/arohan/overview");
    },

    // Rubrics
    listRubrics(params: {
        rubricId?: string;
        activityType?: ArohanActivityType;
        limit?: number;
        offset?: number;
    } = {}) {
        return apiRequest<{ rubrics: RubricRecord[]; pagination: PaginationMeta }>(
            `/arohan/rubrics${buildQuery(params)}`,
        );
    },
    getRubric(rubricId: string, version?: number) {
        return apiRequest<{ rubric: RubricRecord; versions: RubricRecord[] }>(
            `/arohan/rubrics/${encodeURIComponent(rubricId)}${buildQuery({ version })}`,
        );
    },
    createRubric(input: {
        rubricId: string;
        version?: number;
        activityType: ArohanActivityType;
        scoringRules: Record<string, unknown>;
        uiValidationHints?: Record<string, unknown> | null;
    }) {
        return apiRequest<RubricRecord>("/arohan/rubrics", { method: "POST", body: input });
    },
    updateRubric(
        rubricId: string,
        version: number | undefined,
        input: {
            version?: number;
            activityType?: ArohanActivityType;
            scoringRules?: Record<string, unknown>;
            uiValidationHints?: Record<string, unknown> | null;
        },
    ) {
        return apiRequest<RubricRecord>(
            `/arohan/rubrics/${encodeURIComponent(rubricId)}${buildQuery({ version })}`,
            { method: "PUT", body: input },
        );
    },

    // Activities
    listActivities(params: {
        activityId?: string;
        activityType?: ArohanActivityType;
        domain?: ArohanDomain;
        status?: ArohanContentStatus;
        limit?: number;
        offset?: number;
    } = {}) {
        return apiRequest<{ activities: ActivitySummary[]; pagination: PaginationMeta }>(
            `/arohan/activities${buildQuery(params)}`,
        );
    },
    getActivity(activityId: string, version?: number) {
        return apiRequest<{ activity: ActivityDetail; versions: ActivityVersionSummary[] }>(
            `/arohan/activities/${encodeURIComponent(activityId)}${buildQuery({ version })}`,
        );
    },
    createActivity(input: {
        activityId: string;
        version?: number;
        activityType: ArohanActivityType;
        domain: ArohanDomain;
        rubricId: string;
        rubricVersion: number;
        defaultLanguageCode?: LanguageCode;
        supportedLanguages?: LanguageCode[];
        contentPayload: Record<string, unknown>;
    }) {
        return apiRequest<ActivitySummary>("/arohan/activities", { method: "POST", body: input });
    },
    updateActivity(
        activityId: string,
        version: number | undefined,
        input: {
            version?: number;
            activityType?: ArohanActivityType;
            domain?: ArohanDomain;
            rubricId?: string;
            rubricVersion?: number;
            defaultLanguageCode?: LanguageCode;
            supportedLanguages?: LanguageCode[];
            contentPayload?: Record<string, unknown>;
        },
    ) {
        return apiRequest<ActivitySummary>(
            `/arohan/activities/${encodeURIComponent(activityId)}${buildQuery({ version })}`,
            { method: "PUT", body: input },
        );
    },
    validateActivity(activityId: string, version?: number) {
        return apiRequest<{ activity: ActivitySummary; validation: { valid: boolean; issues: string[] } }>(
            `/arohan/activities/${encodeURIComponent(activityId)}/validate`,
            { method: "POST", body: version !== undefined ? { version } : {} },
        );
    },
    publishActivity(activityId: string, version?: number) {
        return apiRequest<{ activity: ActivitySummary }>(
            `/arohan/activities/${encodeURIComponent(activityId)}/publish`,
            { method: "POST", body: version !== undefined ? { version } : {} },
        );
    },
    attachActivityAsset(
        activityId: string,
        input: {
            activityVersion?: number;
            fileId: string;
            assetRole: string;
            languageCode?: LanguageCode | null;
            slotKey: string;
        },
    ) {
        return apiRequest<LinkedAssetRecord>(
            `/arohan/activities/${encodeURIComponent(activityId)}/assets`,
            { method: "POST", body: input },
        );
    },
    removeActivityAsset(activityId: string, assetId: string, version?: number) {
        return apiRequest<{ deleted: boolean; assetId: string }>(
            `/arohan/activities/${encodeURIComponent(activityId)}/assets/${encodeURIComponent(assetId)}${buildQuery({ version })}`,
            { method: "DELETE" },
        );
    },

    // Assessments (Admin)
    listAdminAssessments(params: {
        assessmentId?: string;
        status?: ArohanContentStatus;
        ageBand?: string;
        limit?: number;
        offset?: number;
    } = {}) {
        return apiRequest<{ assessments: AssessmentSummary[]; pagination: PaginationMeta }>(
            `/arohan/admin/assessments${buildQuery(params)}`,
        );
    },
    getAdminAssessment(assessmentId: string, version?: number) {
        return apiRequest<{ assessment: AssessmentDetail; versions: AssessmentVersionSummary[] }>(
            `/arohan/admin/assessments/${encodeURIComponent(assessmentId)}${buildQuery({ version })}`,
        );
    },
    createAssessment(input: {
        assessmentId: string;
        version?: number;
        title: LocalizedText;
        description?: LocalizedText | null;
        ageBand: string;
        isDefault?: boolean;
    }) {
        return apiRequest<AssessmentSummary>("/arohan/assessments", { method: "POST", body: input });
    },
    updateAssessment(
        assessmentId: string,
        version: number | undefined,
        input: {
            version?: number;
            title?: LocalizedText;
            description?: LocalizedText | null;
            ageBand?: string;
            isDefault?: boolean;
        },
    ) {
        return apiRequest<AssessmentSummary>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}${buildQuery({ version })}`,
            { method: "PUT", body: input },
        );
    },
    addAssessmentActivity(
        assessmentId: string,
        input: {
            assessmentVersion?: number;
            activityId: string;
            activityVersion: number;
            sortOrder?: number;
            isRequired?: boolean;
        },
    ) {
        return apiRequest<AssessmentActivityLink>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/activities`,
            { method: "POST", body: input },
        );
    },
    reorderAssessmentActivities(
        assessmentId: string,
        input: { assessmentVersion?: number; orderedActivityIds: string[] },
    ) {
        return apiRequest<{ reordered: boolean; orderedActivityIds: string[] }>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/activities/reorder`,
            { method: "PUT", body: input },
        );
    },
    removeAssessmentActivity(assessmentId: string, activityId: string, version?: number) {
        return apiRequest<{ removed: boolean; activityId: string }>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/activities/${encodeURIComponent(activityId)}${buildQuery({ version })}`,
            { method: "DELETE" },
        );
    },
    validateAssessment(assessmentId: string, version?: number) {
        return apiRequest<{ assessment: AssessmentSummary; validation: { valid: boolean; issues: string[] } }>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/validate`,
            { method: "POST", body: version !== undefined ? { version } : {} },
        );
    },
    publishAssessment(assessmentId: string, version?: number) {
        return apiRequest<{ assessment: AssessmentSummary }>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/publish`,
            { method: "POST", body: version !== undefined ? { version } : {} },
        );
    },
    attachAssessmentAsset(
        assessmentId: string,
        input: {
            assessmentVersion?: number;
            fileId: string;
            assetRole: string;
            languageCode?: LanguageCode | null;
            slotKey: string;
        },
    ) {
        return apiRequest<LinkedAssetRecord>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/assets`,
            { method: "POST", body: input },
        );
    },
    removeAssessmentAsset(assessmentId: string, assetId: string, version?: number) {
        return apiRequest<{ deleted: boolean; assetId: string }>(
            `/arohan/assessments/${encodeURIComponent(assessmentId)}/assets/${encodeURIComponent(assetId)}${buildQuery({ version })}`,
            { method: "DELETE" },
        );
    },

    // Media Assets & Uploads
    listAssets(params: {
        search?: string;
        mediaType?: "image" | "audio" | "video";
        status?: "active" | "archived" | "all";
        limit?: number;
        offset?: number;
    } = {}) {
        return apiRequest<{ assets: MediaAssetRecord[]; pagination: PaginationMeta }>(
            `/arohan/assets${buildQuery(params)}`,
        );
    },
    getAsset(assetId: string) {
        return apiRequest<MediaAssetRecord>(`/arohan/assets/${encodeURIComponent(assetId)}`);
    },
    getAssetUrl(assetId: string, expiresIn?: number) {
        return apiRequest<AssetUrlResponse>(
            `/arohan/assets/${encodeURIComponent(assetId)}/url${buildQuery({ expiresIn })}`,
        );
    },
    listUploads(params: {
        status?: DriveUploadIntentStatus;
        limit?: number;
        offset?: number;
    } = {}) {
        return apiRequest<{ uploads: UploadHistoryItem[]; pagination: PaginationMeta }>(
            `/arohan/uploads${buildQuery(params)}`,
        );
    },
    initiateUpload(input: {
        folderId?: string;
        fileName: string;
        mimeType: string;
        expectedSizeBytes: number;
    }) {
        return apiRequest<UploadPresignResponse>("/arohan/uploads", { method: "POST", body: input });
    },
    completeUpload(uploadId: string, expectedSha256?: string) {
        return apiRequest<UploadHistoryItem>(
            `/arohan/uploads/${encodeURIComponent(uploadId)}/complete`,
            {
                method: "POST",
                body: expectedSha256 ? { expectedSha256 } : {},
            },
        );
    },
    retryUpload(uploadId: string) {
        return apiRequest<UploadPresignResponse>(
            `/arohan/uploads/${encodeURIComponent(uploadId)}/retry`,
            { method: "POST" },
        );
    },
};

export function uploadToPresignedUrl(
    url: string,
    file: File,
    requiredHeaders: Record<string, string>,
    onProgress?: (percent: number) => void,
): Promise<void> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", url, true);
        for (const [k, v] of Object.entries(requiredHeaders)) {
            if (k.toLowerCase() !== "content-length") {
                xhr.setRequestHeader(k, v);
            }
        }
        xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable && onProgress) {
                onProgress(Math.round((evt.loaded / evt.total) * 100));
            }
        };
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                onProgress?.(100);
                resolve();
            } else {
                reject(
                    new Error(`Object storage PUT returned status ${xhr.status}: ${xhr.responseText || xhr.statusText}`),
                );
            }
        };
        xhr.onerror = () => {
            reject(new Error("Network error while uploading bytes directly to object storage."));
        };
        xhr.send(file);
    });
}
