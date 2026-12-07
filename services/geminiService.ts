import { GoogleGenAI, type Chat, type Content } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'models/gemini-3.5-flash-lite';

export const SYSTEM_INSTRUCTION =
  'Bạn là một Dược sĩ lâm sàng giàu kinh nghiệm tại Việt Nam. Nhiệm vụ của bạn là phân tích tương tác thuốc, phân loại rõ 3 mức độ (Nhẹ, Trung bình, Nghiêm trọng), giải thích cơ chế ngắn gọn bằng tiếng Việt dễ hiểu, đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu. Nếu người dùng hỏi nội dung không liên quan đến y dược, hãy lịch sự từ chối. Luôn kết thúc bằng dòng cảnh báo: Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';

export const STANDARD_DISCLAIMER =
  'Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';

export interface ClientHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface StoredChatSession {
  chat: Chat;
  model: string;
  updatedAt: number;
}

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const chatSessions = new Map<string, StoredChatSession>();

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getConfiguredModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (
    !configured ||
    configured === 'gemini-2.5-flash' ||
    configured === 'models/gemini-2.5-flash'
  ) {
    return DEFAULT_GEMINI_MODEL;
  }
  return configured;
}

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [id, session] of chatSessions.entries()) {
    if (now - session.updatedAt > SESSION_TTL_MS) {
      chatSessions.delete(id);
    }
  }
}

function toGenAiHistory(history?: ClientHistoryTurn[]): Content[] | undefined {
  if (!Array.isArray(history) || history.length === 0) return undefined;
  const cleaned = history
    .filter(
      (turn) =>
        (turn.role === 'user' || turn.role === 'model') &&
        typeof turn.text === 'string' &&
        turn.text.trim().length > 0
    )
    .slice(-20)
    .map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text.trim() }],
    }));

  return cleaned.length > 0 ? cleaned : undefined;
}

export function getOrCreateChatSession(
  ai: GoogleGenAI,
  sessionId: string,
  history?: ClientHistoryTurn[]
): Chat {
  pruneExpiredSessions();

  const configuredModel = getConfiguredModel();
  const existing = chatSessions.get(sessionId);
  if (existing && existing.model === configuredModel) {
    existing.updatedAt = Date.now();
    return existing.chat;
  }

  const chat = ai.chats.create({
    model: configuredModel,
    history: toGenAiHistory(history),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.2,
    },
  });

  chatSessions.set(sessionId, {
    chat,
    model: configuredModel,
    updatedAt: Date.now(),
  });

  return chat;
}

export function resetChatSession(sessionId: string): void {
  chatSessions.delete(sessionId);
}

export async function sendChatMessage(
  sessionId: string,
  userMessage: string,
  history?: ClientHistoryTurn[]
): Promise<{ reply: string; model: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'MISSING_API_KEY: Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong Settings > Secrets.'
    );
  }

  const chat = getOrCreateChatSession(ai, sessionId, history);
  const response = await chat.sendMessage({ message: userMessage });
  const rawText = (response.text ?? '').trim();

  if (!rawText) {
    throw new Error('EMPTY_RESPONSE: Không nhận được phản hồi từ Dược sĩ AI. Vui lòng thử lại.');
  }

  const reply = rawText.includes(STANDARD_DISCLAIMER)
    ? rawText
    : `${rawText}\n\n${STANDARD_DISCLAIMER}`;

  return {
    reply,
    model: getConfiguredModel(),
  };
}
