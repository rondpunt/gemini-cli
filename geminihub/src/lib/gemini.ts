/**
 * Gemini API client wrapper.
 *
 * The user's API key lives in localStorage and is never sent to our backend
 * — calls go directly from the browser to https://generativelanguage.googleapis.com.
 */
import {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
  type Content,
  type Part,
  type SafetySetting,
  type GenerationConfig,
  type Tool,
} from '@google/generative-ai';
import type {
  ChatMessage,
  FocusMode,
  SafetyToggle,
  UserSettings,
  GroundingChunk,
} from '@/types';

const API_KEY_STORAGE_KEY = 'geminihub:api-key';

export function getApiKey(): string | null {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setApiKey(key: string | null): void {
  try {
    if (key) localStorage.setItem(API_KEY_STORAGE_KEY, key);
    else localStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function hasApiKey(): boolean {
  return !!getApiKey();
}

const FOCUS_PROMPTS: Record<FocusMode, string> = {
  chat: 'You are GeminiHub, a friendly and capable conversational AI. Be concise, accurate, and use Markdown for formatting when helpful.',
  research:
    'You are a meticulous research assistant. Cite sources when web search is available, distinguish facts from speculation, and structure long answers with clear headings and bullet points.',
  code: 'You are a senior software engineer. Prefer correct, idiomatic code with brief explanations. Use fenced code blocks with language hints. Point out edge cases and potential bugs.',
  creative:
    'You are a creative collaborator — playful, vivid, and rich in imagery. Generate evocative writing while still respecting the user’s intent and constraints.',
  translate:
    'You are an expert translator. Detect the source language, translate faithfully, and preserve tone and idioms. If the user asks for a specific language, translate to that.',
};

function buildSystemInstruction(
  settings: UserSettings,
  focus: FocusMode,
  spaceInstructions?: string,
): string {
  const parts = [FOCUS_PROMPTS[focus]];
  if (settings.systemPrompt.trim()) parts.push(settings.systemPrompt.trim());
  if (spaceInstructions?.trim()) parts.push(spaceInstructions.trim());
  return parts.join('\n\n');
}

function safetySettings(toggle: SafetyToggle): SafetySetting[] {
  const t = HarmBlockThreshold;
  return [
    {
      category: HarmCategory.HARM_CATEGORY_HARASSMENT,
      threshold: toggle.allowHarassment ? t.BLOCK_ONLY_HIGH : t.BLOCK_MEDIUM_AND_ABOVE,
    },
    {
      category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
      threshold: toggle.allowHateSpeech ? t.BLOCK_ONLY_HIGH : t.BLOCK_MEDIUM_AND_ABOVE,
    },
    {
      category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
      threshold: toggle.allowSexuallyExplicit
        ? t.BLOCK_ONLY_HIGH
        : t.BLOCK_MEDIUM_AND_ABOVE,
    },
    {
      category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
      threshold: toggle.allowDangerousContent
        ? t.BLOCK_ONLY_HIGH
        : t.BLOCK_MEDIUM_AND_ABOVE,
    },
  ];
}

function messageToParts(msg: ChatMessage): Part[] {
  const parts: Part[] = [];
  if (msg.content) parts.push({ text: msg.content });
  for (const att of msg.attachments ?? []) {
    if (att.data) {
      parts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.data,
        },
      });
    }
  }
  return parts.length > 0 ? parts : [{ text: '' }];
}

function historyFromMessages(messages: ChatMessage[]): Content[] {
  return messages
    .filter((m) => m.role === 'user' || m.role === 'model')
    .filter((m) => !m.error)
    .map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: messageToParts(m),
    }));
}

export interface StreamArgs {
  apiKey: string;
  settings: UserSettings;
  focus: FocusMode;
  spaceInstructions?: string;
  /** Existing conversation history (excluding the new user message). */
  history: ChatMessage[];
  /** The new user message to send. */
  userMessage: ChatMessage;
  signal?: AbortSignal;
  onDelta: (textDelta: string) => void;
  onGrounding?: (chunks: GroundingChunk[]) => void;
}

export interface StreamResult {
  fullText: string;
  groundingChunks: GroundingChunk[];
}

/**
 * Stream a Gemini completion. Resolves once the stream is exhausted.
 *
 * Implementation notes
 * - We honor `signal.aborted` by returning whatever has been streamed so far.
 *   The underlying SDK does not expose a true abort, so we simply stop reading.
 */
export async function streamChatCompletion(args: StreamArgs): Promise<StreamResult> {
  const {
    apiKey,
    settings,
    focus,
    spaceInstructions,
    history,
    userMessage,
    signal,
    onDelta,
    onGrounding,
  } = args;

  const ai = new GoogleGenerativeAI(apiKey);
  const generationConfig: GenerationConfig = {
    temperature: settings.temperature,
    topP: settings.topP,
    maxOutputTokens: settings.maxOutputTokens,
  };

  const tools: Tool[] | undefined = settings.webSearchEnabled
    ? // The SDK type doesn't include googleSearch yet; cast to satisfy TS.
      ([{ googleSearch: {} }] as unknown as Tool[])
    : undefined;

  const model = ai.getGenerativeModel({
    model: settings.model || 'gemini-2.5-pro',
    systemInstruction: buildSystemInstruction(settings, focus, spaceInstructions),
    safetySettings: safetySettings(settings.safety),
    generationConfig,
    tools,
  });

  const chat = model.startChat({
    history: historyFromMessages(history),
  });

  const stream = await chat.sendMessageStream(messageToParts(userMessage));

  let fullText = '';
  let groundingChunks: GroundingChunk[] = [];

  for await (const chunk of stream.stream) {
    if (signal?.aborted) break;
    const text = chunk.text();
    if (text) {
      fullText += text;
      onDelta(text);
    }
    const candidate = chunk.candidates?.[0];
    const grounding = (
      candidate as unknown as { groundingMetadata?: { groundingChunks?: unknown[] } }
    )?.groundingMetadata?.groundingChunks;
    if (Array.isArray(grounding) && grounding.length) {
      const mapped: GroundingChunk[] = [];
      for (const g of grounding) {
        const obj = g as {
          web?: { uri?: string; title?: string };
          snippet?: string;
        };
        if (!obj.web?.uri) continue;
        mapped.push({
          uri: obj.web.uri,
          title: obj.web.title,
          snippet: obj.snippet,
        });
      }
      if (mapped.length) {
        groundingChunks = mapped;
        onGrounding?.(groundingChunks);
      }
    }
  }

  return { fullText, groundingChunks };
}

export async function generateConversationTitle(
  apiKey: string,
  firstUserMessage: string,
  firstAssistantReply: string,
): Promise<string> {
  try {
    const ai = new GoogleGenerativeAI(apiKey);
    const model = ai.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 32,
      },
    });
    const prompt = `Summarize the following conversation as a short, descriptive title (max 5 words, no quotes, no punctuation at end):\n\nUser: ${firstUserMessage.slice(0, 600)}\n\nAssistant: ${firstAssistantReply.slice(0, 600)}\n\nTitle:`;
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim().replace(/^["'`]|["'`]$/g, '');
    return text.slice(0, 80) || 'New conversation';
  } catch {
    return firstUserMessage.slice(0, 60) || 'New conversation';
  }
}
