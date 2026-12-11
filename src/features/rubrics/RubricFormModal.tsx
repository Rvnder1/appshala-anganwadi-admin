import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Lock } from "lucide-react";
import {
    Badge,
    Button,
    Dialog,
    FormField,
    Input,
    Select,
    Textarea,
    useToast,
} from "@/components/ui";
import { arohanApi } from "@/lib/api";
import { AROHAN_ACTIVITY_TYPES, getDefaultScoringRulesForType } from "@/lib/constants";
import { normalizeApiError } from "@/lib/errors";
import { ID_PATTERN, sanitizeSlugInput } from "@/lib/format";
import type { ArohanActivityType, RubricRecord } from "@/lib/types";

export type RubricModalMode =
    | { kind: "create" }
    | { kind: "edit"; rubric: RubricRecord }
    | { kind: "new_version"; rubric: RubricRecord; nextVersion: number };

export function RubricFormModal({
    mode,
    open,
    onClose,
    onSaved,
}: {
    mode: RubricModalMode;
    open: boolean;
    onClose: () => void;
    onSaved?: (saved: RubricRecord) => void;
}) {
    const modeKey =
        mode.kind === "create"
            ? `create:${open}`
            : mode.kind === "edit"
              ? `edit:${mode.rubric.rubricId}:${mode.rubric.version}:${open}`
              : `ver:${mode.rubric.rubricId}:${mode.nextVersion}:${open}`;

    return (
        <RubricFormModalInner
            key={modeKey}
            mode={mode}
            open={open}
            onClose={onClose}
            onSaved={onSaved}
        />
    );
}

