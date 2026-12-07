import { sendChatMessage, type ClientHistoryTurn } from '../services/geminiService';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

function parseBody(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  return {};
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = parseBody(req.body);
    const sessionId =
      typeof body.sessionId === 'string' && body.sessionId.trim() ? body.sessionId.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const history = Array.isArray(body.history)
      ? (body.history as ClientHistoryTurn[])
      : undefined;

    if (!sessionId) {
      return res.status(400).json({ error: 'Thiếu mã phiên hội thoại (sessionId).' });
    }
    if (!message) {
      return res.status(400).json({ error: 'Vui lòng nhập câu hỏi hoặc danh sách thuốc.' });
    }
    if (message.length > 4000) {
      return res.status(400).json({
        error: 'Nội dung tin nhắn quá dài (tối đa 4000 ký tự). Vui lòng rút gọn lại.',
      });
    }

    const result = await sendChatMessage(sessionId, message, history);
    return res.status(200).json({
      sessionId,
      reply: result.reply,
      model: result.model,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Lỗi không xác định khi xử lý hội thoại.';
    console.error('Vercel /api/chat error:', err);

    if (message.startsWith('MISSING_API_KEY:')) {
      return res.status(500).json({ error: message.replace('MISSING_API_KEY:', '').trim() });
    }
    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      return res.status(403).json({
        error:
          'Khóa API Gemini không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra trong biến môi trường.',
      });
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      return res.status(429).json({
        error: 'Hệ thống đang đạt giới hạn lượt gọi API. Vui lòng thử lại sau ít phút.',
      });
    }

    return res.status(500).json({
      error: `Không thể nhận phản hồi từ Dược sĩ AI: ${message}`,
    });
  }
}
