import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import {
    Button,
    Dialog,
    FormField,
    Input,
    Select,
    useToast,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import {
    AROHAN_ACTIVITY_TYPES,
    AROHAN_DOMAINS,
    getDefaultPayloadForType,
    LANGUAGE_OPTIONS,
} from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { ID_PATTERN, sanitizeSlugInput } from "@/lib/format";
import type {
    ActivityDetail,
    ArohanActivityType,
    ArohanDomain,
    LanguageCode,
} from "@/lib/types";
import { PayloadEditor } from "./PayloadEditor";

export type ActivityModalMode =
    | { kind: "create" }
    | { kind: "edit"; activity: ActivityDetail }
    | { kind: "new_version"; activity: ActivityDetail; nextVersion: number };

export function ActivityFormModal({
    mode,
    open,
    onClose,
    onSaved,
}: {
    mode: ActivityModalMode;
    open: boolean;
    onClose: () => void;
    onSaved?: (saved: { activityId: string; version: number }) => void;
}) {
    const modeKey =
        mode.kind === "create"
            ? `create:${open}`
            : mode.kind === "edit"
              ? `edit:${mode.activity.activityId}:${mode.activity.version}:${open}`
              : `ver:${mode.activity.activityId}:${mode.nextVersion}:${open}`;

    return (
        <ActivityFormModalInner
            key={modeKey}
            mode={mode}
            open={open}
            onClose={onClose}
            onSaved={onSaved}
        />
    );
}

function ActivityFormModalInner({
    mode,
    open,
    onClose,
    onSaved,
}: {
    mode: ActivityModalMode;
    open: boolean;
    onClose: () => void;
    onSaved?: (saved: { activityId: string; version: number }) => void;
}) {
    const toast = useToast();
    const queryClient = useQueryClient();

    const [activityId, setActivityId] = useState(() =>
        mode.kind === "create" ? "" : mode.activity.activityId,
    );
    const [version, setVersion] = useState(() =>
        mode.kind === "create"
            ? 1
            : mode.kind === "edit"
              ? mode.activity.version
              : mode.nextVersion,
    );
    const [activityType, setActivityType] = useState<ArohanActivityType>(() =>
        mode.kind === "create" ? "picture_match" : mode.activity.activityType,
    );
    const [domain, setDomain] = useState<ArohanDomain>(() =>
        mode.kind === "create" ? "cognitive" : mode.activity.domain,
    );
    const [rubricRef, setRubricRef] = useState(() =>
        mode.kind === "create" ? "" : `${mode.activity.rubricId}:${mode.activity.rubricVersion}`,
    );
    const [defaultLanguageCode, setDefaultLanguageCode] = useState<LanguageCode>(() =>
        mode.kind === "create" ? "en" : mode.activity.defaultLanguageCode,
    );
    const [supportedLanguages, setSupportedLanguages] = useState<LanguageCode[]>(() =>
        mode.kind === "create" ? ["en", "hi"] : mode.activity.supportedLanguages,
    );
    const [contentPayload, setContentPayload] = useState<Record<string, unknown>>(() =>
        mode.kind === "create"
            ? getDefaultPayloadForType("picture_match")
            : mode.activity.contentPayload,
    );
    const [formError, setFormError] = useState<string | null>(null);

    const rubricsQuery = useQuery({
        queryKey: ["arohan", "rubrics", { activityType, limit: 50, offset: 0 }],
        queryFn: () => arohanApi.listRubrics({ activityType, limit: 50, offset: 0 }),
        enabled: open,
    });

    const matchingRubrics = rubricsQuery.data?.rubrics ?? [];
    const effectiveRubricRef =
        rubricRef ||
        (mode.kind === "create" && matchingRubrics.length > 0
            ? `${matchingRubrics[0].rubricId}:${matchingRubrics[0].version}`
            : "");

    const toggleLanguage = (code: LanguageCode) => {
        setSupportedLanguages((prev) => {
            if (prev.includes(code)) {
                if (prev.length === 1) return prev;
                const next = prev.filter((c) => c !== code);
                if (!next.includes(defaultLanguageCode)) {
                    setDefaultLanguageCode(next[0]);
                }
                return next;
            }
            return [...prev, code];
        });
    };

    const saveMutation = useMutation({
        mutationFn: async () => {
            const cleanedId = activityId.trim();
            if (mode.kind === "create" && !ID_PATTERN.test(cleanedId)) {
                throw new Error(
                    "Activity ID must start with a lowercase letter and use 2-63 lowercase letters, digits, or underscores.",
                );
            }
            if (!effectiveRubricRef.includes(":")) {
                throw new Error("Select a matching rubric version before saving.");
            }
            const [rubricId, rubricVersionStr] = effectiveRubricRef.split(":");
            const rubricVersion = Number(rubricVersionStr);

            if (mode.kind === "edit") {
                return arohanApi.updateActivity(mode.activity.activityId, mode.activity.version, {
                    activityType,
                    domain,
                    rubricId,
                    rubricVersion,
                    defaultLanguageCode,
                    supportedLanguages,
                    contentPayload,
                });
            }

            return arohanApi.createActivity({
                activityId: cleanedId,
                version,
                activityType,
                domain,
                rubricId,
                rubricVersion,
                defaultLanguageCode,
                supportedLanguages,
                contentPayload,
            });
        },
        onSuccess: async (saved) => {
            toast.success(
                mode.kind === "edit" ? "Draft saved" : "Activity created",
                `${saved.activityId} v${saved.version} saved in DRAFT state.`,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "activities"] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "activity", saved.activityId] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] }),
            ]);
            onSaved?.({ activityId: saved.activityId, version: saved.version });
            onClose();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            setFormError(`${apiErr.title}: ${apiErr.detail}`);
        },
    });

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={
                mode.kind === "create"
                    ? "Create Activity Draft"
                    : mode.kind === "edit"
                      ? `Edit Draft: ${mode.activity.activityId} v${mode.activity.version}`
                      : `New Version: ${mode.activity.activityId} v${mode.nextVersion}`
            }
            description="Bind a compatible rubric and configure localized payload fields."
            maxWidth="max-w-3xl"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        variant="primary"
                        loading={saveMutation.isPending}
                        onClick={() => {
                            setFormError(null);
                            saveMutation.mutate();
                        }}
                    >
                        {mode.kind === "edit" ? "Save Draft Changes" : "Create Draft"}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                {formError && (
                    <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                        <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                        <span>{formError}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <FormField
                        label="Activity ID"
                        required
                        hint="Lowercase snake_case"
                        className="sm:col-span-3"
                    >
                        <Input
                            value={activityId}
                            disabled={mode.kind !== "create"}
                            onChange={(e) => setActivityId(sanitizeSlugInput(e.target.value))}
                            placeholder="animal_picture_match"
                            className="font-mono text-xs"
                        />
                    </FormField>

                    <FormField label="Version" required>
                        <Input
                            type="number"
                            min={1}
                            disabled={mode.kind === "edit"}
                            value={version}
                            onChange={(e) => setVersion(Math.max(1, Number(e.target.value) || 1))}
                            className="font-mono text-xs"
                        />
                    </FormField>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField label="Activity Type" required>
                        <Select
                            value={activityType}
                            onChange={(e) => {
                                const next = e.target.value as ArohanActivityType;
                                setActivityType(next);
                                setRubricRef("");
                                if (mode.kind === "create") {
                                    setContentPayload(getDefaultPayloadForType(next));
                                }
                            }}
                        >
                            {AROHAN_ACTIVITY_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </Select>
                    </FormField>

                    <FormField label="Domain" required>
                        <Select
                            value={domain}
                            onChange={(e) => setDomain(e.target.value as ArohanDomain)}
                        >
                            {AROHAN_DOMAINS.map((d) => (
                                <option key={d.value} value={d.value}>
                                    {d.label}
                                </option>
                            ))}
                        </Select>
                    </FormField>

                    <FormField
                        label="Scoring Rubric"
                        required
                        error={
                            rubricsQuery.isError
                                ? `Failed to load rubrics: ${normalizeApiError(rubricsQuery.error).detail}`
                                : undefined
                        }
                        hint={
                            !rubricsQuery.isError &&
                            matchingRubrics.length === 0 &&
                            !rubricsQuery.isLoading
                                ? `No rubrics found for '${activityType}'`
                                : undefined
                        }
                    >
                        <Select
                            value={effectiveRubricRef}
                            hasError={rubricsQuery.isError}
                            onChange={(e) => setRubricRef(e.target.value)}
                        >
                            <option value="">Select rubric...</option>
                            {matchingRubrics.map((r) => (
                                <option key={`${r.rubricId}:${r.version}`} value={`${r.rubricId}:${r.version}`}>
                                    {r.rubricId} (v{r.version})
                                </option>
                            ))}
                        </Select>
                    </FormField>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField label="Supported Languages" required>
                        <div className="flex items-center gap-3 pt-1">
                            {LANGUAGE_OPTIONS.map((opt) => (
                                <label
                                    key={opt.value}
                                    className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
                                >
                                    <input
                                        type="checkbox"
                                        checked={supportedLanguages.includes(opt.value)}
                                        onChange={() => toggleLanguage(opt.value)}
                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    {opt.label}
                                </label>
                            ))}
                        </div>
                    </FormField>

                    <FormField label="Default Language" required>
                        <Select
                            value={defaultLanguageCode}
                            onChange={(e) => setDefaultLanguageCode(e.target.value as LanguageCode)}
                        >
                            {supportedLanguages.map((code) => (
                                <option key={code} value={code}>
                                    {code}
                                </option>
                            ))}
                        </Select>
                    </FormField>
                </div>

                <PayloadEditor
                    value={contentPayload}
                    onChange={setContentPayload}
                    supportedLanguages={supportedLanguages}
                />
            </div>
        </Dialog>
    );
}
