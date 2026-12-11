import type { ArohanActivityType } from "@/lib/types";

/**
 * Shared configuration contract version between appshala-anganwadi-admin
 * and Android's BackendActivityMapper + ActivityRendererRegistry.
 */
export const AROHAN_BUILDER_CONTRACT_VERSION = "1.0.0";

export type AndroidRendererKind =
    | "TRACING_WAVE"
    | "TRACING_SEMICIRCLE"
    | "CHOICE_SELECTION"
    | "SEQUENTIAL_TAP"
    | "CARD_FLIP";

export type TemplateLayoutFamily =
    | "tracing"
    | "choice_visual"
    | "choice_sound"
    | "choice_scenario"
    | "choice_odd_one_out"
    | "sequential_tap"
    | "card_flip";

export type DynamicCollectionKind = "options" | "items" | "cards" | "none";

export interface AssetSlotSpec {
    /** Stable key for UI state */
    id: string;
    /** Human-readable label shown to content authors */
    label: string;
    /** Plain-language explanation of where this asset appears in Android */
    description: string;
    /** Backend assetRole value */
    assetRole:
        | "audio_prompt"
        | "instruction_audio"
        | "stimulus_image"
        | "option_image"
        | "background"
        | "guide_path"
        | "start_character"
        | "end_character";
    /** Default slotKey sent to POST /arohan/activities/:id/assets */
    defaultSlotKey: string;
    /** Whether this slot is required for a complete experience */
    required: boolean;
    /** Media category accepted */
    mediaKind: "image" | "audio";
    /** Whether separate EN / HI files can be attached per language */
    perLanguage: boolean;
}

export interface ActivityTemplateSpec {
    activityType: ArohanActivityType;
    label: string;
    layoutFamily: TemplateLayoutFamily;
    androidEngine: string;
    androidActivityModel: string;
    rendererKinds: AndroidRendererKind[];
    dynamicCollection: DynamicCollectionKind;
    collectionLabel: string;
    minItems: number;
    maxItems: number;
    supportsStimulusImage: boolean;
    supportsAudioPrompt: boolean;
    supportsScenarioContext: boolean;
    supportsSequenceRule: boolean;
    supportsTracingGuide: boolean;
    supportsOutlierExplanation: boolean;
    staticAssetSlots: AssetSlotSpec[];
    parityNotes: string[];
}

const AUDIO_PROMPT_SLOT: AssetSlotSpec = {
    id: "audio_prompt",
    label: "Spoken Question Audio",
    description: "Plays automatically or when the child taps the speaker icon.",
    assetRole: "audio_prompt",
    defaultSlotKey: "main",
    required: false,
    mediaKind: "audio",
    perLanguage: true,
};

const INSTRUCTION_AUDIO_SLOT: AssetSlotSpec = {
    id: "instruction_audio",
    label: "Helper Instruction Audio",
    description: "Optional secondary voice instruction.",
    assetRole: "instruction_audio",
    defaultSlotKey: "instructions",
    required: false,
    mediaKind: "audio",
    perLanguage: true,
};

const BACKGROUND_SLOT: AssetSlotSpec = {
    id: "background",
    label: "Scene Background",
    description: "Optional full-screen meadow/scene backdrop behind the activity.",
    assetRole: "background",
    defaultSlotKey: "bg",
    required: false,
    mediaKind: "image",
    perLanguage: false,
};

const STIMULUS_IMAGE_SLOT: AssetSlotSpec = {
    id: "stimulus_image",
    label: "Stimulus / Reference Image",
    description: "Optional visual prompt shown above or beside the answer cards.",
    assetRole: "stimulus_image",
    defaultSlotKey: "stimulus",
    required: false,
    mediaKind: "image",
    perLanguage: false,
};

