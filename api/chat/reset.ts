import { resetChatSession } from '../../services/geminiService';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let sessionId = '';
  if (req.body && typeof req.body === 'object' && 'sessionId' in req.body) {
    const val = (req.body as { sessionId?: unknown }).sessionId;
    if (typeof val === 'string') sessionId = val.trim();
  } else if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as { sessionId?: unknown };
      if (typeof parsed.sessionId === 'string') sessionId = parsed.sessionId.trim();
    } catch {
      // Ignore parse error
    }
  }

  if (sessionId) {
    resetChatSession(sessionId);
  }

  return res.status(200).json({ ok: true });
}
