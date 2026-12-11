import { Input, Textarea } from "@/components/ui";
import type { LanguageCode } from "@/lib/types";
import type { LocalizedMap } from "./ActivityPayloadSerializer";

export function LocalizedContentEditor({
    label,
    value,
    onChange,
    supportedLanguages,
    multiline = false,
    disabled = false,
    placeholder,
    hint,
}: {
    label: string;
    value: LocalizedMap;
    onChange: (next: LocalizedMap) => void;
    supportedLanguages: LanguageCode[];
    multiline?: boolean;
    disabled?: boolean;
    placeholder?: string;
    hint?: string;
}) {
    const langs = supportedLanguages.length > 0 ? supportedLanguages : (["en", "hi"] as LanguageCode[]);

    const updateLang = (lang: LanguageCode, text: string) => {
        onChange({
            ...value,
            [lang]: text,
        });
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-800">{label}</span>
                <div className="flex items-center gap-1">
                    {langs.map((lang) => {
                        const filled = Boolean(value[lang]?.trim());
                        return (
                            <span
                                key={lang}
                                className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-mono uppercase ${
                                    filled
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border border-amber-200"
                                }`}
                                title={filled ? `${lang} provided` : `${lang} missing`}
                            >
                                {lang}
                            </span>
                        );
                    })}
                </div>
            </div>

            <div className="space-y-1.5">
                {langs.map((lang) => (
                    <div key={lang} className="flex items-start gap-2">
                        <span className="mt-2 w-7 shrink-0 rounded bg-slate-100 px-1 py-0.5 text-center font-mono text-[10px] font-semibold uppercase text-slate-600">
                            {lang}
                        </span>
                        <div className="flex-1 min-w-0">
                            {multiline ? (
                                <Textarea
                                    rows={2}
                                    disabled={disabled}
                                    value={value[lang] ?? ""}
                                    placeholder={placeholder ?? `${label} (${lang.toUpperCase()})`}
                                    onChange={(e) => updateLang(lang, e.target.value)}
                                />
                            ) : (
                                <Input
                                    disabled={disabled}
                                    value={value[lang] ?? ""}
                                    placeholder={placeholder ?? `${label} (${lang.toUpperCase()})`}
                                    onChange={(e) => updateLang(lang, e.target.value)}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
        </div>
    );
}
