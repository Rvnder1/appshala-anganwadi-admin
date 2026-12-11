import { ArrowDown, ArrowUp, CheckCircle2, Trash2 } from "lucide-react";
import { Button, FormField, Input, Select } from "@/components/ui";
import type { LanguageCode, LinkedAssetRecord } from "@/lib/types";
import {
    findAssetForSlot,
    type BuilderContentState,
    type TracingGuideType,
} from "./ActivityPayloadSerializer";
import type { SelectedElementRef } from "./AndroidLayoutPreview";
import { AssetSlotCard } from "./AssetSlotManager";
import { LocalizedContentEditor } from "./LocalizedContentEditor";
import { getTemplateSpec } from "./TemplateRegistry";

export function ElementPropertyEditor({
    activityId,
    activityVersion,
    state,
    onChangeState,
    assets,
    urlByFileId,
    supportedLanguages,
    selectedElement,
    disabled = false,
    onAssetsChanged,
}: {
    activityId: string;
    activityVersion: number;
    state: BuilderContentState;
    onChangeState: (next: BuilderContentState) => void;
    assets: LinkedAssetRecord[];
    urlByFileId: Record<string, string>;
    supportedLanguages: LanguageCode[];
    selectedElement: SelectedElementRef | null;
    disabled?: boolean;
    onAssetsChanged: () => Promise<void> | void;
}) {
    const template = getTemplateSpec(state.activityType);

    if (!selectedElement) {
        return (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
                Click any element in the Android preview (header, audio button, tracing path, or card) to edit its text, translations, and media.
            </div>
        );
    }

    const resolveUrl = (asset?: LinkedAssetRecord): string | null =>
        asset ? (urlByFileId[asset.fileId] ?? null) : null;

    if (selectedElement.kind === "header") {
        return (
            <div className="space-y-4">
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Header &amp; Prompt
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                        Displayed in Android&apos;s PlayfulMeadowTitle banner.
                    </p>
                </div>

                <LocalizedContentEditor
                    label="Main Question / Prompt"
                    value={state.prompt}
                    onChange={(prompt) => onChangeState({ ...state, prompt })}
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                />

                <LocalizedContentEditor
                    label="Subtitle / Instructions"
                    value={state.instructions}
                    onChange={(instructions) => onChangeState({ ...state, instructions })}
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                />

                <LocalizedContentEditor
                    label="Spoken Audio Fallback Text"
                    value={state.spokenAudioText}
                    onChange={(spokenAudioText) => onChangeState({ ...state, spokenAudioText })}
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                    hint="Used as fallback if no audio file is attached."
                />

                {state.activityType === "sound_match" && (
                    <LocalizedContentEditor
                        label="Sound Button Label"
                        value={state.soundLabel}
                        onChange={(soundLabel) => onChangeState({ ...state, soundLabel })}
                        supportedLanguages={supportedLanguages}
                        disabled={disabled}
                    />
                )}

                {template.supportsScenarioContext && (
                    <>
                        <LocalizedContentEditor
                            label="Story / Scenario Text"
                            value={state.storyText}
                            onChange={(storyText) => onChangeState({ ...state, storyText })}
                            supportedLanguages={supportedLanguages}
                            multiline
                            disabled={disabled}
                        />
                        <FormField label="Scenario Emoji">
                            <Input
                                disabled={disabled}
                                value={state.scenarioEmoji}
                                onChange={(e) =>
                                    onChangeState({ ...state, scenarioEmoji: e.target.value })
                                }
                            />
                        </FormField>
                    </>
                )}

                {template.supportsSequenceRule && (
                    <LocalizedContentEditor
                        label="Sequence Rule Hint"
                        value={state.sequenceRuleText}
                        onChange={(sequenceRuleText) => onChangeState({ ...state, sequenceRuleText })}
                        supportedLanguages={supportedLanguages}
                        disabled={disabled}
                    />
                )}

                {template.supportsOutlierExplanation && (
                    <LocalizedContentEditor
                        label="Outlier Explanation (Notes)"
                        value={state.outlierExplanation}
                        onChange={(outlierExplanation) =>
                            onChangeState({ ...state, outlierExplanation })
                        }
                        supportedLanguages={supportedLanguages}
                        disabled={disabled}
                    />
                )}
            </div>
        );
    }

    if (selectedElement.kind === "audio_prompt") {
        const audioSlot = template.staticAssetSlots.find((s) => s.assetRole === "audio_prompt");
        return (
            <div className="space-y-3">
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Audio Prompt Slots
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                        Upload or link localized audio files for each supported language.
                    </p>
                </div>
                {supportedLanguages.map((lang) => {
                    const existing = findAssetForSlot(assets, "audio_prompt", "main", lang);
                    return (
                        <AssetSlotCard
                            key={lang}
                            activityId={activityId}
                            activityVersion={activityVersion}
                            slot={
                                audioSlot ?? {
                                    label: "Spoken Question Audio",
                                    description: "Plays when the child taps the speaker.",
                                    assetRole: "audio_prompt",
                                    defaultSlotKey: "main",
                                    required: false,
                                    mediaKind: "audio",
                                }
                            }
                            slotKeyOverride={`main_${lang}`}
                            languageCode={lang}
                            existingAsset={existing}
                            previewUrl={resolveUrl(existing)}
                            disabled={disabled}
                            onChanged={onAssetsChanged}
                        />
                    );
                })}
            </div>
        );
    }

    if (selectedElement.kind === "background" || selectedElement.kind === "stimulus_image") {
        const slot = template.staticAssetSlots.find((s) => s.id === selectedElement.kind);
        if (!slot) return null;
        const existing = findAssetForSlot(assets, slot.assetRole, slot.defaultSlotKey);
        return (
            <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {slot.label}
                </h3>
                <AssetSlotCard
                    activityId={activityId}
                    activityVersion={activityVersion}
                    slot={slot}
                    existingAsset={existing}
                    previewUrl={resolveUrl(existing)}
                    disabled={disabled}
                    onChanged={onAssetsChanged}
                />
            </div>
        );
    }

    if (selectedElement.kind === "tracing_canvas") {
        const startSlot = template.staticAssetSlots.find((s) => s.id === "start_character");
        const endSlot = template.staticAssetSlots.find((s) => s.id === "end_character");
        const guideSlot = template.staticAssetSlots.find((s) => s.id === "guide_path");
        const startAsset = startSlot ? findAssetForSlot(assets, startSlot.assetRole, startSlot.defaultSlotKey) : undefined;
        const endAsset = endSlot ? findAssetForSlot(assets, endSlot.assetRole, endSlot.defaultSlotKey) : undefined;
        const guideAsset = guideSlot ? findAssetForSlot(assets, guideSlot.assetRole, guideSlot.defaultSlotKey) : undefined;

        return (
            <div className="space-y-4">
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Tracing Canvas Settings
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                        Stroke width, tolerance, and reset behavior are controlled by the bound Rubric&apos;s uiValidationHints.
                    </p>
                </div>

                <FormField label="Shape Guide Type">
                    <Select
                        disabled={disabled}
                        value={state.shapeGuideType}
                        onChange={(e) =>
                            onChangeState({
                                ...state,
                                shapeGuideType: e.target.value as TracingGuideType,
                            })
                        }
                    >
                        <option value="BEE_TO_FLOWER_WAVE">Bee-to-Flower Wave Path</option>
                        <option value="SEMICIRCLE_TO_CIRCLE">Semicircle / Circle Guide</option>
                    </Select>
                </FormField>

                <LocalizedContentEditor
                    label="Shape Name"
                    value={state.shapeName}
                    onChange={(shapeName) => onChangeState({ ...state, shapeName })}
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                />

                {startSlot && (
                    <AssetSlotCard
                        activityId={activityId}
                        activityVersion={activityVersion}
                        slot={startSlot}
                        existingAsset={startAsset}
                        previewUrl={resolveUrl(startAsset)}
                        disabled={disabled}
                        onChanged={onAssetsChanged}
                    />
                )}
                {endSlot && (
                    <AssetSlotCard
                        activityId={activityId}
                        activityVersion={activityVersion}
                        slot={endSlot}
                        existingAsset={endAsset}
                        previewUrl={resolveUrl(endAsset)}
                        disabled={disabled}
                        onChanged={onAssetsChanged}
                    />
                )}
                {guideSlot && (
                    <AssetSlotCard
                        activityId={activityId}
                        activityVersion={activityVersion}
                        slot={guideSlot}
                        existingAsset={guideAsset}
                        previewUrl={resolveUrl(guideAsset)}
                        disabled={disabled}
                        onChanged={onAssetsChanged}
                    />
                )}
            </div>
        );
    }

    if (selectedElement.kind === "option") {
        const idx = state.options.findIndex((o) => o.id === selectedElement.id);
        const opt = state.options[idx];
        if (!opt) return null;
        const existingAsset = findAssetForSlot(assets, "option_image", opt.id);

        const move = (dir: -1 | 1) => {
            const target = idx + dir;
            if (target < 0 || target >= state.options.length) return;
            const next = [...state.options];
            [next[idx], next[target]] = [next[target], next[idx]];
            onChangeState({ ...state, options: next });
        };

        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Option Card ({opt.id})
                        </h3>
                    </div>
                    {!disabled && (
                        <div className="flex items-center gap-1">
                            <Button
                                size="sm"
                                variant="ghost"
                                disabled={idx === 0}
                                onClick={() => move(-1)}
                                title="Move left"
                            >
                                <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                disabled={idx === state.options.length - 1}
                                onClick={() => move(1)}
                                title="Move right"
                            >
                                <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                disabled={state.options.length <= template.minItems}
                                onClick={() =>
                                    onChangeState({
                                        ...state,
                                        options: state.options.filter((o) => o.id !== opt.id),
                                    })
                                }
                                title="Remove option"
                            >
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                        </div>
                    )}
                </div>

                <LocalizedContentEditor
                    label="Card Label"
                    value={opt.label}
                    onChange={(label) =>
                        onChangeState({
                            ...state,
                            options: state.options.map((o) =>
                                o.id === opt.id ? { ...o, label } : o,
                            ),
                        })
                    }
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                />

                <FormField label="Fallback Emoji (shown if no image)">
                    <Input
                        disabled={disabled}
                        value={opt.emoji}
                        onChange={(e) =>
                            onChangeState({
                                ...state,
                                options: state.options.map((o) =>
                                    o.id === opt.id ? { ...o, emoji: e.target.value } : o,
                                ),
                            })
                        }
                    />
                </FormField>

                <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                        type="checkbox"
                        disabled={disabled}
                        checked={opt.isCorrect}
                        onChange={(e) =>
                            onChangeState({
                                ...state,
                                options: state.options.map((o) =>
                                    o.id === opt.id ? { ...o, isCorrect: e.target.checked } : o,
                                ),
                            })
                        }
                        className="rounded border-slate-300 text-blue-600"
                    />
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Mark as Correct Answer</span>
                </label>

                <AssetSlotCard
                    activityId={activityId}
                    activityVersion={activityVersion}
                    slot={{
                        label: `Card Image (${opt.id})`,
                        description: "Displayed on this option card.",
                        assetRole: "option_image",
                        defaultSlotKey: opt.id,
                        required: false,
                        mediaKind: "image",
                    }}
                    slotKeyOverride={opt.id}
                    existingAsset={existingAsset}
                    previewUrl={resolveUrl(existingAsset)}
                    disabled={disabled}
                    onChanged={onAssetsChanged}
                />
            </div>
        );
    }

    if (selectedElement.kind === "sequence") {
        const idx = state.sequenceItems.findIndex((i) => i.id === selectedElement.id);
        const item = state.sequenceItems[idx];
        if (!item) return null;
        const existingAsset = findAssetForSlot(assets, "option_image", item.id);

        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Sequence Tile ({item.id})
                    </h3>
                    {!disabled && (
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={state.sequenceItems.length <= template.minItems}
                            onClick={() =>
                                onChangeState({
                                    ...state,
                                    sequenceItems: state.sequenceItems.filter((i) => i.id !== item.id),
                                })
                            }
                        >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                    )}
                </div>

                <LocalizedContentEditor
                    label="Tile Label"
                    value={item.label}
                    onChange={(label) =>
                        onChangeState({
                            ...state,
                            sequenceItems: state.sequenceItems.map((i) =>
                                i.id === item.id ? { ...i, label } : i,
                            ),
                        })
                    }
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                />

                <div className="grid grid-cols-2 gap-2">
                    <FormField label="Correct Tap Order">
                        <Input
                            type="number"
                            min={1}
                            disabled={disabled}
                            value={item.correctOrderRank}
                            onChange={(e) =>
                                onChangeState({
                                    ...state,
                                    sequenceItems: state.sequenceItems.map((i) =>
                                        i.id === item.id
                                            ? { ...i, correctOrderRank: Math.max(1, Number(e.target.value) || 1) }
                                            : i,
                                    ),
                                })
                            }
                        />
                    </FormField>
                    <FormField label="Fallback Emoji">
                        <Input
                            disabled={disabled}
                            value={item.emoji}
                            onChange={(e) =>
                                onChangeState({
                                    ...state,
                                    sequenceItems: state.sequenceItems.map((i) =>
                                        i.id === item.id ? { ...i, emoji: e.target.value } : i,
                                    ),
                                })
                            }
                        />
                    </FormField>
                </div>

                <AssetSlotCard
                    activityId={activityId}
                    activityVersion={activityVersion}
                    slot={{
                        label: `Tile Image (${item.id})`,
                        description: "Displayed inside this sequence tile.",
                        assetRole: "option_image",
                        defaultSlotKey: item.id,
                        required: false,
                        mediaKind: "image",
                    }}
                    slotKeyOverride={item.id}
                    existingAsset={existingAsset}
                    previewUrl={resolveUrl(existingAsset)}
                    disabled={disabled}
                    onChanged={onAssetsChanged}
                />
            </div>
        );
    }

    if (selectedElement.kind === "card") {
        const card = state.flipCards.find((c) => c.cardId === selectedElement.id);
        if (!card) return null;
        const existingAsset =
            findAssetForSlot(assets, "option_image", card.cardId) ??
            findAssetForSlot(assets, "option_image", card.pairId);

        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Memory Card ({card.cardId})
                    </h3>
                    {!disabled && (
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={state.flipCards.length <= template.minItems}
                            onClick={() =>
                                onChangeState({
                                    ...state,
                                    flipCards: state.flipCards.filter((c) => c.cardId !== card.cardId),
                                })
                            }
                        >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                    )}
                </div>

                <LocalizedContentEditor
                    label="Card Label"
                    value={card.label}
                    onChange={(label) =>
                        onChangeState({
                            ...state,
                            flipCards: state.flipCards.map((c) =>
                                c.cardId === card.cardId ? { ...c, label } : c,
                            ),
                        })
                    }
                    supportedLanguages={supportedLanguages}
                    disabled={disabled}
                />

                <div className="grid grid-cols-2 gap-2">
                    <FormField label="Pair ID (matching cards share Pair ID)">
                        <Input
                            disabled={disabled}
                            value={card.pairId}
                            onChange={(e) =>
                                onChangeState({
                                    ...state,
                                    flipCards: state.flipCards.map((c) =>
                                        c.cardId === card.cardId ? { ...c, pairId: e.target.value } : c,
                                    ),
                                })
                            }
                        />
                    </FormField>
                    <FormField label="Fallback Emoji">
                        <Input
                            disabled={disabled}
                            value={card.emoji}
                            onChange={(e) =>
                                onChangeState({
                                    ...state,
                                    flipCards: state.flipCards.map((c) =>
                                        c.cardId === card.cardId ? { ...c, emoji: e.target.value } : c,
                                    ),
                                })
                            }
                        />
                    </FormField>
                </div>

                <AssetSlotCard
                    activityId={activityId}
                    activityVersion={activityVersion}
                    slot={{
                        label: `Card Front Image (${card.cardId})`,
                        description: "Shown when the card is flipped face-up.",
                        assetRole: "option_image",
                        defaultSlotKey: card.cardId,
                        required: false,
                        mediaKind: "image",
                    }}
                    slotKeyOverride={card.cardId}
                    existingAsset={existingAsset}
                    previewUrl={resolveUrl(existingAsset)}
                    disabled={disabled}
                    onChanged={onAssetsChanged}
                />
            </div>
        );
    }

    return null;
}
