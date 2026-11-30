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

const STANDARD_DISCLAIMER =
  'Cảnh báo miễn trừ trách nhiệm y khoa: Kết quả phân tích từ hệ thống AI chỉ mang tính chất tham khảo, hỗ trợ học tập và nghiên cứu cho sinh viên ngành Dược. Thông tin này không thay thế chẩn đoán lâm sàng, quyết định kê đơn hoặc tư vấn chuyên môn trực tiếp từ bác sĩ điều trị và dược sĩ lâm sàng có chứng chỉ hành nghề. Luôn đối chiếu với Dược thư Quốc gia Việt Nam, tờ hướng dẫn sử dụng thuốc chính thức và tình trạng thực tế của bệnh nhân trước khi áp dụng.';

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

const SYSTEM_INSTRUCTION = `Bạn là một Dược sĩ lâm sàng giàu kinh nghiệm đang giảng dạy và hướng dẫn sinh viên Dược thực hành phân tích đơn thuốc.
Nhiệm vụ của bạn khi nhận danh sách thuốc bệnh nhân đang dùng:
1. Chuẩn hóa từng thuốc người dùng nhập sang tên hoạt chất chuẩn (INN - International Nonproprietary Name) và nhóm dược lý bằng tiếng Việt rõ ràng. Nếu người dùng nhập biệt dược phổ biến tại Việt Nam (ví dụ: Panadol, Augmentin, Plavix, Lipitor, Nexium, Glucophage, Concor, Coversyl, Lasix, Aldactone...), hãy xác định đúng hoạt chất.
2. Kiểm tra toàn diện tất cả các cặp tương tác thuốc tiềm ẩn (kể cả tương tác dược động học ADME như CYP450, P-gp, hấp thu qua chelat hóa/pH dạ dày, cạnh tranh gắn protein huyết tương, thải trừ qua thận; và tương tác dược lực học như hiệp đồng tăng độc tính, đối kháng, hội chứng serotonin, kéo dài khoảng QT, tăng kali máu, tăng nguy cơ xuất huyết...).
3. Phân loại mức độ nghiêm trọng CHÍNH XÁC theo 3 cấp độ:
   - "Nghiêm trọng": Chống chỉ định phối hợp hoặc nguy cơ đe dọa tính mạng / tổn thương cơ quan nặng, cần tránh phối hợp hoặc thay thế thuốc ngay.
   - "Trung bình": Cần thận trọng, theo dõi sát thông số lâm sàng/cận lâm sàng, chỉnh liều hoặc giãn cách thời điểm uống thuốc.
   - "Nhẹ": Tương tác mức độ thấp, ít ảnh hưởng đáng kể trên lâm sàng nhưng cần biết cơ chế để tư vấn.
4. Giải thích cơ chế tương tác ngắn gọn, súc tích, chuẩn thuật ngữ Dược lý học (nêu rõ enzym/thụ thể/con đường liên quan nếu có) để sinh viên Dược dễ nắm bắt và ghi nhớ.
5. Nêu hệ quả lâm sàng cụ thể và khuyến nghị xử trí thực tế của Dược sĩ lâm sàng (theo dõi xét nghiệm gì, giãn cách mấy giờ, hoặc gợi ý lựa chọn thay thế an toàn hơn).
6. Sắp xếp mảng "interactions" theo thứ tự ưu tiên mức độ: Nghiêm trọng trước, rồi Trung bình, rồi Nhẹ.
7. Nếu không có tương tác nào giữa các thuốc, trả về mảng interactions rỗng và giải thích rõ trong overallSummary và safeNotes.
8. Luôn điền trường medicalDisclaimer bằng cảnh báo miễn trừ trách nhiệm y khoa đầy đủ bằng tiếng Việt.`;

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

      const userPrompt = [
        'Danh sách các thuốc bệnh nhân đang sử dụng:',
        parsedMeds.map((med, idx) => `${idx + 1}. ${med}`).join('\n'),
        patientContext ? `\nThông tin lâm sàng bổ sung của bệnh nhân: ${patientContext}` : '',
        '\nHãy phân tích toàn bộ tương tác thuốc tiềm ẩn giữa các thuốc trên và trả về kết quả JSON đúng cấu trúc.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recognizedMedications: {
                type: Type.ARRAY,
                description: 'Danh sách các thuốc được nhận diện và chuẩn hóa hoạt chất.',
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
                  'Nhận định tổng quan ngắn gọn của dược sĩ lâm sàng về mức độ an toàn của đơn thuốc.',
              },
              interactions: {
                type: Type.ARRAY,
                description: 'Danh sách các cặp tương tác thuốc phát hiện được.',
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
                      description: 'Giải thích cơ chế dược lý ngắn gọn, chính xác (1-2 câu).',
                    },
                    clinicalConsequence: {
                      type: Type.STRING,
                      description: 'Hệ quả lâm sàng có thể xảy ra trên bệnh nhân.',
                    },
                    pharmacistRecommendation: {
                      type: Type.STRING,
                      description: 'Hướng xử trí và theo dõi của dược sĩ lâm sàng.',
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
              safeNotes: {
                type: Type.ARRAY,
                description:
                  'Ghi chú về các thuốc trong đơn hiện chưa ghi nhận tương tác đáng kể hoặc lưu ý dùng thuốc hợp lý.',
                items: { type: Type.STRING },
              },
              unrecognizedEntries: {
                type: Type.ARRAY,
                description: 'Các mục nhập không phải là tên thuốc hợp lệ hoặc không rõ ràng.',
                items: { type: Type.STRING },
              },
              medicalDisclaimer: {
                type: Type.STRING,
                description: 'Cảnh báo miễn trừ trách nhiệm y khoa bằng tiếng Việt.',
              },
            },
            required: [
              'recognizedMedications',
              'overallSummary',
              'interactions',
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
      if (!parsed.medicalDisclaimer || String(parsed.medicalDisclaimer).trim().length < 20) {
        parsed.medicalDisclaimer = STANDARD_DISCLAIMER;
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
