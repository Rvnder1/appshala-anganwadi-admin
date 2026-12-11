import type { ArohanActivityType, LanguageCode, LinkedAssetRecord } from "@/lib/types";
import { getTemplateSpec } from "./TemplateRegistry";

export function findAssetForSlot(
    assets: LinkedAssetRecord[],
    assetRole: string,
    slotKey: string,
    languageCode?: LanguageCode | null,
): LinkedAssetRecord | undefined {
    if (languageCode) {
        return (
            assets.find(
                (a) =>
                    a.assetRole === assetRole &&
                    a.languageCode === languageCode &&
                    (a.slotKey === slotKey || a.slotKey === `${slotKey}_${languageCode}`),
            ) ?? assets.find((a) => a.assetRole === assetRole && a.languageCode === languageCode)
        );
    }
    return (
        assets.find((a) => a.assetRole === assetRole && a.slotKey === slotKey) ??
        (assetRole !== "option_image" ? assets.find((a) => a.assetRole === assetRole) : undefined)
    );
}

export type LocalizedMap = Record<string, string>;

export interface BuilderOptionItem {
    id: string;
    label: LocalizedMap;
    emoji: string;
    isCorrect: boolean;
    /** Preserves any extra properties from existing payloads */
    _extra: Record<string, unknown>;
}

export interface BuilderSequenceItem {
    id: string;
    label: LocalizedMap;
    emoji: string;
    correctOrderRank: number;
    _extra: Record<string, unknown>;
}

export interface BuilderFlipCardItem {
    cardId: string;
    pairId: string;
    label: LocalizedMap;
    emoji: string;
    _extra: Record<string, unknown>;
}

export type TracingGuideType = "BEE_TO_FLOWER_WAVE" | "SEMICIRCLE_TO_CIRCLE";

export interface BuilderContentState {
    activityType: ArohanActivityType;
    prompt: LocalizedMap;
    instructions: LocalizedMap;
    spokenAudioText: LocalizedMap;
    // Sound match
    soundLabel: LocalizedMap;
    // Story comprehension
    storyText: LocalizedMap;
    scenarioEmoji: string;
    // Odd one out
    outlierExplanation: LocalizedMap;
    // Sequencing
    sequenceRuleText: LocalizedMap;
    // Tracing
    shapeGuideType: TracingGuideType;
    shapeName: LocalizedMap;
    // Dynamic collections
    options: BuilderOptionItem[];
    sequenceItems: BuilderSequenceItem[];
    flipCards: BuilderFlipCardItem[];
    /** Preserves unknown top-level keys from existing contentPayload for lossless round-trips */
    _extraPayload: Record<string, unknown>;
}

function asRecord(val: unknown): Record<string, unknown> {
    return val && typeof val === "object" && !Array.isArray(val)
        ? (val as Record<string, unknown>)
        : {};
}

function toLocalizedMap(raw: unknown, fallbackLang: LanguageCode = "en"): LocalizedMap {
    if (typeof raw === "string") {
        const trimmed = raw.trim();
        return trimmed ? { [fallbackLang]: trimmed } : {};
    }
    const rec = asRecord(raw);
    const out: LocalizedMap = {};
    for (const [k, v] of Object.entries(rec)) {
        if (typeof v === "string") {
            out[k] = v;
        }
    }
    return out;
}

function pickLocalized(map: LocalizedMap, lang: LanguageCode, fallbackLang: LanguageCode = "en"): string {
    return (
        map[lang]?.trim() ||
        map[fallbackLang]?.trim() ||
        map.en?.trim() ||
        Object.values(map).find((v) => v.trim().length > 0)?.trim() ||
        ""
    );
}

export function resolveLocalizedValue(
    map: LocalizedMap,
    lang: LanguageCode,
    defaultLang: LanguageCode = "en",
): string {
    return pickLocalized(map, lang, defaultLang);
}

const KNOWN_TOP_KEYS = new Set([
    "prompt",
    "title",
    "questionPrompt",
    "question",
    "instructions",
    "subtitle",
    "subQuestionPrompt",
    "spokenAudioText",
    "audioText",
    "soundLabel",
    "story",
    "storyText",
    "scenario",
    "emoji",
    "explanation",
    "sequenceRuleText",
    "rule",
    "shapeGuideType",
    "shape",
    "guideType",
    "shapeName",
    "options",
    "choices",
    "items",
    "sequence",
    "cards",
    "pairs",
    "correctOptionId",
    "correctAnswer",
    "oddOptionId",
]);

function extractExtra(obj: Record<string, unknown>, omitKeys: Set<string>): Record<string, unknown> {
    const extra: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
        if (!omitKeys.has(k)) {
            extra[k] = v;
        }
    }
    return extra;
}

