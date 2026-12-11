import { useMemo, useRef, useState } from "react";
import {
    Check,
    Info,
    Monitor,
    RotateCcw,
    Smartphone,
    Tablet,
    Volume2,
} from "lucide-react";
import type { LanguageCode, LinkedAssetRecord } from "@/lib/types";
import {
    findAssetForSlot,
    resolveLocalizedValue,
    type BuilderContentState,
} from "./ActivityPayloadSerializer";
import {
    AROHAN_BUILDER_CONTRACT_VERSION,
    getTemplateSpec,
} from "./TemplateRegistry";

export type SelectedElementRef =
    | { kind: "header" }
    | { kind: "audio_prompt" }
    | { kind: "stimulus_image" }
    | { kind: "background" }
    | { kind: "tracing_canvas" }
    | { kind: "option"; id: string }
    | { kind: "sequence"; id: string }
    | { kind: "card"; id: string };

export type DeviceAspect = "phone_9_16" | "tablet_4_3" | "tablet_16_10";
export type DeviceOrientation = "portrait" | "landscape";

export function AndroidLayoutPreview({
    state,
    assets,
    urlByFileId,
    previewLang,
    onChangeLang,
    defaultLang,
    uiValidationHints,
    selectedElement,
    onSelectElement,
}: {
    state: BuilderContentState;
    assets: LinkedAssetRecord[];
    urlByFileId: Record<string, string>;
    previewLang: LanguageCode;
    onChangeLang: (lang: LanguageCode) => void;
    defaultLang: LanguageCode;
    uiValidationHints?: Record<string, unknown> | null;
    selectedElement: SelectedElementRef | null;
    onSelectElement: (el: SelectedElementRef) => void;
}) {
    const template = getTemplateSpec(state.activityType);
    const [aspect, setAspect] = useState<DeviceAspect>("tablet_16_10");
    const [orientation, setOrientation] = useState<DeviceOrientation>("landscape");
    const [showParityInfo, setShowParityInfo] = useState(false);

    // Interactive preview state
    const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
    const [wrongOptionId, setWrongOptionId] = useState<string | null>(null);
    const [seqProgress, setSeqProgress] = useState<Record<string, number>>({});
    const [flippedCardIds, setFlippedCardIds] = useState<string[]>([]);
    const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const resetInteraction = () => {
        setSelectedOptionId(null);
        setWrongOptionId(null);
        setSeqProgress({});
        setFlippedCardIds([]);
        setMatchedPairIds([]);
    };

    const resolveUrl = (asset?: LinkedAssetRecord): string | null =>
        asset ? (urlByFileId[asset.fileId] ?? null) : null;

    const bgAsset = findAssetForSlot(assets, "background", "bg");
    const bgUrl = resolveUrl(bgAsset);
    const stimulusAsset = findAssetForSlot(assets, "stimulus_image", "stimulus");
    const stimulusUrl = resolveUrl(stimulusAsset);
    const audioAsset = findAssetForSlot(assets, "audio_prompt", "main", previewLang);
    const audioUrl = resolveUrl(audioAsset);
    const startSpriteUrl = resolveUrl(findAssetForSlot(assets, "start_character", "start"));
    const endSpriteUrl = resolveUrl(findAssetForSlot(assets, "end_character", "end"));

    const promptText =
        resolveLocalizedValue(state.prompt, previewLang, defaultLang) || "Untitled Activity Prompt";
    const instructionsText = resolveLocalizedValue(state.instructions, previewLang, defaultLang);
    const soundLabelText =
        resolveLocalizedValue(state.soundLabel, previewLang, defaultLang) || "Listen & Choose";
    const storyText = resolveLocalizedValue(state.storyText, previewLang, defaultLang);
    const sequenceRuleText = resolveLocalizedValue(state.sequenceRuleText, previewLang, defaultLang);

    const showGuideOutline =
        typeof uiValidationHints?.showGuideOutline === "boolean"
            ? uiValidationHints.showGuideOutline
            : true;
    const allowReset =
        typeof uiValidationHints?.allowReset === "boolean" ? uiValidationHints.allowReset : true;
    const strokeWidthPx =
        typeof uiValidationHints?.strokeWidthPx === "number" ? uiValidationHints.strokeWidthPx : 22;

    const handlePlayAudio = () => {
        if (!audioUrl) return;
        if (!audioRef.current) {
            audioRef.current = new Audio(audioUrl);
            audioRef.current.onended = () => setIsPlayingAudio(false);
        } else if (audioRef.current.src !== audioUrl) {
            audioRef.current.src = audioUrl;
        }
        if (isPlayingAudio) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
            setIsPlayingAudio(false);
        } else {
            setIsPlayingAudio(true);
            void audioRef.current.play().catch(() => setIsPlayingAudio(false));
        }
    };

    const frameDims = useMemo(() => {
        if (aspect === "phone_9_16") {
            return orientation === "portrait"
                ? "w-[320px] min-h-[540px]"
                : "w-[560px] min-h-[320px]";
        }
        if (aspect === "tablet_4_3") {
            return orientation === "portrait"
                ? "w-[420px] min-h-[540px]"
                : "w-[600px] min-h-[430px]";
        }
        return orientation === "portrait"
            ? "w-[380px] min-h-[560px]"
            : "w-[640px] min-h-[400px]";
    }, [aspect, orientation]);

    const isSelected = (kind: SelectedElementRef["kind"], id?: string) => {
        if (!selectedElement || selectedElement.kind !== kind) return false;
        if ("id" in selectedElement) return selectedElement.id === id;
        return true;
    };

    const ringClass = (active: boolean) =>
        active
            ? "ring-2 ring-blue-600 ring-offset-1"
            : "hover:ring-1 hover:ring-blue-400/70";

    const nextSeqRankNeeded = Object.keys(seqProgress).length + 1;

    return (
        <div className="flex flex-col items-center space-y-3">
            {/* Device Toolbar */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setAspect("phone_9_16")}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
                            aspect === "phone_9_16"
                                ? "bg-blue-50 text-blue-700"
                                : "text-slate-600 hover:bg-slate-100"
                        }`}
                    >
                        <Smartphone className="h-3.5 w-3.5" />
                        Phone
                    </button>
                    <button
                        type="button"
                        onClick={() => setAspect("tablet_4_3")}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
                            aspect === "tablet_4_3"
                                ? "bg-blue-50 text-blue-700"
                                : "text-slate-600 hover:bg-slate-100"
                        }`}
                    >
                        <Tablet className="h-3.5 w-3.5" />
                        Tablet 4:3
                    </button>
                    <button
                        type="button"
                        onClick={() => setAspect("tablet_16_10")}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
                            aspect === "tablet_16_10"
                                ? "bg-blue-50 text-blue-700"
                                : "text-slate-600 hover:bg-slate-100"
                        }`}
                    >
                        <Monitor className="h-3.5 w-3.5" />
                        Tablet 16:10
                    </button>
                    <span className="mx-1 h-4 w-px bg-slate-200" />
                    <button
                        type="button"
                        onClick={() =>
                            setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        {orientation === "portrait" ? "Portrait" : "Landscape"}
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                        {(["en", "hi"] as LanguageCode[]).map((lang) => (
                            <button
                                key={lang}
                                type="button"
                                onClick={() => onChangeLang(lang)}
                                className={`rounded px-2 py-0.5 text-xs font-semibold uppercase ${
                                    previewLang === lang
                                        ? "bg-white text-blue-700 shadow-xs"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                {lang}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={resetInteraction}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        title="Reset interactive preview"
                    >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowParityInfo((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                            showParityInfo
                                ? "bg-blue-50 text-blue-700"
                                : "text-slate-500 hover:bg-slate-100"
                        }`}
                        title="Preview parity & Android contract info"
                    >
                        <Info className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {showParityInfo && (
                <div className="w-full rounded-lg border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700 space-y-1">
                    <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                            Android Engine: {template.androidEngine} ({template.androidActivityModel})
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                            Contract v{AROHAN_BUILDER_CONTRACT_VERSION}
                        </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-600">
                        {template.parityNotes.map((note, idx) => (
                            <li key={idx}>{note}</li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Android Device Frame */}
            <div className="w-full overflow-x-auto flex justify-center py-1">
                <div
                    onClick={() => onSelectElement({ kind: "background" })}
                    style={
                        bgUrl
                            ? {
                                  backgroundImage: `url(${bgUrl})`,
                                  backgroundSize: "cover",
                                  backgroundPosition: "center",
                              }
                            : undefined
                    }
                    className={`${frameDims} relative flex flex-col justify-between rounded-[24px] border-[6px] border-slate-800 bg-gradient-to-b from-sky-50 via-emerald-50/40 to-amber-50/40 p-4 shadow-sm transition-all cursor-pointer select-none`}
                >
                    {/* Top Bar: Progress & Language */}
                    <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200/80">
                            Activity Preview
                        </span>
                        <div className="flex items-center gap-1.5">
                            {bgAsset && (
                                <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-medium text-emerald-700 border border-emerald-200">
                                    Custom BG
                                </span>
                            )}
                            <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-mono uppercase text-slate-700 border border-slate-200/80">
                                {previewLang}
                            </span>
                        </div>
                    </div>

                    {/* Main Stage */}
                    <div className="my-auto flex flex-col items-center justify-center gap-3 py-2">
                        {/* Story Comprehension places compact audio pill ABOVE title */}
                        {template.layoutFamily === "choice_scenario" && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectElement({ kind: "audio_prompt" });
                                    handlePlayAudio();
                                }}
                                className={`inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-purple-900 border border-purple-200 shadow-xs ${ringClass(isSelected("audio_prompt"))}`}
                            >
                                <Volume2 className={`h-3.5 w-3.5 ${isPlayingAudio ? "text-blue-600 animate-pulse" : "text-purple-700"}`} />
                                <span>{audioUrl ? "Play Story Audio" : "No Audio Attached"}</span>
                            </button>
                        )}

                        {/* PlayfulMeadowTitle Header */}
                        <div
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectElement({ kind: "header" });
                            }}
                            className={`max-w-[92%] rounded-2xl bg-white/90 px-4 py-2 text-center border border-purple-100 shadow-xs ${ringClass(isSelected("header"))}`}
                        >
                            <p className="text-sm font-bold text-purple-950">{promptText}</p>
                            {instructionsText && (
                                <p className="mt-0.5 text-xs text-purple-700">{instructionsText}</p>
                            )}
                        </div>

                        {/* Sound Match places large speaker + waveform BELOW title */}
                        {template.layoutFamily === "choice_sound" && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectElement({ kind: "audio_prompt" });
                                    handlePlayAudio();
                                }}
                                className={`inline-flex items-center gap-2.5 rounded-2xl bg-white/95 px-4 py-2 text-xs font-semibold text-purple-900 border border-purple-200 shadow-xs ${ringClass(isSelected("audio_prompt"))}`}
                            >
                                <Volume2 className={`h-4 w-4 ${isPlayingAudio ? "text-blue-600 animate-pulse" : "text-purple-700"}`} />
                                <span>{soundLabelText}</span>
                                <span className="text-[11px] font-normal text-slate-500">
                                    ({audioUrl ? "Click to play" : "Missing audio"})
                                </span>
                            </button>
                        )}

                        {/* Story context text if applicable */}
                        {template.supportsScenarioContext && storyText && (
                            <div className="max-w-[90%] rounded-xl bg-white/85 px-3 py-1.5 text-center text-xs text-purple-900 border border-purple-100">
                                <span className="mr-1.5">{state.scenarioEmoji}</span>
                                {storyText}
                            </div>
                        )}

                        {/* Optional Stimulus Image for choice_visual / odd_one_out */}
                        {template.supportsStimulusImage && (stimulusUrl || isSelected("stimulus_image")) && (
                            <div
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectElement({ kind: "stimulus_image" });
                                }}
                                className={`rounded-xl bg-white/90 p-2 border border-purple-100 ${ringClass(isSelected("stimulus_image"))}`}
                            >
                                {stimulusUrl ? (
                                    <img
                                        src={stimulusUrl}
                                        alt="Stimulus"
                                        className="h-20 w-auto rounded object-contain"
                                    />
                                ) : (
                                    <span className="px-3 py-2 text-xs text-slate-500">
                                        Stimulus Image Slot
                                    </span>
                                )}
                            </div>
                        )}

                        {/* TRACING ENGINE */}
                        {template.layoutFamily === "tracing" && (
                            <div
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectElement({ kind: "tracing_canvas" });
                                }}
                                className={`w-full max-w-[460px] rounded-2xl bg-white/90 border border-purple-200 p-3 space-y-2 ${ringClass(isSelected("tracing_canvas"))}`}
                            >
                                <div className="relative h-36 w-full flex items-center justify-between px-4">
                                    {/* Start Sprite */}
                                    <div className="z-10 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200">
                                        {startSpriteUrl ? (
                                            <img
                                                src={startSpriteUrl}
                                                alt="Start"
                                                className="h-10 w-10 object-contain"
                                            />
                                        ) : (
                                            <span className="text-xl">🐝</span>
                                        )}
                                    </div>

                                    {/* Guide Path SVG */}
                                    <svg
                                        viewBox="0 0 260 100"
                                        className="absolute inset-0 h-full w-full pointer-events-none"
                                    >
                                        {showGuideOutline &&
                                            (state.shapeGuideType === "SEMICIRCLE_TO_CIRCLE" ? (
                                                <circle
                                                    cx="130"
                                                    cy="50"
                                                    r="36"
                                                    fill="none"
                                                    stroke="#9333ea"
                                                    strokeOpacity="0.45"
                                                    strokeWidth={Math.min(12, Math.max(3, strokeWidthPx / 3))}
                                                    strokeDasharray="6 6"
                                                />
                                            ) : (
                                                <path
                                                    d="M 45 55 Q 85 15, 130 55 T 215 55"
                                                    fill="none"
                                                    stroke="#9333ea"
                                                    strokeOpacity="0.45"
                                                    strokeWidth={Math.min(12, Math.max(3, strokeWidthPx / 3))}
                                                    strokeDasharray="6 6"
                                                />
                                            ))}
                                    </svg>

                                    {/* End Sprite */}
                                    <div className="z-10 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 border border-rose-200">
                                        {endSpriteUrl ? (
                                            <img
                                                src={endSpriteUrl}
                                                alt="End"
                                                className="h-10 w-10 object-contain"
                                            />
                                        ) : (
                                            <span className="text-xl">🌸</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-1.5">
                                    <span>
                                        Guide: {state.shapeGuideType === "SEMICIRCLE_TO_CIRCLE" ? "Circle" : "Bee Wave"}
                                    </span>
                                    <span>{allowReset ? "Reset enabled" : "Reset disabled"}</span>
                                </div>
                            </div>
                        )}

                        {/* CHOICE SELECTION ENGINE */}
                        {template.dynamicCollection === "options" && (
                            <div className="flex w-full flex-wrap items-center justify-center gap-3">
                                {state.options.map((opt) => {
                                    const imgUrl = resolveUrl(
                                        findAssetForSlot(assets, "option_image", opt.id),
                                    );
                                    const label =
                                        resolveLocalizedValue(opt.label, previewLang, defaultLang) || opt.id;
                                    const isSuccess = selectedOptionId === opt.id && opt.isCorrect;
                                    const isWrong = wrongOptionId === opt.id;
                                    const selected = isSelected("option", opt.id);

                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSelectElement({ kind: "option", id: opt.id });
                                                if (opt.isCorrect) {
                                                    setSelectedOptionId(opt.id);
                                                    setWrongOptionId(null);
                                                } else {
                                                    setWrongOptionId(opt.id);
                                                    setSelectedOptionId(null);
                                                }
                                            }}
                                            className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white p-3 shadow-xs transition-all border-2 ${
                                                isSuccess
                                                    ? "border-emerald-500 bg-emerald-50/40"
                                                    : isWrong
                                                      ? "border-amber-400"
                                                      : "border-purple-100"
                                            } ${
                                                template.layoutFamily === "choice_scenario"
                                                    ? "w-32 h-24"
                                                    : "w-24 h-24"
                                            } ${ringClass(selected)}`}
                                        >
                                            {opt.isCorrect && (
                                                <span
                                                    className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white"
                                                    title="Correct Answer"
                                                >
                                                    <Check className="h-2.5 w-2.5" />
                                                </span>
                                            )}
                                            {imgUrl ? (
                                                <img
                                                    src={imgUrl}
                                                    alt={label}
                                                    className="h-11 w-11 rounded object-contain"
                                                />
                                            ) : (
                                                <span className="text-2xl leading-none">{opt.emoji}</span>
                                            )}
                                            <span className="w-full truncate text-center text-xs font-semibold text-purple-950">
                                                {label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* SEQUENTIAL TAP ENGINE */}
                        {template.dynamicCollection === "items" && (
                            <div className="w-full space-y-2 text-center">
                                {sequenceRuleText && (
                                    <p className="text-xs font-medium text-purple-800">{sequenceRuleText}</p>
                                )}
                                <div className="flex flex-wrap items-center justify-center gap-2.5">
                                    {state.sequenceItems.map((item) => {
                                        const imgUrl = resolveUrl(
                                            findAssetForSlot(assets, "option_image", item.id),
                                        );
                                        const label =
                                            resolveLocalizedValue(item.label, previewLang, defaultLang) ||
                                            item.id;
                                        const rank = seqProgress[item.id];
                                        const selected = isSelected("sequence", item.id);

                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onSelectElement({ kind: "sequence", id: item.id });
                                                    if (item.correctOrderRank === nextSeqRankNeeded) {
                                                        setSeqProgress((prev) => ({
                                                            ...prev,
                                                            [item.id]: nextSeqRankNeeded,
                                                        }));
                                                    }
                                                }}
                                                className={`relative flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-white p-2 border-2 shadow-xs ${
                                                    rank ? "border-emerald-500 bg-emerald-50/40" : "border-purple-100"
                                                } ${ringClass(selected)}`}
                                            >
                                                <span className="absolute -top-1.5 -left-1.5 rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-white">
                                                    #{item.correctOrderRank}
                                                </span>
                                                {rank && (
                                                    <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                                                        {rank}
                                                    </span>
                                                )}
                                                {imgUrl ? (
                                                    <img
                                                        src={imgUrl}
                                                        alt={label}
                                                        className="h-9 w-9 rounded object-contain"
                                                    />
                                                ) : (
                                                    <span className="text-xl">{item.emoji}</span>
                                                )}
                                                <span className="w-full truncate text-[11px] font-semibold text-purple-950">
                                                    {label}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* CARD FLIP ENGINE */}
                        {template.dynamicCollection === "cards" && (
                            <div
                                className={`grid gap-2.5 ${
                                    state.flipCards.length >= 6 ? "grid-cols-3" : "grid-cols-2"
                                }`}
                            >
                                {state.flipCards.map((card) => {
                                    const imgUrl = resolveUrl(
                                        findAssetForSlot(assets, "option_image", card.cardId) ??
                                            findAssetForSlot(assets, "option_image", card.pairId),
                                    );
                                    const label =
                                        resolveLocalizedValue(card.label, previewLang, defaultLang) ||
                                        card.pairId;
                                    const isMatched = matchedPairIds.includes(card.pairId);
                                    const isFlipped = isMatched || flippedCardIds.includes(card.cardId);
                                    const selected = isSelected("card", card.cardId);

                                    return (
                                        <button
                                            key={card.cardId}
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSelectElement({ kind: "card", id: card.cardId });
                                                if (isMatched) return;
                                                if (flippedCardIds.includes(card.cardId)) return;
                                                const next = [...flippedCardIds, card.cardId];
                                                if (next.length === 2) {
                                                    const c1 = state.flipCards.find((c) => c.cardId === next[0]);
                                                    const c2 = state.flipCards.find((c) => c.cardId === next[1]);
                                                    if (c1 && c2 && c1.pairId === c2.pairId) {
                                                        setMatchedPairIds((p) => [...p, c1.pairId]);
                                                    }
                                                    setFlippedCardIds(next);
                                                    setTimeout(() => setFlippedCardIds([]), 650);
                                                } else {
                                                    setFlippedCardIds(next);
                                                }
                                            }}
                                            className={`flex h-20 w-24 flex-col items-center justify-center gap-1 rounded-xl p-2 border-2 transition-all ${
                                                isMatched
                                                    ? "border-emerald-500 bg-emerald-50/50"
                                                    : isFlipped
                                                      ? "border-blue-400 bg-white"
                                                      : "border-purple-300 bg-purple-700 text-white"
                                            } ${ringClass(selected)}`}
                                        >
                                            {isFlipped ? (
                                                <>
                                                    {imgUrl ? (
                                                        <img
                                                            src={imgUrl}
                                                            alt={label}
                                                            className="h-9 w-9 rounded object-contain"
                                                        />
                                                    ) : (
                                                        <span className="text-xl">{card.emoji}</span>
                                                    )}
                                                    <span className="w-full truncate text-center text-[11px] font-semibold text-purple-950">
                                                        {label}
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="text-xs font-semibold">★ {card.pairId}</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Bottom Controls */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span className="rounded-md bg-white/85 px-2 py-1 border border-slate-200/80">
                            Teacher Assist: I / V / G / H
                        </span>
                        {template.supportsAudioPrompt && template.layoutFamily !== "choice_sound" && template.layoutFamily !== "choice_scenario" && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectElement({ kind: "audio_prompt" });
                                    handlePlayAudio();
                                }}
                                className={`inline-flex items-center gap-1 rounded-md bg-white/90 px-2.5 py-1 border border-slate-200 font-medium ${ringClass(isSelected("audio_prompt"))}`}
                            >
                                <Volume2 className="h-3 w-3 text-blue-600" />
                                {audioUrl ? "Play Prompt Audio" : "Prompt Audio"}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
