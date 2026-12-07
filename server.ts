import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const STANDARD_DISCLAIMER =
  'Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';

function getAiClient() {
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

function parseMedicationsList(rawText: string): string[] {
  return rawText
    .split(/[\n,;]+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((item) => item.length > 0);
}

const SYSTEM_INSTRUCTION =
  'Bạn là một Dược sĩ lâm sàng giàu kinh nghiệm tại Việt Nam. Nhiệm vụ của bạn là phân tích tương tác thuốc, phân loại rõ 3 mức độ (Nhẹ, Trung bình, Nghiêm trọng), giải thích cơ chế ngắn gọn bằng tiếng Việt dễ hiểu, đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu. Nếu người dùng hỏi nội dung không liên quan đến y dược, hãy lịch sự từ chối. Luôn kết thúc bằng dòng cảnh báo: Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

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

      const ai = getAiClient();
      if (!ai) {
        return res.status(500).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong phần Settings > Secrets.',
        });
      }

      const modelName = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

      const userPrompt = [
        'Hãy phân tích danh sách thuốc bệnh nhân đang sử dụng dưới đây và trình bày kết quả dưới dạng bảng tóm tắt kèm gạch đầu dòng rõ ràng (bao gồm: chuẩn hóa hoạt chất, bảng tóm tắt các cặp tương tác theo 3 mức độ Nhẹ/Trung bình/Nghiêm trọng, giải thích cơ chế ngắn gọn, đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu, và các gạch đầu dòng lưu ý chính):',
        '',
        'Danh sách thuốc nhập vào:',
        parsedMeds.map((med, idx) => `- ${idx + 1}. ${med}`).join('\n'),
        patientContext ? `\nThông tin lâm sàng bổ sung của bệnh nhân: ${patientContext}` : '',
        '',
        'Yêu cầu định dạng đầu ra JSON tương ứng để hiển thị thành bảng tóm tắt và danh sách gạch đầu dòng:',
        '- Trường "interactions": liệt kê đầy đủ từng cặp tương tác (sắp xếp Nghiêm trọng -> Trung bình -> Nhẹ) để dựng bảng tóm tắt.',
        '- Trường "bulletSummary": các ý gạch đầu dòng ngắn gọn, súc tích tóm tắt tương tác nổi bật và lịch/thời điểm uống thuốc hợp lý (ví dụ giãn cách mấy giờ nếu có tương tác hấp thu).',
        '- Trường "safeNotes": các gạch đầu dòng ghi chú thực hành lâm sàng bổ sung.',
        '- Trường "medicalDisclaimer": luôn kết thúc bằng đúng dòng cảnh báo: "Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ."',
        '- Nếu nội dung người dùng nhập không liên quan đến y dược, hãy lịch sự từ chối trong "overallSummary", để trống "interactions", và vẫn kết thúc bằng dòng cảnh báo trên.',
      ]
        .filter((line) => line !== undefined)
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
                description: 'Danh sách các thuốc được nhận diện và chuẩn hóa hoạt chất (INN).',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    inputName: { type: Type.STRING, description: 'Tên thuốc người dùng đã nhập.' },
                    activeIngredient: {
                      type: Type.STRING,
                      description: 'Tên hoạt chất chuẩn (INN).',
                    },
                    drugClass: {
                      type: Type.STRING,
                      description: 'Nhóm dược lý chính bằng tiếng Việt.',
                    },
                  },
                  required: ['inputName', 'activeIngredient', 'drugClass'],
                },
              },
              overallSummary: {
                type: Type.STRING,
                description:
                  'Nhận định tổng quan ngắn gọn của dược sĩ lâm sàng hoặc lời từ chối lịch sự nếu nội dung không liên quan đến y dược.',
              },
              interactions: {
                type: Type.ARRAY,
                description: 'Dữ liệu bảng tóm tắt các cặp tương tác thuốc phát hiện được.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING, description: 'Mã định danh ngắn cho cặp tương tác.' },
                    drugA: { type: Type.STRING, description: 'Tên hoạt chất thứ nhất.' },
                    drugB: { type: Type.STRING, description: 'Tên hoạt chất thứ hai.' },
                    severity: {
                      type: Type.STRING,
                      enum: ['Nghiêm trọng', 'Trung bình', 'Nhẹ'],
                      description: 'Phân loại mức độ nghiêm trọng.',
                    },
                    mechanismCategory: {
                      type: Type.STRING,
                      enum: ['Dược động học', 'Dược lực học', 'Hỗn hợp'],
                      description: 'Phân loại nhóm cơ chế tương tác.',
                    },
                    mechanismShort: {
                      type: Type.STRING,
                      description: 'Giải thích cơ chế dược lý ngắn gọn bằng tiếng Việt dễ hiểu.',
                    },
                    clinicalConsequence: {
                      type: Type.STRING,
                      description: 'Hệ quả lâm sàng có thể xảy ra trên bệnh nhân.',
                    },
                    pharmacistRecommendation: {
                      type: Type.STRING,
                      description:
                        'Hướng xử trí của dược sĩ lâm sàng và đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu.',
                    },
                    evidenceLevel: {
                      type: Type.STRING,
                      description: 'Mức độ chứng cứ y văn (ví dụ: Tốt, Trung bình, Khá).',
                    },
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
                description:
                  'Các gạch đầu dòng tóm tắt ngắn gọn kết quả phân tích và gợi ý thời điểm uống thuốc hợp lý.',
                items: { type: Type.STRING },
              },
              safeNotes: {
                type: Type.ARRAY,
                description:
                  'Các gạch đầu dòng ghi chú thực hành lâm sàng bổ sung hoặc các thuốc an toàn chưa ghi nhận tương tác đáng kể.',
                items: { type: Type.STRING },
              },
              unrecognizedEntries: {
                type: Type.ARRAY,
                description: 'Các mục nhập không phải là tên thuốc hợp lệ hoặc không rõ ràng.',
                items: { type: Type.STRING },
              },
              medicalDisclaimer: {
                type: Type.STRING,
                description:
                  'Luôn kết thúc bằng: Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật, không thay thế tư vấn của bác sĩ hoặc dược sĩ.',
              },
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
      const disclaimer = typeof parsed.medicalDisclaimer === 'string' ? parsed.medicalDisclaimer.trim() : '';
      if (!disclaimer.includes(STANDARD_DISCLAIMER)) {
        parsed.medicalDisclaimer = disclaimer
          ? `${disclaimer}\n\n${STANDARD_DISCLAIMER}`
          : STANDARD_DISCLAIMER;
      }

      return res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi không xác định khi phân tích.';
      console.error('Gemini interaction analysis error:', err);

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
