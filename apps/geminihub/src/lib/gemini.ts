import {
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
  type Content,
  type GenerateContentResponse,
  type PartUnion,
  type SafetySetting,
} from "@google/genai";

import {
  GEMINI_MODEL,
  buildFocusModeInstructions,
  defaultAppSettings,
} from "@/src/lib/defaults";
import type {
  AppSettings,
  ChatMessage,
  GroundingState,
  SafetyThreshold,
  SpaceRecord,
} from "@/src/types/chat";

export type AttachmentInput = {
  name: string;
  mimeType: string;
  base64: string;
};

type StreamParams = {
  apiKey: string;
  settings: AppSettings;
  space: SpaceRecord;
  history: ChatMessage[];
  attachments: AttachmentInput[];
  userMessage: string;
  onText: (partialText: string) => void | Promise<void>;
  onMetadata?: (metadata: { grounding?: GroundingState }) => void;
};

const thresholdMap: Record<SafetyThreshold, HarmBlockThreshold> = {
  BLOCK_NONE: HarmBlockThreshold.BLOCK_NONE,
  BLOCK_ONLY_HIGH: HarmBlockThreshold.BLOCK_ONLY_HIGH,
  BLOCK_MEDIUM_AND_ABOVE: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  BLOCK_LOW_AND_ABOVE: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
};

const safetySettings = (settings: AppSettings): SafetySetting[] => [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: thresholdMap[settings.safety.harassment],
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: thresholdMap[settings.safety.hateSpeech],
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: thresholdMap[settings.safety.dangerousContent],
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: thresholdMap[settings.safety.sexuallyExplicit],
  },
];

function buildSystemInstruction(settings: AppSettings, space: SpaceRecord) {
  return [
    "You are GeminiHub, an AI workspace assistant.",
    buildFocusModeInstructions(space.focusMode),
    settings.systemPrompt.trim(),
    space.instructions.trim(),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function buildHistory(history: ChatMessage[]): Content[] {
  return history.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
}

function buildParts(userMessage: string, attachments: AttachmentInput[]): PartUnion[] {
  return [
    { text: userMessage },
    ...attachments.map((attachment) => ({
      inlineData: {
        data: attachment.base64,
        mimeType: attachment.mimeType,
      },
    })),
  ];
}

function extractGrounding(
  response?: GenerateContentResponse,
): GroundingState | undefined {
  const metadata = response?.candidates?.[0]?.groundingMetadata;
  if (!metadata) {
    return undefined;
  }

  const queries = metadata.webSearchQueries ?? [];
  const sources =
    metadata.groundingChunks
      ?.map((chunk) => chunk.web)
      .filter((web): web is NonNullable<typeof web> => Boolean(web?.uri))
      .map((web) => ({
        title: web.title ?? web.uri ?? "Web result",
        uri: web.uri ?? "",
      }))
      .filter((source) => source.uri) ?? [];

  return {
    usedGoogleSearch: queries.length > 0 || sources.length > 0,
    queries,
    sources,
  };
}

export async function streamGeminiResponse({
  apiKey,
  settings,
  space,
  history,
  attachments,
  userMessage,
  onText,
  onMetadata,
}: StreamParams) {
  if (!apiKey.trim()) {
    throw new Error("Add your Gemini API key before sending a message.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const chat = ai.chats.create({
    model: GEMINI_MODEL,
    history: buildHistory(history),
    config: {
      systemInstruction:
        buildSystemInstruction(settings, space) ||
        defaultAppSettings.systemPrompt,
      temperature: settings.temperature,
      topP: settings.topP,
      safetySettings: safetySettings(settings),
      tools: settings.webSearch ? [{ googleSearch: {} }] : undefined,
    },
  });

  const stream = await chat.sendMessageStream({
    message: buildParts(userMessage, attachments),
  });

  let finalResponse: GenerateContentResponse | undefined;
  let partialText = "";
  for await (const chunk of stream) {
    finalResponse = chunk;
    partialText += chunk.text ?? "";
    await onText(partialText);
  }

  onMetadata?.({
    grounding: extractGrounding(finalResponse),
  });
}
