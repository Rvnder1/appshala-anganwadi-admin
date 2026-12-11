import type { ArohanActivityType, ArohanDomain, LanguageCode } from "./types";

export const AROHAN_DOMAINS: ReadonlyArray<{ value: ArohanDomain; label: string }> = [
    { value: "cognitive", label: "Cognitive" },
    { value: "literacy", label: "Literacy" },
    { value: "numeracy", label: "Numeracy" },
    { value: "motor", label: "Motor" },
    { value: "social_emotional", label: "Social-Emotional" },
    { value: "language", label: "Language" },
    { value: "general", label: "General" },
];

export const AROHAN_ACTIVITY_TYPES: ReadonlyArray<{
    value: ArohanActivityType;
    label: string;
    description: string;
}> = [
    { value: "picture_match", label: "Picture Match", description: "Match target images to corresponding options" },
    { value: "sound_match", label: "Sound Match", description: "Match spoken audio prompt to visual cards" },
    { value: "tracing", label: "Tracing", description: "Trace guided shapes, strokes, or characters" },
    { value: "counting", label: "Counting", description: "Count visible items and select quantity" },
    { value: "sorting", label: "Sorting", description: "Group objects into labeled buckets" },
    { value: "sequencing", label: "Sequencing", description: "Arrange story or pattern cards in order" },
    { value: "memory_flip", label: "Memory Flip", description: "Reveal and match concealed pairs" },
    { value: "odd_one_out", label: "Odd One Out", description: "Identify the item that does not belong" },
    { value: "story_comprehension", label: "Story Comprehension", description: "Listen to a short story and answer questions" },
    { value: "mcq", label: "Multiple Choice", description: "Select the best answer from visual or text choices" },
];

export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: LanguageCode; label: string }> = [
    { value: "en", label: "English (en)" },
    { value: "hi", label: "Hindi (hi)" },
];

export const COMMON_AGE_BANDS: ReadonlyArray<string> = ["3-4", "4-5", "5-6", "3-6"];

export const ASSET_ROLES: ReadonlyArray<{ value: string; label: string }> = [
    { value: "stimulus_image", label: "Stimulus Image" },
    { value: "option_image", label: "Option Image" },
    { value: "audio_prompt", label: "Audio Prompt" },
    { value: "instruction_audio", label: "Instruction Audio" },
    { value: "guide_video", label: "Guide Video" },
    { value: "cover_image", label: "Cover Image" },
    { value: "reference", label: "Reference Asset" },
];

export const ALLOWED_UPLOAD_MIME_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/ogg",
    "audio/wav",
    "video/mp4",
    "video/webm",
] as const;

export const MAX_UPLOAD_BYTES_BY_CATEGORY = {
    image: 10 * 1024 * 1024,
    audio: 25 * 1024 * 1024,
    video: 100 * 1024 * 1024,
} as const;

export function getDefaultPayloadForType(type: ArohanActivityType): Record<string, unknown> {
    const basePrompt = {
        en: "Tap the matching answer.",
        hi: "सही उत्तर चुनें।",
    };

    switch (type) {
        case "picture_match":
        case "sound_match":
        case "mcq":
        case "odd_one_out":
            return {
                prompt: basePrompt,
                instructions: {
                    en: "Listen carefully and select one option.",
                    hi: "ध्यान से सुनें और एक विकल्प चुनें।",
                },
                options: [
                    { id: "opt_1", label: { en: "Option A", hi: "विकल्प क" }, isCorrect: true },
                    { id: "opt_2", label: { en: "Option B", hi: "विकल्प ख" }, isCorrect: false },
                ],
            };
        case "counting":
            return {
                prompt: { en: "How many objects do you see?", hi: "आप कितनी वस्तुएं देख रहे हैं?" },
                targetCount: 3,
                options: [
                    { id: "opt_1", label: { en: "2", hi: "2" }, isCorrect: false },
                    { id: "opt_2", label: { en: "3", hi: "3" }, isCorrect: true },
                    { id: "opt_3", label: { en: "4", hi: "4" }, isCorrect: false },
                ],
            };
        case "sorting":
            return {
                prompt: { en: "Sort items into the matching groups.", hi: "वस्तुओं को सही समूह में रखें।" },
                buckets: [
                    { id: "bucket_1", label: { en: "Group 1", hi: "समूह 1" } },
                    { id: "bucket_2", label: { en: "Group 2", hi: "समूह 2" } },
                ],
                items: [
                    { id: "item_1", label: { en: "Item 1", hi: "वस्तु 1" }, bucketId: "bucket_1" },
                ],
            };
        case "sequencing":
            return {
                prompt: { en: "Arrange the steps in order.", hi: "कदमों को सही क्रम में लगाएं।" },
                steps: [
                    { id: "step_1", order: 1, label: { en: "First", hi: "पहला" } },
                    { id: "step_2", order: 2, label: { en: "Next", hi: "अगला" } },
                ],
            };
        case "memory_flip":
            return {
                prompt: { en: "Find the matching pairs.", hi: "समान जोड़ियां खोजें।" },
                pairs: [
                    { id: "pair_1", label: { en: "Apple", hi: "सेब" } },
                    { id: "pair_2", label: { en: "Star", hi: "तारा" } },
                ],
            };
        case "tracing":
            return {
                prompt: { en: "Trace along the guide line.", hi: "मार्गदर्शक रेखा पर ट्रेस करें।" },
                shape: "circle",
                tolerancePx: 24,
            };
        case "story_comprehension":
            return {
                prompt: { en: "Listen to the story and answer.", hi: "कहानी सुनें और उत्तर दें।" },
                storyText: {
                    en: "Meera shares two mangoes with her friend.",
                    hi: "मीरा अपने दोस्त के साथ दो आम बांटती है।",
                },
                options: [
                    { id: "opt_1", label: { en: "Two mangoes", hi: "दो आम" }, isCorrect: true },
                    { id: "opt_2", label: { en: "Five apples", hi: "पाँच सेब" }, isCorrect: false },
                ],
            };
    }
}

export function getDefaultScoringRulesForType(type: ArohanActivityType): Record<string, unknown> {
    return {
        maxScore: 10,
        passThreshold: 6,
        strategy: type === "tracing" ? "path_coverage" : "exact_match",
        partialCredit: type === "sorting" || type === "sequencing",
    };
}