export function hydrateBuilderState(
    activityType: ArohanActivityType,
    rawPayload: Record<string, unknown> | null | undefined,
    defaultLang: LanguageCode = "en",
): BuilderContentState {
    const payload = asRecord(rawPayload);
    const template = getTemplateSpec(activityType);

    const prompt = toLocalizedMap(
        payload.prompt ?? payload.title ?? payload.questionPrompt ?? payload.question,
        defaultLang,
    );
    const instructions = toLocalizedMap(
        payload.instructions ?? payload.subtitle ?? payload.subQuestionPrompt,
        defaultLang,
    );
    const spokenAudioText = toLocalizedMap(
        payload.spokenAudioText ?? payload.audioText,
        defaultLang,
    );
    const soundLabel = toLocalizedMap(payload.soundLabel, defaultLang);
    const storyText = toLocalizedMap(
        payload.storyText ?? payload.story ?? payload.scenario,
        defaultLang,
    );
    const outlierExplanation = toLocalizedMap(payload.explanation, defaultLang);
    const sequenceRuleText = toLocalizedMap(
        payload.sequenceRuleText ?? payload.rule,
        defaultLang,
    );

    const rawGuide = String(
        payload.shapeGuideType ?? payload.shape ?? payload.guideType ?? "",
    ).trim();
    const shapeGuideType: TracingGuideType =
        rawGuide.toUpperCase() === "SEMICIRCLE_TO_CIRCLE" ||
        rawGuide.toLowerCase() === "circle" ||
        rawGuide.toLowerCase() === "semicircle"
            ? "SEMICIRCLE_TO_CIRCLE"
            : "BEE_TO_FLOWER_WAVE";

    const shapeName = toLocalizedMap(payload.shapeName, defaultLang);

    const explicitCorrectId =
        typeof payload.correctOptionId === "string"
            ? payload.correctOptionId
            : typeof payload.oddOptionId === "string"
              ? payload.oddOptionId
              : typeof payload.correctAnswer === "string"
                ? payload.correctAnswer
                : undefined;

    // Hydrate choice options
    const rawOptions = Array.isArray(payload.options)
        ? payload.options
        : Array.isArray(payload.choices)
          ? payload.choices
          : template.dynamicCollection === "options" && Array.isArray(payload.items)
            ? payload.items
            : [];

    const options: BuilderOptionItem[] = rawOptions
        .filter((entry) => entry && typeof entry === "object")
        .map((entry, idx) => {
            const rec = entry as Record<string, unknown>;
            const id =
                (typeof rec.id === "string" && rec.id.trim()) ||
                (typeof rec.optionId === "string" && rec.optionId.trim()) ||
                `opt_${idx + 1}`;
            const label = toLocalizedMap(rec.label ?? rec.text ?? rec.title ?? id, defaultLang);
            const emoji = typeof rec.emoji === "string" && rec.emoji.trim() ? rec.emoji.trim() : "⭐";
            const isCorrect =
                Boolean(rec.isCorrect) ||
                Boolean(rec.correct) ||
                (explicitCorrectId !== undefined && explicitCorrectId === id);

            return {
                id,
                label,
                emoji,
                isCorrect,
                _extra: extractExtra(rec, new Set(["id", "optionId", "label", "text", "title", "emoji", "isCorrect", "correct"])),
            };
        });

    // Hydrate sequence items
    const rawSeq = Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload.sequence)
          ? payload.sequence
          : template.dynamicCollection === "items" && Array.isArray(payload.options)
            ? payload.options
            : [];

    const sequenceItems: BuilderSequenceItem[] = rawSeq
        .filter((entry) => entry && typeof entry === "object")
        .map((entry, idx) => {
            const rec = entry as Record<string, unknown>;
            const id = (typeof rec.id === "string" && rec.id.trim()) || `seq_${idx + 1}`;
            const label = toLocalizedMap(rec.label ?? rec.text ?? id, defaultLang);
            const emoji = typeof rec.emoji === "string" && rec.emoji.trim() ? rec.emoji.trim() : "🔢";
            const rankRaw = rec.correctOrderRank ?? rec.order ?? rec.rank;
            const correctOrderRank = typeof rankRaw === "number" && Number.isFinite(rankRaw) ? rankRaw : idx + 1;
            return {
                id,
                label,
                emoji,
                correctOrderRank,
                _extra: extractExtra(rec, new Set(["id", "label", "text", "emoji", "correctOrderRank", "order", "rank"])),
            };
        });

    // Hydrate flip cards (also supports legacy pairs[])
    const rawCards = Array.isArray(payload.cards)
        ? payload.cards
        : Array.isArray(payload.pairs)
          ? payload.pairs
          : template.dynamicCollection === "cards" && Array.isArray(payload.items)
            ? payload.items
            : [];

    const flipCards: BuilderFlipCardItem[] = rawCards
        .filter((entry) => entry && typeof entry === "object")
        .map((entry, idx) => {
            const rec = entry as Record<string, unknown>;
            const cardId =
                (typeof rec.cardId === "string" && rec.cardId.trim()) ||
                (typeof rec.id === "string" && rec.id.trim()) ||
                `card_${idx + 1}`;
            const pairId = (typeof rec.pairId === "string" && rec.pairId.trim()) || cardId;
            const label = toLocalizedMap(rec.label ?? rec.text ?? pairId, defaultLang);
            const emoji = typeof rec.emoji === "string" && rec.emoji.trim() ? rec.emoji.trim() : "🐾";
            return {
                cardId,
                pairId,
                label,
                emoji,
                _extra: extractExtra(rec, new Set(["cardId", "id", "pairId", "label", "text", "emoji"])),
            };
        });

    return {
        activityType,
        prompt,
        instructions,
        spokenAudioText,
        soundLabel,
        storyText,
        scenarioEmoji: typeof payload.emoji === "string" && payload.emoji.trim() ? payload.emoji.trim() : "📖",
        outlierExplanation,
        sequenceRuleText,
        shapeGuideType,
        shapeName,
        options,
        sequenceItems,
        flipCards,
        _extraPayload: extractExtra(payload, KNOWN_TOP_KEYS),
    };
}

