import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Plus,
  X,
  MessageSquarePlus,
  Loader2,
  ShieldAlert,
  Stethoscope,
  User,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { ClinicalCasePreset } from './types/interaction';
import {
  CLINICAL_CASE_PRESETS,
  FALLBACK_MEDICAL_DISCLAIMER,
  MECHANISM_REFERENCES,
} from './data/clinicalPresets';
import { MarkdownMessage } from './components/MarkdownMessage';
import { SeverityIndicator } from './components/SeverityIndicator';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  'Kiểm tra tương tác Warfarin + Aspirin',
  'Nên uống các thuốc này cách nhau bao lâu?',
  'Có thực phẩm nào cần kiêng không?',
];

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function formatCurrentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function createInitialGreeting(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: 'model',
    timestamp: formatCurrentTime(),
    text: [
      'Xin chào! Tôi là **Dược sĩ lâm sàng AI** đồng hành cùng bạn trong thực hành tra cứu tương tác thuốc.',
      '',
      'Bạn có thể nhập danh sách thuốc bệnh nhân đang sử dụng vào **bảng đơn thuốc bên trái**, chọn **gợi ý câu hỏi nhanh**, hoặc đặt câu hỏi trực tiếp ở ô bên dưới để tôi:',
      '- Phân tích tương tác thuốc và phân loại rõ 3 mức độ (**Nhẹ**, **Trung bình**, **Nghiêm trọng**).',
      '- Giải thích ngắn gọn cơ chế dược động học (ADME / CYP450) hoặc dược lực học.',
      '- Đề xuất thời điểm uống thuốc hợp lý nếu có tương tác hấp thu và ghi nhớ ngữ cảnh xuyên suốt phiên trò chuyện.',
      '',
      FALLBACK_MEDICAL_DISCLAIMER,
    ].join('\n'),
  };
}

