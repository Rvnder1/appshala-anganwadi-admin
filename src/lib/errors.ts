export interface ApiProblemDetails {
    status: number;
    instance?: string;
    title: string;
    detail: string;
    type?: string;
    data?: unknown;
}

export class ApiError extends Error {
    public readonly status: number;
    public readonly title: string;
    public readonly detail: string;
    public readonly instance?: string;
    public readonly data?: unknown;

    constructor(problem: ApiProblemDetails) {
        super(problem.detail || problem.title || "Request failed");
        this.name = "ApiError";
        this.status = problem.status;
        this.title = problem.title;
        this.detail = problem.detail;
        this.instance = problem.instance;
        this.data = problem.data;
    }

    get validationIssues(): string[] {
        if (
            this.data &&
            typeof this.data === "object" &&
            "issues" in this.data &&
            Array.isArray((this.data as { issues: unknown }).issues)
        ) {
            return (this.data as { issues: unknown[] }).issues.filter(
                (item): item is string => typeof item === "string",
            );
        }
        return [];
    }
}

export function normalizeApiError(error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    if (error instanceof Error) {
        return new ApiError({
            status: 0,
            title: "Network Error",
            detail: error.message || "Unable to reach the server. Check your connection.",
        });
    }
    return new ApiError({
        status: 0,
        title: "Unexpected Error",
        detail: "An unexpected error occurred.",
    });
}
