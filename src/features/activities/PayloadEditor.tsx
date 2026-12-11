import { useState } from "react";
import { Code2, LayoutList, Plus, Trash2 } from "lucide-react";
import { Button, FormField, Input, Textarea } from "@/components/ui";
import type { LanguageCode } from "@/lib/types";

type JsonObj = Record<string, unknown>;

function asRecord(val: unknown): JsonObj {
    return val && typeof val === "object" && !Array.isArray(val) ? (val as JsonObj) : {};
}

function asLocalized(val: unknown): Record<string, string> {
    const rec = asRecord(val);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(rec)) {
        if (typeof v === "string") out[k] = v;
    }
    return out;
}

export function PayloadEditor({
    value,
    onChange,
    supportedLanguages,
    disabled = false,
}: {
    value: JsonObj;
    onChange: (next: JsonObj) => void;
    supportedLanguages: LanguageCode[];
    disabled?: boolean;
}) {
    const [mode, setMode] = useState<"structured" | "json">("structured");
    const [rawDraft, setRawDraft] = useState(() => JSON.stringify(value, null, 2));
    const [jsonError, setJsonError] = useState<string | null>(null);

    const switchToJson = () => {
        setRawDraft(JSON.stringify(value, null, 2));
        setJsonError(null);
        setMode("json");
    };

    const switchToStructured = () => {
        try {
            const parsed = JSON.parse(rawDraft);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                setJsonError("contentPayload must be a valid JSON object.");
                return;
            }
            onChange(parsed as JsonObj);
            setJsonError(null);
            setMode("structured");
        } catch (err) {
            setJsonError(err instanceof Error ? err.message : "Invalid JSON.");
        }
    };

    const updateLocalizedKey = (
        field: "prompt" | "instructions" | "storyText",
        lang: LanguageCode,
        text: string,
    ) => {
        const current = asLocalized(value[field]);
        onChange({
            ...value,
            [field]: {
                ...current,
                [lang]: text,
            },
        });
    };

    const options = Array.isArray(value.options) ? (value.options as JsonObj[]) : null;

    const updateOptionLabel = (idx: number, lang: LanguageCode, text: string) => {
        if (!options) return;
        const next = options.map((opt, i) => {
            if (i !== idx) return opt;
            const labelMap = asLocalized(opt.label);
            return {
                ...opt,
                label: { ...labelMap, [lang]: text },
            };
        });
        onChange({ ...value, options: next });
    };

    const toggleOptionCorrect = (idx: number) => {
        if (!options) return;
        const next = options.map((opt, i) =>
            i === idx ? { ...opt, isCorrect: !opt.isCorrect } : opt,
        );
        onChange({ ...value, options: next });
    };

    const addOption = () => {
        const existing = options ?? [];
        const nextIdx = existing.length + 1;
        onChange({
            ...value,
            options: [
                ...existing,
                {
                    id: `opt_${nextIdx}`,
                    label: { en: `Option ${nextIdx}`, hi: `विकल्प ${nextIdx}` },
                    isCorrect: false,
                },
            ],
        });
    };

    const removeOption = (idx: number) => {
        if (!options || options.length <= 1) return;
        onChange({ ...value, options: options.filter((_, i) => i !== idx) });
    };

    return (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/40 p-3.5">
            <div className="flex items-center justify-between gap-2">
                <div>
                    <p className="text-xs font-semibold text-slate-900">Content Payload</p>
                    <p className="text-[11px] text-slate-500">
                        Localized prompts &amp; learner-facing task data (scoringRules remain separate).
                    </p>
                </div>
                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                    <button
                        type="button"
                        onClick={switchToStructured}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
                            mode === "structured"
                                ? "bg-blue-50 text-blue-700"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <LayoutList className="h-3.5 w-3.5" />
                        Structured
                    </button>
                    <button
                        type="button"
                        onClick={switchToJson}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
                            mode === "json"
                                ? "bg-blue-50 text-blue-700"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <Code2 className="h-3.5 w-3.5" />
                        Raw JSON
                    </button>
                </div>
            </div>

            {mode === "json" ? (
                <FormField error={jsonError ?? undefined} hint="Switch back or save directly with valid JSON.">
                    <Textarea
                        rows={12}
                        mono
                        disabled={disabled}
                        value={rawDraft}
                        onChange={(e) => {
                            const nextRaw = e.target.value;
                            setRawDraft(nextRaw);
                            try {
                                const parsed = JSON.parse(nextRaw);
                                if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                                    setJsonError(null);
                                    onChange(parsed as JsonObj);
                                } else {
                                    setJsonError("Payload must be a JSON object.");
                                }
                            } catch (err) {
                                setJsonError(err instanceof Error ? err.message : "Invalid JSON.");
                            }
                        }}
                    />
                </FormField>
            ) : (
                <div className="space-y-4">
                    {/* Prompt */}
                    <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
                        <p className="text-xs font-medium text-slate-800">Prompt Text (Required per language)</p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {supportedLanguages.map((lang) => (
                                <FormField key={lang} label={`Prompt (${lang})`} required>
                                    <Input
                                        disabled={disabled}
                                        value={asLocalized(value.prompt)[lang] ?? ""}
                                        onChange={(e) => updateLocalizedKey("prompt", lang, e.target.value)}
                                        placeholder={`Enter ${lang} prompt...`}
                                    />
                                </FormField>
                            ))}
                        </div>
                    </div>

                    {/* Optional Instructions */}
                    <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
                        <p className="text-xs font-medium text-slate-800">Instructions (Optional)</p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {supportedLanguages.map((lang) => (
                                <FormField key={lang} label={`Instructions (${lang})`}>
                                    <Input
                                        disabled={disabled}
                                        value={asLocalized(value.instructions)[lang] ?? ""}
                                        onChange={(e) => updateLocalizedKey("instructions", lang, e.target.value)}
                                        placeholder={`Helper audio/text cue (${lang})`}
                                    />
                                </FormField>
                            ))}
                        </div>
                    </div>

                    {/* Optional Story Text when present */}
                    {"storyText" in value && (
                        <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
                            <p className="text-xs font-medium text-slate-800">Story Narration</p>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {supportedLanguages.map((lang) => (
                                    <FormField key={lang} label={`Story (${lang})`}>
                                        <Textarea
                                            rows={3}
                                            disabled={disabled}
                                            value={asLocalized(value.storyText)[lang] ?? ""}
                                            onChange={(e) => updateLocalizedKey("storyText", lang, e.target.value)}
                                        />
                                    </FormField>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Interactive Options List when applicable */}
                    {options && (
                        <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-medium text-slate-800">
                                    Answer Options ({options.length})
                                </p>
                                {!disabled && (
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={addOption}
                                        leftIcon={<Plus className="h-3 w-3" />}
                                    >
                                        Add Option
                                    </Button>
                                )}
                            </div>
                            <div className="space-y-2">
                                {options.map((opt, idx) => {
                                    const labelMap = asLocalized(opt.label);
                                    const isCorrect = Boolean(opt.isCorrect);
                                    return (
                                        <div
                                            key={String(opt.id ?? idx)}
                                            className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-slate-50/60 p-2"
                                        >
                                            <span className="font-mono text-[11px] text-slate-500 w-14 shrink-0">
                                                {String(opt.id ?? `opt_${idx + 1}`)}
                                            </span>
                                            {supportedLanguages.map((lang) => (
                                                <Input
                                                    key={lang}
                                                    disabled={disabled}
                                                    value={labelMap[lang] ?? ""}
                                                    onChange={(e) => updateOptionLabel(idx, lang, e.target.value)}
                                                    placeholder={`Label (${lang})`}
                                                    className="flex-1 min-w-[130px]"
                                                />
                                            ))}
                                            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer px-1">
                                                <input
                                                    type="checkbox"
                                                    disabled={disabled}
                                                    checked={isCorrect}
                                                    onChange={() => toggleOptionCorrect(idx)}
                                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                />
                                                Target
                                            </label>
                                            {!disabled && options.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeOption(idx)}
                                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                    aria-label="Remove option"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