export const TEMPLATE_REGISTRY: Record<ArohanActivityType, ActivityTemplateSpec> = {
    tracing: {
        activityType: "tracing",
        label: "Guided Tracing",
        layoutFamily: "tracing",
        androidEngine: "TracingCanvasEngine",
        androidActivityModel: "CompleteTracingActivity",
        rendererKinds: ["TRACING_WAVE", "TRACING_SEMICIRCLE"],
        dynamicCollection: "none",
        collectionLabel: "Tracing Path",
        minItems: 0,
        maxItems: 0,
        supportsStimulusImage: false,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: true,
        supportsOutlierExplanation: false,
        staticAssetSlots: [
            AUDIO_PROMPT_SLOT,
            {
                id: "start_character",
                label: "Start Sprite (Left / Green Dot)",
                description: "Character shown at the start of the path (e.g. Bee). Falls back to default bee drawable.",
                assetRole: "start_character",
                defaultSlotKey: "start",
                required: false,
                mediaKind: "image",
                perLanguage: false,
            },
            {
                id: "end_character",
                label: "End Sprite (Right / Target)",
                description: "Target shown at the end of the path (e.g. Flower). Falls back to default flower drawable.",
                assetRole: "end_character",
                defaultSlotKey: "end",
                required: false,
                mediaKind: "image",
                perLanguage: false,
            },
            {
                id: "guide_path",
                label: "Guide Path Overlay",
                description: "Optional custom guide path graphic.",
                assetRole: "guide_path",
                defaultSlotKey: "guide",
                required: false,
                mediaKind: "image",
                perLanguage: false,
            },
            BACKGROUND_SLOT,
        ],
        parityNotes: [
            "Android draws the wavy ribbon or semicircle-to-circle dotted path natively on Compose Canvas; the web preview renders an SVG approximation.",
            "Stroke width, guide visibility, and reset button availability come from the bound Rubric's uiValidationHints (defaults: stroke 22px, guide visible, reset allowed).",
        ],
    },

    sound_match: {
        activityType: "sound_match",
        label: "Sound Match (Listen & Select)",
        layoutFamily: "choice_sound",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "ListenAndSelectActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Choice Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: false,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [
            { ...AUDIO_PROMPT_SLOT, required: true, label: "Sound Stimulus Audio (Required)" },
            INSTRUCTION_AUDIO_SLOT,
            BACKGROUND_SLOT,
        ],
        parityNotes: [
            "ChoiceSelectionEngine displays a large speaker + animated waveform bar below the title, then a horizontal row of option cards.",
            "If an option card has no uploaded image, Android renders its emoji + localized label.",
        ],
    },

    story_comprehension: {
        activityType: "story_comprehension",
        label: "Story Comprehension",
        layoutFamily: "choice_scenario",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "ScenarioQuestionActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Answer Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: false,
        supportsAudioPrompt: true,
        supportsScenarioContext: true,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, INSTRUCTION_AUDIO_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "ChoiceSelectionEngine places a compact audio waveform pill above the title and renders wider 1.24:1 aspect-ratio cards.",
            "Android reads story/scenario from contentPayload.story (or scenario / storyText).",
        ],
    },

    odd_one_out: {
        activityType: "odd_one_out",
        label: "Odd One Out",
        layoutFamily: "choice_odd_one_out",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "OddOneOutActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Choice Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: true,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: true,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, STIMULUS_IMAGE_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "All options render in a horizontal row via ChoiceSelectionEngine; one option is marked as the outlier (correctOptionId / isCorrect).",
        ],
    },

    picture_match: {
        activityType: "picture_match",
        label: "Picture Match",
        layoutFamily: "choice_visual",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "ObjectRecognitionActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Picture Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: true,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, STIMULUS_IMAGE_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "Mapped to ObjectRecognitionActivity on Android using ChoiceSelectionEngine.",
        ],
    },

    mcq: {
        activityType: "mcq",
        label: "Multiple Choice",
        layoutFamily: "choice_visual",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "ObjectRecognitionActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Choice Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: true,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, STIMULUS_IMAGE_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "Mapped to ObjectRecognitionActivity on Android using ChoiceSelectionEngine.",
        ],
    },

    counting: {
        activityType: "counting",
        label: "Counting",
        layoutFamily: "choice_visual",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "ObjectRecognitionActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Number / Quantity Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: true,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, STIMULUS_IMAGE_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "BackendActivityMapper currently maps 'counting' to ObjectRecognitionActivity (ChoiceSelectionEngine) with options[].",
        ],
    },

    sorting: {
        activityType: "sorting",
        label: "Sorting",
        layoutFamily: "choice_visual",
        androidEngine: "ChoiceSelectionEngine",
        androidActivityModel: "ObjectRecognitionActivity",
        rendererKinds: ["CHOICE_SELECTION"],
        dynamicCollection: "options",
        collectionLabel: "Choice Cards",
        minItems: 2,
        maxItems: 4,
        supportsStimulusImage: true,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, STIMULUS_IMAGE_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "Important: BackendActivityMapper currently routes 'sorting' to ObjectRecognitionActivity (ChoiceSelectionEngine) using options[], not a separate drag-and-drop bucket engine.",
        ],
    },

    sequencing: {
        activityType: "sequencing",
        label: "Sequential Tap",
        layoutFamily: "sequential_tap",
        androidEngine: "SequentialTapEngine",
        androidActivityModel: "TapInSequenceActivity",
        rendererKinds: ["SEQUENTIAL_TAP"],
        dynamicCollection: "items",
        collectionLabel: "Sequence Tiles",
        minItems: 2,
        maxItems: 6,
        supportsStimulusImage: false,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: true,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, INSTRUCTION_AUDIO_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "SequentialTapEngine renders items in a horizontal row. The child taps them in order of correctOrderRank (1, 2, 3...).",
            "Note: Android reads contentPayload.items[] (or sequence[] / options[]) with order/correctOrderRank.",
        ],
    },

    memory_flip: {
        activityType: "memory_flip",
        label: "Memory Flip Pairs",
        layoutFamily: "card_flip",
        androidEngine: "CardFlipEngine",
        androidActivityModel: "CardFlipMatchActivity",
        rendererKinds: ["CARD_FLIP"],
        dynamicCollection: "cards",
        collectionLabel: "Memory Cards",
        minItems: 2,
        maxItems: 8,
        supportsStimulusImage: false,
        supportsAudioPrompt: true,
        supportsScenarioContext: false,
        supportsSequenceRule: false,
        supportsTracingGuide: false,
        supportsOutlierExplanation: false,
        staticAssetSlots: [AUDIO_PROMPT_SLOT, INSTRUCTION_AUDIO_SLOT, BACKGROUND_SLOT],
        parityNotes: [
            "CardFlipEngine shuffles cards into a 2-column (2–4 cards) or 3-column (6+ cards) grid. Cards with matching pairId form a pair.",
            "Android reads contentPayload.cards[] (or pairs[] / items[]) with cardId/id and pairId.",
        ],
    },
};

export function getTemplateSpec(activityType: ArohanActivityType): ActivityTemplateSpec {
    return TEMPLATE_REGISTRY[activityType];
}
