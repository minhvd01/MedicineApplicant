import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Type } from '@google/genai';
import {
  getGeminiClient,
  getConfiguredModel,
  resetChatSession,
  sendChatMessage,
  STANDARD_DISCLAIMER,
  SYSTEM_INSTRUCTION,
  type ClientHistoryTurn,
} from './services/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function parseMedicationsList(rawText: string): string[] {
  return rawText
    .split(/[\n,;]+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((item) => item.length > 0);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Multi-turn clinical pharmacist chat endpoint
  app.post('/api/chat', async (req, res) => {
    try {
      const sessionId =
        typeof req.body?.sessionId === 'string' && req.body.sessionId.trim()
          ? req.body.sessionId.trim()
          : '';
      const message =
        typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const history = Array.isArray(req.body?.history)
        ? (req.body.history as ClientHistoryTurn[])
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
      return res.json({
        sessionId,
        reply: result.reply,
        model: result.model,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi không xác định khi xử lý hội thoại.';
      console.error('Gemini chat error:', err);

      if (message.startsWith('MISSING_API_KEY:')) {
        return res.status(500).json({ error: message.replace('MISSING_API_KEY:', '').trim() });
      }
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        return res.status(403).json({
          error:
            'Khóa API Gemini không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra trong Settings > Secrets.',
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
  });

  // Reset multi-turn session context
  app.post('/api/chat/reset', (req, res) => {
    const sessionId =
      typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    if (sessionId) {
      resetChatSession(sessionId);
    }
    return res.json({ ok: true });
  });

  // Structured interaction analysis endpoint (preserved for compatibility)
  app.post('/api/analyze-interactions', async (req, res) => {
    try {
      const medicationsText =
        typeof req.body?.medicationsText === 'string' ? req.body.medicationsText : '';
      const patientContext =
        typeof req.body?.patientContext === 'string' ? req.body.patientContext.trim() : '';

      const parsedMeds = parseMedicationsList(medicationsText);
      if (parsedMeds.length < 2) {
        return res.status(400).json({
          error:
            'Vui lòng nhập ít nhất 2 loại thuốc để dược sĩ lâm sàng kiểm tra tương tác thuốc tiềm ẩn.',
        });
      }

      if (parsedMeds.length > 25) {
        return res.status(400).json({
          error: 'Vui lòng nhập tối đa 25 loại thuốc trong một lần phân tích để đảm bảo độ chính xác.',
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(500).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong phần Settings > Secrets.',
        });
      }

      const modelName = getConfiguredModel();

      const userPrompt = [
        'Hãy phân tích danh sách thuốc bệnh nhân đang sử dụng dưới đây và trình bày kết quả dưới dạng bảng tóm tắt kèm gạch đầu dòng rõ ràng:',
        '',
        'Danh sách thuốc nhập vào:',
        parsedMeds.map((med, idx) => `- ${idx + 1}. ${med}`).join('\n'),
        patientContext ? `\nThông tin lâm sàng bổ sung của bệnh nhân: ${patientContext}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: modelName,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recognizedMedications: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    inputName: { type: Type.STRING },
                    activeIngredient: { type: Type.STRING },
                    drugClass: { type: Type.STRING },
                  },
                  required: ['inputName', 'activeIngredient', 'drugClass'],
                },
              },
              overallSummary: { type: Type.STRING },
              interactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    drugA: { type: Type.STRING },
                    drugB: { type: Type.STRING },
                    severity: { type: Type.STRING, enum: ['Nghiêm trọng', 'Trung bình', 'Nhẹ'] },
                    mechanismCategory: {
                      type: Type.STRING,
                      enum: ['Dược động học', 'Dược lực học', 'Hỗn hợp'],
                    },
                    mechanismShort: { type: Type.STRING },
                    clinicalConsequence: { type: Type.STRING },
                    pharmacistRecommendation: { type: Type.STRING },
                    evidenceLevel: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'drugA',
                    'drugB',
                    'severity',
                    'mechanismCategory',
                    'mechanismShort',
                    'clinicalConsequence',
                    'pharmacistRecommendation',
                    'evidenceLevel',
                  ],
                },
              },
              bulletSummary: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              safeNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              unrecognizedEntries: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              medicalDisclaimer: { type: Type.STRING },
            },
            required: [
              'recognizedMedications',
              'overallSummary',
              'interactions',
              'bulletSummary',
              'safeNotes',
              'unrecognizedEntries',
              'medicalDisclaimer',
            ],
          },
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({
          error: 'Không nhận được phản hồi hợp lệ từ mô hình phân tích. Vui lòng thử lại.',
        });
      }

      const parsed = JSON.parse(rawJson);
      const disclaimer =
        typeof parsed.medicalDisclaimer === 'string' ? parsed.medicalDisclaimer.trim() : '';
      if (!disclaimer.includes(STANDARD_DISCLAIMER)) {
        parsed.medicalDisclaimer = disclaimer
          ? `${disclaimer}\n\n${STANDARD_DISCLAIMER}`
          : STANDARD_DISCLAIMER;
      }

      return res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi không xác định khi phân tích.';
      console.error('Gemini interaction analysis error:', err);
      return res.status(500).json({
        error: `Không thể hoàn tất phân tích tương tác thuốc: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PharmaCheck server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
