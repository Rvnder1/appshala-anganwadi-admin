import type { LanguageCode, LinkedAssetRecord } from "@/lib/types";
import type { BuilderContentState } from "./ActivityPayloadSerializer";
import { getTemplateSpec } from "./TemplateRegistry";

export interface BuilderValidationIssue {
    severity: "error" | "warning";
    field: string;
    message: string;
}

export function validateBuilderState(
    state: BuilderContentState,
    assets: LinkedAssetRecord[],
    supportedLanguages: LanguageCode[],
): BuilderValidationIssue[] {
    const issues: BuilderValidationIssue[] = [];
    const template = getTemplateSpec(state.activityType);

    // 1. Prompt localization check
    for (const lang of supportedLanguages) {
        if (!state.prompt[lang]?.trim()) {
            issues.push({
                severity: "error",
                field: `prompt.${lang}`,
                message: `Main prompt text is missing for language "${lang}".`,
            });
        }
    }

    // 2. Story comprehension context check
    if (template.supportsScenarioContext) {
        for (const lang of supportedLanguages) {
            if (!state.storyText[lang]?.trim()) {
                issues.push({
                    severity: "warning",
                    field: `storyText.${lang}`,
                    message: `Story/scenario context is empty for "${lang}".`,
                });
            }
        }
    }

    // 3. Dynamic collection checks
    if (template.dynamicCollection === "options") {
        if (state.options.length < template.minItems) {
            issues.push({
                severity: "error",
                field: "options",
                message: `At least ${template.minItems} option cards are required.`,
            });
        }
        const correctCount = state.options.filter((o) => o.isCorrect).length;
        if (correctCount === 0 && state.options.length > 0) {
            issues.push({
                severity: "error",
                field: "options",
                message: "Mark at least one option as the correct answer.",
            });
        }
        state.options.forEach((opt, idx) => {
            for (const lang of supportedLanguages) {
                if (!opt.label[lang]?.trim()) {
                    issues.push({
                        severity: "warning",
                        field: `options[${idx}].label.${lang}`,
                        message: `Option "${opt.id}" is missing a "${lang}" label.`,
                    });
                }
            }
        });
    } else if (template.dynamicCollection === "items") {
        if (state.sequenceItems.length < template.minItems) {
            issues.push({
                severity: "error",
                field: "items",
                message: `At least ${template.minItems} sequence tiles are required.`,
            });
        }
        const ranks = state.sequenceItems.map((i) => i.correctOrderRank);
        if (new Set(ranks).size !== ranks.length) {
            issues.push({
                severity: "error",
                field: "items",
                message: "Each sequence tile must have a unique order rank.",
            });
        }
    } else if (template.dynamicCollection === "cards") {
        if (state.flipCards.length < template.minItems) {
            issues.push({
                severity: "error",
                field: "cards",
                message: `At least ${template.minItems} memory cards are required.`,
            });
        }
        const pairCounts = new Map<string, number>();
        state.flipCards.forEach((c) => {
            pairCounts.set(c.pairId, (pairCounts.get(c.pairId) ?? 0) + 1);
        });
        for (const [pairId, count] of pairCounts.entries()) {
            if (count < 2) {
                issues.push({
                    severity: "warning",
                    field: "cards",
                    message: `Memory pair "${pairId}" only has ${count} card (needs 2 cards to match).`,
                });
            }
        }
    }

    // 4. Required asset slots & archived file check
    for (const slot of template.staticAssetSlots) {
        if (slot.required) {
            const hasAny = assets.some((a) => a.assetRole === slot.assetRole);
            if (!hasAny) {
                issues.push({
                    severity: "warning",
                    field: `asset.${slot.id}`,
                    message: `${slot.label} is not attached yet.`,
                });
            }
        }
    }

    for (const asset of assets) {
        if (asset.file?.isArchived) {
            issues.push({
                severity: "error",
                field: `asset.${asset.id}`,
                message: `Attached file "${asset.file.name}" is archived and will block backend validation.`,
            });
        }
    }

    return issues;
}