function parseMedicationLines(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((item) => item.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((item) => item.length > 0);
}

export default function App() {
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createInitialGreeting()]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isReplying, setIsReplying] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Optional Regimen Builder Sidebar State
  const [medicationsText, setMedicationsText] = useState<string>(
    'Warfarin 5mg\nAspirin 81mg\nOmeprazole 20mg\nAmiodarone 200mg'
  );
  const [quickDrugInput, setQuickDrugInput] = useState<string>('');
  const [patientContext, setPatientContext] = useState<string>(
    'Nam, 68 tuổi, rung nhĩ mạn tính kèm tiền sử đau dạ dày'
  );

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);

  const parsedMedications = useMemo(
    () => parseMedicationLines(medicationsText),
    [medicationsText]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isReplying]);

  const sendMessageToPharmacist = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isReplying) return;

    setErrorMessage(null);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: formatCurrentTime(),
    };

    const historyForServer = messages
      .filter((m) => !m.id.startsWith('welcome-'))
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsReplying(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: trimmed,
          history: historyForServer,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Không thể nhận phản hồi từ Dược sĩ AI.');
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'model',
        text: payload.reply,
        timestamp: formatCurrentTime(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại.';
      setErrorMessage(msg);
    } finally {
      setIsReplying(false);
    }
  };

  const handleNewConversation = async () => {
    const oldSessionId = sessionId;
    const nextSessionId = createSessionId();

    setSessionId(nextSessionId);
    setMessages([createInitialGreeting()]);
    setChatInput('');
    setErrorMessage(null);

    try {
      await fetch('/api/chat/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: oldSessionId }),
      });
    } catch {
      // Ignore cleanup errors when resetting UI state
    }

    chatInputRef.current?.focus();
  };

  const handleAddQuickDrug = () => {
    const trimmed = quickDrugInput.trim();
    if (!trimmed) return;
    setMedicationsText((prev) => (prev.trim() ? `${prev.trim()}\n${trimmed}` : trimmed));
    setQuickDrugInput('');
  };

  const handleRemoveMedication = (indexToRemove: number) => {
    const nextList = parsedMedications.filter((_, idx) => idx !== indexToRemove);
    setMedicationsText(nextList.join('\n'));
  };

  const handleAnalyzeRegimenInChat = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (parsedMedications.length < 2) {
      setErrorMessage(
        'Vui lòng nhập ít nhất 2 loại thuốc bệnh nhân đang dùng để kiểm tra tương tác thuốc tiềm ẩn.'
      );
      return;
    }

    const promptLines = [
      'Hãy phân tích tương tác thuốc cho đơn thuốc sau và trình bày kết quả dưới dạng bảng tóm tắt kèm gạch đầu dòng rõ ràng (mức độ Nhẹ / Trung bình / Nghiêm trọng, cơ chế ngắn gọn và thời điểm uống thuốc hợp lý nếu có tương tác hấp thu):',
      parsedMedications.map((med, idx) => `${idx + 1}. ${med}`).join('\n'),
      patientContext.trim() ? `Thông tin bệnh nhân: ${patientContext.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    void sendMessageToPharmacist(promptLines);
  };

  const handleLoadPreset = (preset: ClinicalCasePreset) => {
    setMedicationsText(preset.medicationsText);
    setPatientContext(preset.patientContext);
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChatKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessageToPharmacist(chatInput);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#lookup"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            PharmaCheck
          </a>

          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#lookup"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Hỏi đáp AI
            </a>
            <a
              href="#cases"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Ca lâm sàng
            </a>
            <a
              href="#mechanisms"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Cơ chế ADME
            </a>
            <a
              href="#principles"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mức độ cảnh báo
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cuộc trò chuyện mới</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Main Clinical Chatbot Workspace */}
        <section id="lookup" className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {/* Header Intro & Preserved Student Identity */}
          <div className="mb-6 max-w-4xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Sinh viên thực hiện: Vũ Đắc Minh</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">MSSV: 26250023</span>
              <span aria-hidden="true">·</span>
              <span>Lớp 262501 / Khoa KHSK</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Trợ lý Dược sĩ lâm sàng AI — Hỏi đáp &amp; Cảnh báo Tương tác Thuốc
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Trao đổi đa lượt cùng Dược sĩ AI có ghi nhớ ngữ cảnh đơn thuốc: phân loại tương tác
              theo 3 mức độ, giải thích cơ chế ngắn gọn và gợi ý thời điểm uống thuốc hợp lý.
            </p>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch gap-6">
            {/* Left Column: Prescription Builder & Quick Cases */}
            <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4">
              <form
                onSubmit={handleAnalyzeRegimenInChat}
                className="border border-slate-200 bg-white rounded-lg p-5 space-y-4"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="medications-input"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Đơn thuốc bệnh nhân đang dùng
                  </label>
                  <p className="text-xs text-slate-500">
                    Soạn nhanh danh sách thuốc rồi gửi vào khung chat để bắt đầu phân tích.
                  </p>
                </div>

                {/* Quick single-drug add row */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={quickDrugInput}
                    onChange={(e) => setQuickDrugInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddQuickDrug();
                      }
                    }}
                    placeholder="Thêm nhanh (vd: Clopidogrel 75mg)"
                    aria-label="Thêm nhanh một loại thuốc"
                    className="flex-1 min-w-0 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={handleAddQuickDrug}
                    className="h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thêm</span>
                  </button>
                </div>

                <textarea
                  id="medications-input"
                  rows={4}
                  value={medicationsText}
                  onChange={(e) => setMedicationsText(e.target.value)}
                  placeholder={'Ví dụ:\nWarfarin 5mg\nAspirin 81mg\nOmeprazole 20mg\nAmiodarone 200mg'}
                  className="w-full p-3 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 leading-relaxed resize-y"
                />

                {parsedMedications.length > 0 && (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-36 overflow-y-auto bg-slate-50/50">
                    {parsedMedications.map((med, idx) => (
                      <div
                        key={`${med}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-slate-400 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-medium text-slate-800 truncate">{med}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMedication(idx)}
                          aria-label={`Xóa ${med}`}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="patient-context"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Thông tin bệnh nhân (tùy chọn)
                  </label>
                  <input
                    id="patient-context"
                    type="text"
                    value={patientContext}
                    onChange={(e) => setPatientContext(e.target.value)}
                    placeholder="Ví dụ: Nữ 65 tuổi, suy thận eGFR 40..."
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isReplying}
                  className="w-full min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Phân tích đơn thuốc trong Chat</span>
                </button>
              </form>

              {/* Quick Clinical Presets Selector */}
              <div className="border border-slate-200 bg-white rounded-lg p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700">
                  Nạp nhanh ca lâm sàng thực hành
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {CLINICAL_CASE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className="text-left px-3 py-2 rounded-md border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800 group-hover:text-blue-700 truncate">
                          {preset.title}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {preset.specialty}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            {/* Right Column: Multi-Turn Chatbot Window */}
            <div className="flex-1 min-w-0 flex flex-col border border-slate-200 bg-white rounded-lg overflow-hidden min-h-[620px] max-h-[780px]">
              {/* Chat Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-slate-900 truncate">
                      Phòng tư vấn Dược sĩ lâm sàng AI
                    </h2>
                    <p className="text-xs text-slate-500 truncate">
                      Hội thoại đa lượt · Ghi nhớ ngữ cảnh trong phiên hiện tại
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cuộc trò chuyện mới</span>
                </button>
              </div>

              {/* Chat Message Bubbles Area */}
              <div
                className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/40"
                aria-live="polite"
              >
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end items-end gap-2.5">
                        <div className="max-w-[85%] sm:max-w-[75%] space-y-1">
                          <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
                            <span>Sinh viên Dược</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{msg.timestamp}</span>
                          </div>
                          <div className="px-4 py-3 rounded-2xl rounded-br-xs bg-blue-600 text-white text-sm leading-relaxed whitespace-pre-wrap">
                            {msg.text}
                          </div>
                        </div>
                        <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                          <User className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex justify-start items-start gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0 mt-5">
                        <Stethoscope className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                      </div>
                      <div className="max-w-[92%] sm:max-w-[85%] space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-700">Dược sĩ lâm sàng AI</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        </div>
                        <div className="px-4 py-3.5 rounded-2xl rounded-tl-xs bg-white border border-slate-200 text-slate-800">
                          <MarkdownMessage content={msg.text} />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isReplying && (
                  <div className="flex justify-start items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                      <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" aria-hidden="true" />
                    </div>
                    <div className="px-4 py-2.5 rounded-2xl rounded-tl-xs bg-white border border-slate-200 text-xs sm:text-sm text-slate-600 flex items-center gap-2">
                      <span>Dược sĩ AI đang trả lời...</span>
                    </div>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="border border-rose-200 bg-rose-50 rounded-lg p-3.5 flex items-start gap-2.5 text-xs sm:text-sm"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-rose-800">{errorMessage}</div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Bottom Controls: Quick Prompts + Message Input */}
              <div className="border-t border-slate-200 bg-white p-3.5 sm:p-4 space-y-3 shrink-0">
                {/* 3 Quick Prompts */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    Gợi ý nhanh:
                  </span>
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isReplying}
                      onClick={() => void sendMessageToPharmacist(prompt)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Chat Input Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessageToPharmacist(chatInput);
                  }}
                  className="flex items-end gap-2"
                >
                  <textarea
                    ref={chatInputRef}
                    rows={2}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={handleChatKeyDown}
                    placeholder="Nhập câu hỏi về tương tác thuốc, cơ chế hoặc cách dùng thuốc... (Nhấn Enter để gửi, Shift+Enter xuống dòng)"
                    aria-label="Nhập câu hỏi cho Dược sĩ lâm sàng AI"
                    className="flex-1 min-w-0 p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 resize-none leading-relaxed"
                  />
                  <button
                    type="submit"
                    disabled={isReplying || !chatInput.trim()}
                    aria-label="Gửi tin nhắn"
                    className="h-[46px] px-4 sm:px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Gửi</span>
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Persistent Academic Medical Disclaimer */}
          <aside
            aria-label="Cảnh báo miễn trừ trách nhiệm y khoa"
            className="mt-6 border border-amber-300 bg-amber-50/70 rounded-lg p-4"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-amber-950">
                  Cảnh báo miễn trừ trách nhiệm y khoa
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-amber-900">
                  {FALLBACK_MEDICAL_DISCLAIMER}
                </p>
              </div>
            </div>
          </aside>
        </section>

        {/* Section 2: Clinical Case Studies for Pharmacy Students */}
        <section id="cases" className="border-t border-slate-200 bg-white py-12">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-bold text-slate-900">
                Ca lâm sàng mẫu dành cho sinh viên Dược
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Các đơn thuốc đa trị liệu (polypharmacy) thường gặp trên lâm sàng để thực hành nhận
                diện tương tác thuốc bất lợi.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CLINICAL_CASE_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4 bg-slate-50/40"
                >
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500">
                      <span>{preset.specialty}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{preset.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-semibold text-slate-700">Bệnh cảnh: </span>
                      {preset.patientContext}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-semibold text-slate-700">Mục tiêu học tập: </span>
                      {preset.learningObjective}
                    </p>
                    <div className="pt-1 text-xs font-mono text-slate-700">
                      {preset.medicationsText.split('\n').join(' · ')}
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
                    >
                      <span>Đưa vào bảng đơn thuốc</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Pharmacological Mechanisms Reference */}
        <section id="mechanisms" className="border-t border-slate-200 bg-slate-50 py-12">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-bold text-slate-900">
                Hệ thống phân loại cơ chế tương tác thuốc
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Tổng hợp ngắn gọn hai nhóm cơ chế cốt lõi trong môn Dược lý học và Dược lâm sàng.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {MECHANISM_REFERENCES.map((item) => (
                <div
                  key={item.code}
                  className="border border-slate-200 bg-white rounded-lg p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{item.group}</span>
                    <span className="font-mono text-slate-400">{item.code}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                  <div className="pt-2 text-xs text-slate-700">
                    <span className="font-semibold">Ví dụ kinh điển: </span>
                    <span className="font-mono">{item.examplePair}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Severity Grading Matrix */}
        <section id="principles" className="border-t border-slate-200 bg-white py-12">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-bold text-slate-900">
                Thang phân loại 3 mức độ nghiêm trọng
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Quy ước phân loại lâm sàng giúp sinh viên Dược ưu tiên thứ tự can thiệp khi duyệt
                đơn thuốc.
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-44">Mức độ</th>
                    <th className="py-3 px-4">Ý nghĩa lâm sàng</th>
                    <th className="py-3 px-4">Hướng xử trí của Dược sĩ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-3.5 px-4">
                      <SeverityIndicator severity="Nghiêm trọng" />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      Nguy cơ đe dọa tính mạng, xuất huyết nặng, loạn nhịp tim hoặc độc tính cơ quan
                      không hồi phục.
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      Tránh phối hợp / chống chỉ định. Hội chẩn bác sĩ để thay thế bằng hoạt chất
                      an toàn hơn.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4">
                      <SeverityIndicator severity="Trung bình" />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      Có thể làm thay đổi nồng độ thuốc hoặc tình trạng lâm sàng của bệnh nhân ở mức
                      đáng kể.
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      Giảm liều, giãn cách thời điểm uống thuốc (2–4 giờ) hoặc theo dõi sát chỉ số
                      cận lâm sàng.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4">
                      <SeverityIndicator severity="Nhẹ" />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      Tương tác nhẹ, ít gây hệ quả bất lợi rõ rệt ở phần lớn bệnh nhân dùng liều
                      chuẩn.
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      Tiếp tục phác đồ, ghi chú nhận biết cơ chế và tư vấn bệnh nhân theo dõi triệu
                      chứng nhẹ.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-6">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <span>PharmaCheck — Công cụ hỗ trợ học tập Dược lâm sàng cho sinh viên Dược</span>
          <span>Vũ Đắc Minh · MSSV: 26250023 · Lớp 262501 / Khoa KHSK</span>
        </div>
      </footer>
    </div>
  );
}