function cleanLocalized(map: LocalizedMap): LocalizedMap {
    const out: LocalizedMap = {};
    for (const [k, v] of Object.entries(map)) {
        if (v.trim().length > 0) {
            out[k] = v;
        }
    }
    return out;
}

export function serializeBuilderState(state: BuilderContentState): Record<string, unknown> {
    const template = getTemplateSpec(state.activityType);
    const out: Record<string, unknown> = {
        ...state._extraPayload,
        prompt: cleanLocalized(state.prompt),
    };

    const instructions = cleanLocalized(state.instructions);
    if (Object.keys(instructions).length > 0) {
        out.instructions = instructions;
    }

    const spoken = cleanLocalized(state.spokenAudioText);
    if (Object.keys(spoken).length > 0) {
        out.spokenAudioText = spoken;
    }

    if (state.activityType === "sound_match") {
        const sl = cleanLocalized(state.soundLabel);
        if (Object.keys(sl).length > 0) out.soundLabel = sl;
    }

    if (template.supportsScenarioContext) {
        const st = cleanLocalized(state.storyText);
        if (Object.keys(st).length > 0) {
            out.storyText = st;
            out.story = st;
        }
        if (state.scenarioEmoji.trim()) {
            out.emoji = state.scenarioEmoji.trim();
        }
    }

    if (template.supportsOutlierExplanation) {
        const exp = cleanLocalized(state.outlierExplanation);
        if (Object.keys(exp).length > 0) {
            out.explanation = exp;
        }
    }

    if (template.supportsSequenceRule) {
        const rule = cleanLocalized(state.sequenceRuleText);
        if (Object.keys(rule).length > 0) {
            out.sequenceRuleText = rule;
        }
    }

    if (template.supportsTracingGuide) {
        out.shapeGuideType = state.shapeGuideType;
        out.shape = state.shapeGuideType === "SEMICIRCLE_TO_CIRCLE" ? "circle" : "wave";
        const sn = cleanLocalized(state.shapeName);
        if (Object.keys(sn).length > 0) {
            out.shapeName = sn;
        }
    }

    if (template.dynamicCollection === "options") {
        out.options = state.options.map((opt) => ({
            ...opt._extra,
            id: opt.id,
            label: cleanLocalized(opt.label),
            emoji: opt.emoji || "⭐",
            isCorrect: opt.isCorrect,
        }));
        const correct = state.options.find((o) => o.isCorrect);
        if (correct) {
            out.correctOptionId = correct.id;
        }
    } else if (template.dynamicCollection === "items") {
        out.items = state.sequenceItems.map((item) => ({
            ...item._extra,
            id: item.id,
            label: cleanLocalized(item.label),
            emoji: item.emoji || "🔢",
            correctOrderRank: item.correctOrderRank,
            order: item.correctOrderRank,
        }));
    } else if (template.dynamicCollection === "cards") {
        out.cards = state.flipCards.map((card) => ({
            ...card._extra,
            cardId: card.cardId,
            pairId: card.pairId,
            label: cleanLocalized(card.label),
            emoji: card.emoji || "🐾",
        }));
    }

    return out;
}
