import {
  GoogleGenerativeAI,
  HarmBlockThreshold,
  HarmCategory,
} from "@google/generative-ai";
import type { AppSettings } from "../types";
import { FOCUS_MODE_HINTS } from "../types";
import type { ChatMessage, ChatPart } from "../types";

const MODEL_ID = "gemini-2.5-pro";

/** Gemini API Content format for history */
function toGeminiContent(messages: ChatMessage[]) {
  return messages.map((m) => ({
    role: m.role === "user" ? ("user" as const) : ("model" as const),
    parts: m.parts.map((p) => {
      if (p.inlineData) {
        return {
          inlineData: {
            mimeType: p.inlineData.mimeType,
            data: p.inlineData.data,
          },
        };
      }
      return { text: p.text ?? "" };
    }),
  }));
}

function buildSystemInstruction(
  settings: AppSettings,
  spaceInstructions: string | null,
): string {
  const focus = FOCUS_MODE_HINTS[settings.focusMode];
  const parts = [
    settings.systemPrompt.trim(),
    `Focus mode (${settings.focusMode}): ${focus}`,
    spaceInstructions?.trim()
      ? `Workspace instructions:\n${spaceInstructions.trim()}`
      : null,
  ].filter(Boolean);
  return parts.join("\n\n");
}

function generationConfig(settings: AppSettings) {
  return {
    temperature: settings.temperature,
    topP: settings.topP,
    topK: settings.topK,
    maxOutputTokens: settings.maxOutputTokens,
  };
}

function safetySettings(settings: AppSettings) {
  const h = settings.harm;
  return [
    {
      category: HarmCategory.HARM_CATEGORY_HARASSMENT,
      threshold: h.harassment as HarmBlockThreshold,
    },
    {
      category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
      threshold: h.hateSpeech as HarmBlockThreshold,
    },
    {
      category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
      threshold: h.sexuallyExplicit as HarmBlockThreshold,
    },
    {
      category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
      threshold: h.dangerousContent as HarmBlockThreshold,
    },
  ];
}

/** Tools for Gemini 2.x native Google Search grounding */
function groundingTools(enabled: boolean): unknown[] | undefined {
  if (!enabled) return undefined;
  return [{ googleSearch: {} } as Record<string, unknown>];
}

export async function* streamGeminiReply(params: {
  apiKey: string;
  settings: AppSettings;
  spaceInstructions: string | null;
  history: ChatMessage[];
  localParts: ChatPart[];
}): AsyncGenerator<string, void, unknown> {
  const { apiKey, settings, spaceInstructions, history, localParts } = params;
  const ai = new GoogleGenerativeAI(apiKey);
  const tools = groundingTools(settings.webSearchGrounding);

  const model = ai.getGenerativeModel({
    model: MODEL_ID,
    systemInstruction: buildSystemInstruction(settings, spaceInstructions),
    generationConfig: generationConfig(settings),
    safetySettings: safetySettings(settings),
    ...(tools ? { tools: tools as never } : {}),
  });

  const contents = [...toGeminiContent(history)];
  contents.push({
    role: "user",
    parts: localParts.map((p) =>
      p.inlineData
        ? {
            inlineData: {
              mimeType: p.inlineData.mimeType,
              data: p.inlineData.data,
            },
          }
        : { text: p.text ?? "" },
    ),
  });

  const result = await model.generateContentStream({ contents });

  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) yield text;
  }
}

export { MODEL_ID };