function RubricFormModalInner({
    mode,
    open,
    onClose,
    onSaved,
}: {
    mode: RubricModalMode;
    open: boolean;
    onClose: () => void;
    onSaved?: (saved: RubricRecord) => void;
}) {
    const toast = useToast();
    const queryClient = useQueryClient();

    const [rubricId, setRubricId] = useState(() =>
        mode.kind === "create" ? "" : mode.rubric.rubricId,
    );
    const [version, setVersion] = useState(() =>
        mode.kind === "create"
            ? 1
            : mode.kind === "edit"
              ? mode.rubric.version
              : mode.nextVersion,
    );
    const [activityType, setActivityType] = useState<ArohanActivityType>(() =>
        mode.kind === "create" ? "picture_match" : mode.rubric.activityType,
    );
    const [scoringRulesJson, setScoringRulesJson] = useState(() =>
        mode.kind === "create"
            ? JSON.stringify(getDefaultScoringRulesForType("picture_match"), null, 2)
            : JSON.stringify(mode.rubric.scoringRules, null, 2),
    );
    const [uiHintsJson, setUiHintsJson] = useState(() =>
        mode.kind === "create"
            ? JSON.stringify({ showAudioReplay: true, highlightSelection: true }, null, 2)
            : mode.rubric.uiValidationHints
              ? JSON.stringify(mode.rubric.uiValidationHints, null, 2)
              : "",
    );
    const [formError, setFormError] = useState<string | null>(null);

    const saveMutation = useMutation({
        mutationFn: async () => {
            const cleanedId = rubricId.trim();
            if (mode.kind === "create" && !ID_PATTERN.test(cleanedId)) {
                throw new Error(
                    "Rubric ID must start with a lowercase letter and use 2-63 lowercase letters, digits, or underscores.",
                );
            }

            let parsedScoring: Record<string, unknown>;
            try {
                const candidate = JSON.parse(scoringRulesJson);
                if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
                    throw new Error("Scoring Rules must be a valid JSON object.");
                }
                parsedScoring = candidate as Record<string, unknown>;
            } catch (e) {
                throw new Error(
                    e instanceof Error ? `Invalid Scoring Rules JSON: ${e.message}` : "Invalid JSON.",
                    { cause: e },
                );
            }

            let parsedHints: Record<string, unknown> | null = null;
            if (uiHintsJson.trim()) {
                try {
                    const candidate = JSON.parse(uiHintsJson);
                    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
                        throw new Error("UI Validation Hints must be a JSON object or empty.");
                    }
                    parsedHints = candidate as Record<string, unknown>;
                } catch (e) {
                    throw new Error(
                        e instanceof Error ? `Invalid UI Hints JSON: ${e.message}` : "Invalid JSON.",
                        { cause: e },
                    );
                }
            }

            if (mode.kind === "edit") {
                return arohanApi.updateRubric(mode.rubric.rubricId, mode.rubric.version, {
                    activityType,
                    scoringRules: parsedScoring,
                    uiValidationHints: parsedHints,
                });
            }

            return arohanApi.createRubric({
                rubricId: cleanedId,
                version,
                activityType,
                scoringRules: parsedScoring,
                uiValidationHints: parsedHints,
            });
        },
        onSuccess: async (saved) => {
            toast.success(
                mode.kind === "edit" ? "Rubric updated" : "Rubric saved",
                `Saved ${saved.rubricId} v${saved.version}.`,
            );
            await queryClient.invalidateQueries({ queryKey: ["arohan", "rubrics"] });
            await queryClient.invalidateQueries({ queryKey: ["arohan", "rubric", saved.rubricId] });
            await queryClient.invalidateQueries({ queryKey: ["arohan", "overview"] });
            onSaved?.(saved);
            onClose();
        },
        onError: (err) => {
            const apiErr = normalizeApiError(err);
            setFormError(`${apiErr.title}: ${apiErr.detail}`);
        },
    });

    const isReferencedEditAttempt = mode.kind === "edit" && mode.rubric.referenceCount > 0;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={
                mode.kind === "create"
                    ? "Create Scoring Rubric"
                    : mode.kind === "edit"
                      ? `Edit Rubric ${mode.rubric.rubricId} v${mode.rubric.version}`
                      : `New Version for ${mode.rubric.rubricId}`
            }
            description="Rubrics define backend-only scoringRules and optional AWC-safe uiValidationHints."
            maxWidth="max-w-2xl"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        variant="primary"
                        loading={saveMutation.isPending}
                        disabled={isReferencedEditAttempt}
                        onClick={() => {
                            setFormError(null);
                            saveMutation.mutate();
                        }}
                    >
                        {mode.kind === "edit" ? "Save Changes" : "Save Rubric"}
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

                {isReferencedEditAttempt && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <Lock className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                        <span>
                            This rubric version has {mode.rubric.referenceCount} active reference(s) and is immutable. Create a new version instead.
                        </span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField
                        label="Rubric ID"
                        required
                        hint="Lowercase snake_case (e.g. picture_match_basic)"
                        className="sm:col-span-2"
                    >
                        <Input
                            value={rubricId}
                            disabled={mode.kind !== "create"}
                            onChange={(e) => setRubricId(sanitizeSlugInput(e.target.value))}
                            placeholder="picture_match_basic"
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

                <FormField label="Activity Type" required>
                    <Select
                        value={activityType}
                        onChange={(e) => {
                            const nextType = e.target.value as ArohanActivityType;
                            setActivityType(nextType);
                            if (mode.kind === "create") {
                                setScoringRulesJson(
                                    JSON.stringify(getDefaultScoringRulesForType(nextType), null, 2),
                                );
                            }
                        }}
                    >
                        {AROHAN_ACTIVITY_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                                {t.label} ({t.value})
                            </option>
                        ))}
                    </Select>
                </FormField>

                <FormField
                    label="Scoring Rules (Backend-only · never sent to AWC)"
                    required
                    rightSlot={<Badge tone="purple">Server Evaluation Only</Badge>}
                    hint="JSON object specifying maxScore, passThreshold, strategy, and weights."
                >
                    <Textarea
                        rows={7}
                        mono
                        value={scoringRulesJson}
                        onChange={(e) => setScoringRulesJson(e.target.value)}
                    />
                </FormField>

                <FormField
                    label="UI Validation Hints (Optional · safe for client preview)"
                    rightSlot={<Badge tone="neutral">Client Hints</Badge>}
                    hint="Optional JSON object exposed to AWC UIs (e.g. timer hints, replay allowances)."
                >
                    <Textarea
                        rows={4}
                        mono
                        placeholder='{ "showAudioReplay": true }'
                        value={uiHintsJson}
                        onChange={(e) => setUiHintsJson(e.target.value)}
                    />
                </FormField>
            </div>
        </Dialog>
    );
}
