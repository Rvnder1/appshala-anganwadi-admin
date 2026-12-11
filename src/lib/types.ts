export type ArohanDomain =
    | "cognitive"
    | "literacy"
    | "numeracy"
    | "motor"
    | "social_emotional"
    | "language"
    | "general";

export type ArohanActivityType =
    | "picture_match"
    | "sound_match"
    | "tracing"
    | "counting"
    | "sorting"
    | "sequencing"
    | "memory_flip"
    | "odd_one_out"
    | "story_comprehension"
    | "mcq";

export type ArohanContentStatus = "DRAFT" | "VALIDATED" | "PUBLISHED" | "ARCHIVED";

export type DriveUploadIntentStatus = "PENDING" | "CONFIRMED" | "EXPIRED" | "FAILED" | "CANCELLED";

export type LanguageCode = "en" | "hi";

export type LocalizedText = Record<string, string>;

export interface ApiSuccessEnvelope<T> {
    success: true;
    title: string;
    detail: string;
    data: T;
}

export interface PaginationMeta {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
}

export interface AdminUser {
    id: string;
    email: string;
    name: string;
}

export interface OverviewResponse {
    admin: AdminUser;
    stats: {
        rubricsTotal: number;
        activitiesTotal: number;
        activitiesDraft: number;
        activitiesValidated: number;
        activitiesPublished: number;
        assessmentsTotal: number;
        assessmentsDraft: number;
        assessmentsValidated: number;
        assessmentsPublished: number;
        mediaAssetsTotal: number;
        mediaAssetsArchived: number;
    };
    recentUpdates: Array<{
        kind: "activity" | "assessment";
        id: string;
        version: number;
        label: string;
        meta: string;
        status: ArohanContentStatus;
        updatedAt: string;
    }>;
    publishing: {
        migration003Applied: boolean;
        enabled: boolean;
        reason: string | null;
    };
}

export interface RubricRecord {
    rubricId: string;
    version: number;
    activityType: ArohanActivityType;
    scoringRules: Record<string, unknown>;
    uiValidationHints: Record<string, unknown> | null;
    createdBy: string | null;
    createdAt: string;
    referenceCount: number;
}

export interface AssetFileSummary {
    id: string;
    name: string;
    mimeType: string;
    size: number;
    sha256: string | null;
    isArchived?: boolean;
}

export interface LinkedAssetRecord {
    id: string;
    fileId: string;
    assetRole: string;
    languageCode: string | null;
    slotKey: string;
    fileUrl?: string | null;
    file: AssetFileSummary | null;
}

export interface ActivitySummary {
    activityId: string;
    version: number;
    activityType: ArohanActivityType;
    domain: ArohanDomain;
    rubricId: string;
    rubricVersion: number;
    status: ArohanContentStatus;
    defaultLanguageCode: LanguageCode;
    supportedLanguages: LanguageCode[];
    contentPayload: Record<string, unknown>;
    publishedAt: string | null;
    publishedBy: string | null;
    archivedAt: string | null;
    archivedBy: string | null;
    createdBy: string | null;
    updatedBy: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ActivityDetail extends ActivitySummary {
    rubric: Omit<RubricRecord, "referenceCount"> | null;
    assets: LinkedAssetRecord[];
}

export interface ActivityVersionSummary {
    version: number;
    status: ArohanContentStatus;
    rubricId: string;
    rubricVersion: number;
    updatedAt: string;
}

export interface AssessmentSummary {
    assessmentId: string;
    version: number;
    title: LocalizedText;
    description: LocalizedText | null;
    ageBand: string;
    isDefault: boolean;
    status: ArohanContentStatus;
    etag: string | null;
    publishedAt: string | null;
    archivedAt: string | null;
    createdAt: string;
    updatedAt: string;
    activityCount: number;
}

export interface AssessmentActivityLink {
    activityId: string;
    activityVersion: number;
    sortOrder: number;
    isRequired: boolean;
    activity: {
        activityId: string;
        version: number;
        activityType: ArohanActivityType;
        domain: ArohanDomain;
        rubricId: string;
        rubricVersion: number;
        status: ArohanContentStatus;
        defaultLanguageCode: LanguageCode;
        supportedLanguages: LanguageCode[];
        contentPayload: Record<string, unknown>;
        rubric: {
            rubricId: string;
            version: number;
            activityType: ArohanActivityType;
            scoringRules: Record<string, unknown>;
            uiValidationHints: Record<string, unknown> | null;
        } | null;
        assets: LinkedAssetRecord[];
    } | null;
}

export interface AssessmentDetail {
    assessmentId: string;
    version: number;
    title: LocalizedText;
    description: LocalizedText | null;
    ageBand: string;
    isDefault: boolean;
    status: ArohanContentStatus;
    etag: string | null;
    publishedAt: string | null;
    publishedBy: string | null;
    archivedAt: string | null;
    archivedBy: string | null;
    createdBy: string | null;
    updatedBy: string | null;
    createdAt: string;
    updatedAt: string;
    assets: LinkedAssetRecord[];
    activities: AssessmentActivityLink[];
}

export interface AssessmentVersionSummary {
    version: number;
    status: ArohanContentStatus;
    ageBand: string;
    isDefault: boolean;
    publishedAt: string | null;
    updatedAt: string;
}

export interface MediaAssetRecord {
    id: string;
    folderId: string;
    name: string;
    mimeType: string;
    size: number;
    sha256: string | null;
    isArchived: boolean;
    available: boolean;
    createdAt: string;
    updatedAt: string;
    driveProxyUrl: string;
}

export interface UploadIntentRecord {
    id: string;
    folderId: string;
    fileName: string;
    mimeType: string;
    expectedSizeBytes: number;
    status: DriveUploadIntentStatus;
    fileId: string | null;
    failureReason: string | null;
    expiresAt: string;
    confirmedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface UploadHistoryItem {
    intent: UploadIntentRecord;
    file: MediaAssetRecord | null;
}

export interface UploadPresignResponse {
    intent: UploadIntentRecord;
    upload: {
        url: string;
        method: "PUT";
        expiresInSeconds: number;
        requiredHeaders: Record<string, string>;
    };
}

export interface AssetUrlResponse {
    file: MediaAssetRecord;
    downloadUrl: string;
    driveProxyUrl: string;
    expiresInSeconds: number;
    expiresAt: string;
}

export interface HealthResponse {
    service: string;
    upSince: string;
    totalRunTime: string;
}
