import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import { Button, Dialog, FormField, Input, Textarea, useToast } from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { COMMON_AGE_BANDS } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { ID_PATTERN, sanitizeSlugInput } from "@/lib/format";
import type { AssessmentSummary, LocalizedText } from "@/lib/types";

export type AssessmentModalMode =
    | { kind: "create" }
    | { kind: "edit"; assessment: AssessmentSummary }
    | { kind: "new_version"; assessment: AssessmentSummary; nextVersion: number };

export function AssessmentFormModal({
    mode,
    open,
    onClose,
    onSaved,
}: {
    mode: AssessmentModalMode;
    open: boolean;
    onClose: () => void;
    onSaved?: (saved: AssessmentSummary) => void;
}) {
    const modeKey =
        mode.kind === "create"
            ? `create:${open}`
            : mode.kind === "edit"
              ? `edit:${mode.assessment.assessmentId}:${mode.assessment.version}:${open}`
              : `ver:${mode.assessment.assessmentId}:${mode.nextVersion}:${open}`;

    return (
        <AssessmentFormModalInner
            key={modeKey}
            mode={mode}
            open={open}
            onClose={onClose}
            onSaved={onSaved}
        />
    );
}

function AssessmentFormModalInner({
    mode,
    open,
    onClose,
    onSaved,
}: {
    mode: AssessmentModalMode;
    open: boolean;
    onClose: () => void;
    onSaved?: (saved: AssessmentSummary) => void;
}) {
    const toast = useToast();
    const queryClient = useQueryClient();

    const [assessmentId, setAssessmentId] = useState(() =>
        mode.kind === "create" ? "" : mode.assessment.assessmentId,
    );
    const [version, setVersion] = useState(() =>
        mode.kind === "create"
            ? 1
            : mode.kind === "edit"
              ? mode.assessment.version
              : mode.nextVersion,
    );
    const [titleEn, setTitleEn] = useState(() =>
        mode.kind === "create" ? "" : (mode.assessment.title.en ?? ""),
    );
    const [titleHi, setTitleHi] = useState(() =>
        mode.kind === "create" ? "" : (mode.assessment.title.hi ?? ""),
    );
    const [descEn, setDescEn] = useState(() =>
        mode.kind === "create" ? "" : (mode.assessment.description?.en ?? ""),
    );
    const [descHi, setDescHi] = useState(() =>
        mode.kind === "create" ? "" : (mode.assessment.description?.hi ?? ""),
    );
    const [ageBand, setAgeBand] = useState(() =>
        mode.kind === "create" ? "3-4" : mode.assessment.ageBand,
    );
    const [isDefault, setIsDefault] = useState(() =>
        mode.kind === "create" ? false : mode.assessment.isDefault,
    );
    const [formError, setFormError] = useState<string | null>(null);

    const saveMutation = useMutation({
        mutationFn: async () => {
            const cleanedId = assessmentId.trim();
            if (mode.kind === "create" && !ID_PATTERN.test(cleanedId)) {
                throw new Error(
                    "Assessment ID must start with a lowercase letter and use 2-63 lowercase letters, digits, or underscores.",
                );
            }
            if (!titleEn.trim() && !titleHi.trim()) {
                throw new Error("Provide a title in at least one language (English or Hindi).");
            }
            if (ageBand.trim().length < 2) {
                throw new Error("Age band must be at least 2 characters (e.g. 3-4).");
            }

            const title: LocalizedText = {};
            if (titleEn.trim()) title.en = titleEn.trim();
            if (titleHi.trim()) title.hi = titleHi.trim();

            const desc: LocalizedText = {};
            if (descEn.trim()) desc.en = descEn.trim();
            if (descHi.trim()) desc.hi = descHi.trim();
            const description = Object.keys(desc).length > 0 ? desc : null;

            if (mode.kind === "edit") {
                return arohanApi.updateAssessment(mode.assessment.assessmentId, mode.assessment.version, {
                    title,
                    description,
                    ageBand: ageBand.trim(),
                    isDefault,
                });
            }

            return arohanApi.createAssessment({
                assessmentId: cleanedId,
                version,
                title,
                description,
                ageBand: ageBand.trim(),
                isDefault,
            });
        },
        onSuccess: async (saved) => {
            toast.success(
                mode.kind === "edit" ? "Assessment updated" : "Assessment created",
                `${saved.assessmentId} v${saved.version} saved.`,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["arohan", "admin", "assessments"] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "assessment", saved.assessmentId] }),
                queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] }),
            ]);
            onSaved?.(saved);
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
                    ? "Create Assessment Draft"
                    : mode.kind === "edit"
                      ? `Edit Assessment: ${mode.assessment.assessmentId} v${mode.assessment.version}`
                      : `New Version: ${mode.assessment.assessmentId} v${mode.nextVersion}`
            }
            description="Configure localized assessment titles, target age band, and default status."
            maxWidth="max-w-xl"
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
                        {mode.kind === "edit" ? "Save Metadata" : "Create Draft"}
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField
                        label="Assessment ID"
                        required
                        hint="Lowercase snake_case"
                        className="sm:col-span-2"
                    >
                        <Input
                            value={assessmentId}
                            disabled={mode.kind !== "create"}
                            onChange={(e) => setAssessmentId(sanitizeSlugInput(e.target.value))}
                            placeholder="ecce_baseline_3_4"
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField label="Title (English)" required>
                        <Input
                            value={titleEn}
                            onChange={(e) => setTitleEn(e.target.value)}
                            placeholder="Baseline ECCE Check (3-4 yrs)"
                        />
                    </FormField>
                    <FormField label="Title (Hindi)">
                        <Input
                            value={titleHi}
                            onChange={(e) => setTitleHi(e.target.value)}
                            placeholder="प्रारंभिक मूल्यांकन (3-4 वर्ष)"
                        />
                    </FormField>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField label="Description (English)">
                        <Textarea
                            rows={2}
                            value={descEn}
                            onChange={(e) => setDescEn(e.target.value)}
                            placeholder="Optional facilitator notes"
                        />
                    </FormField>
                    <FormField label="Description (Hindi)">
                        <Textarea
                            rows={2}
                            value={descHi}
                            onChange={(e) => setDescHi(e.target.value)}
                            placeholder="वैकल्पिक विवरण"
                        />
                    </FormField>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
                    <FormField label="Age Band" required hint="Common bands: 3-4, 4-5, 5-6, 3-6">
                        <div className="space-y-1.5">
                            <Input
                                value={ageBand}
                                onChange={(e) => setAgeBand(e.target.value)}
                                placeholder="3-4"
                            />
                            <div className="flex flex-wrap gap-1">
                                {COMMON_AGE_BANDS.map((band) => (
                                    <button
                                        key={band}
                                        type="button"
                                        onClick={() => setAgeBand(band)}
                                        className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                            ageBand === band
                                                ? "border-blue-600 bg-blue-50 text-blue-700"
                                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                        }`}
                                    >
                                        {band} yrs
                                    </button>
                                ))}
                            </div>
                        </div>
                    </FormField>

                    <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isDefault}
                            onChange={(e) => setIsDefault(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span>Mark as default baseline for age band</span>
                    </label>
                </div>
            </div>
        </Dialog>
    );
}
