import { useMemo, useState } from 'react';
import {
  Plus,
  X,
  RotateCcw,
  Loader2,
  ShieldAlert,
  BookOpen,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { InteractionAnalysisResponse, ClinicalCasePreset } from './types/interaction';
import {
  CLINICAL_CASE_PRESETS,
  FALLBACK_MEDICAL_DISCLAIMER,
  MECHANISM_REFERENCES,
} from './data/clinicalPresets';
import { InteractionResults } from './components/InteractionResults';
import { SeverityIndicator } from './components/SeverityIndicator';

function parseMedicationLines(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((item) => item.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((item) => item.length > 0);
}

export default function App() {
  const [medicationsText, setMedicationsText] = useState<string>(
    'Warfarin 5mg\nAspirin 81mg\nOmeprazole 20mg\nAmiodarone 200mg'
  );
  const [quickDrugInput, setQuickDrugInput] = useState<string>('');
  const [patientContext, setPatientContext] = useState<string>(
    'Nam, 68 tuổi, rung nhĩ mạn tính kèm tiền sử đau dạ dày'
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<InteractionAnalysisResponse | null>(null);

  const parsedMedications = useMemo(
    () => parseMedicationLines(medicationsText),
    [medicationsText]
  );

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

  const handleReset = () => {
    setMedicationsText('');
    setQuickDrugInput('');
    setPatientContext('');
    setAnalysisResult(null);
    setErrorMessage(null);
  };

  const handleLoadPreset = (preset: ClinicalCasePreset) => {
    setMedicationsText(preset.medicationsText);
    setPatientContext(preset.patientContext);
    setErrorMessage(null);
    setAnalysisResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);

    if (parsedMedications.length < 2) {
      setErrorMessage(
        'Vui lòng nhập ít nhất 2 loại thuốc bệnh nhân đang dùng để kiểm tra tương tác thuốc tiềm ẩn.'
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/analyze-interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicationsText,
          patientContext,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(
          payload?.error || 'Không thể phân tích tương tác thuốc. Vui lòng thử lại.'
        );
      }

      setAnalysisResult(payload as InteractionAnalysisResponse);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại.';
      setErrorMessage(msg);
    } finally {
      setIsAnalyzing(false);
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
              Tra cứu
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
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Làm mới đơn</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Main Clinical Workspace */}
        <section id="lookup" className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
          <div className="mb-6 max-w-3xl bg-[#c8bebe]">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Trợ lý tra cứu và cảnh báo tương tác thuốc lâm sàng
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Nhập danh sách thuốc bệnh nhân đang sử dụng để dược sĩ lâm sàng AI rà soát tương tác
              tiềm ẩn, phân loại mức độ nghiêm trọng và giải thích cơ chế dược lý ngắn gọn.
            </p>
          </div>

          <div className="flex flex-col lg:flex-row items-start gap-6">
            {/* Left Column: Regimen Input Panel */}
            <aside className="w-full lg:w-[420px] shrink-0 space-y-4">
              <form
                onSubmit={handleAnalyze}
                className="border border-slate-200 bg-white rounded-lg p-5 space-y-5"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="medications-input"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Danh sách các loại thuốc bệnh nhân đang dùng
                  </label>
                  <p className="text-xs text-slate-500">
                    Nhập mỗi thuốc một dòng hoặc cách nhau bằng dấu phẩy (có thể ghi kèm hàm lượng
                    hoặc biệt dược).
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
                    placeholder="Thêm nhanh 1 thuốc (vd: Clopidogrel 75mg)"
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

                {/* Primary Textarea Input */}
                <textarea
                  id="medications-input"
                  rows={6}
                  value={medicationsText}
                  onChange={(e) => setMedicationsText(e.target.value)}
                  placeholder={'Ví dụ:\nWarfarin 5mg\nAspirin 81mg\nOmeprazole 20mg\nAmiodarone 200mg'}
                  className="w-full p-3 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 leading-relaxed resize-y"
                />

                {/* Parsed Medication Preview List (No pills!) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Danh mục nhận diện tạm thời</span>
                    <span className="font-mono tabular-nums font-medium text-slate-700">
                      {parsedMedications.length} thuốc
                    </span>
                  </div>

                  {parsedMedications.length > 0 ? (
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-44 overflow-y-auto bg-slate-50/50">
                      {parsedMedications.map((med, idx) => (
                        <div
                          key={`${med}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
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
                  ) : (
                    <div className="border border-dashed border-slate-200 rounded-lg px-3 py-3 text-xs text-slate-400">
                      Chưa có thuốc nào trong danh sách.
                    </div>
                  )}
                </div>

                {/* Optional Clinical Context */}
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
                    placeholder="Ví dụ: Nữ 65 tuổi, suy thận eGFR 40 mL/phút..."
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                </div>

                {/* Primary CTA: Phân tích */}
                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="w-full min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Dược sĩ AI đang phân tích...</span>
                    </>
                  ) : (
                    <span>Phân tích</span>
                  )}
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

            {/* Right Column: Clinical Analysis Stage */}
            <div className="flex-1 min-w-0 w-full space-y-6">
              {errorMessage && (
                <div
                  role="alert"
                  className="border border-rose-200 bg-rose-50 rounded-lg p-4 flex items-start gap-3"
                >
                  <AlertCircle
                    className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-1 text-sm">
                    <div className="font-semibold text-rose-900">Không thể thực hiện phân tích</div>
                    <p className="text-rose-800">{errorMessage}</p>
                  </div>
                </div>
              )}

              {isAnalyzing && (
                <div className="border border-slate-200 bg-white rounded-lg p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <Loader2 className="w-5 h-5 text-blue-600 animate-spin" aria-hidden="true" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        Đang tra cứu tương tác dược động học & dược lực học...
                      </div>
                      <p className="text-xs text-slate-500">
                        Đang đối chiếu {parsedMedications.length} thuốc trong đơn và phân loại mức
                        độ nghiêm trọng.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3 pt-2">
                    <div className="h-16 bg-slate-100 rounded-md" />
                    <div className="h-28 bg-slate-100 rounded-md" />
                    <div className="h-28 bg-slate-100 rounded-md" />
                  </div>
                </div>
              )}

              {!isAnalyzing && analysisResult && <InteractionResults data={analysisResult} />}

              {!isAnalyzing && !analysisResult && (
                <div className="space-y-6">
                  <div className="border border-slate-200 bg-white rounded-lg p-6 space-y-5">
                    <div className="flex items-start gap-3">
                      <BookOpen
                        className="w-5 h-5 text-blue-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-1.5">
                        <h2 className="text-base font-semibold text-slate-900">
                          Quy trình phân tích của Dược sĩ lâm sàng AI
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          Nhấn nút <span className="font-semibold text-slate-900">Phân tích</span>{' '}
                          bên trái với danh sách mẫu sẵn có, hoặc nhập đơn thuốc của bệnh nhân để
                          nhận báo cáo chi tiết theo 3 bước:
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                      <div className="space-y-1.5">
                        <div className="text-xs font-mono text-slate-400">01</div>
                        <div className="text-sm font-semibold text-slate-900">
                          Chuẩn hóa hoạt chất (INN)
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Tự động quy đổi tên biệt dược hoặc liều dùng sang tên hoạt chất gốc và
                          nhóm dược lý.
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <div className="text-xs font-mono text-slate-400">02</div>
                        <div className="text-sm font-semibold text-slate-900">
                          Phân tầng mức độ rủi ro
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Phân loại rõ ràng theo 3 mức độ: Nghiêm trọng, Trung bình và Nhẹ kèm biểu
                          tượng phân biệt.
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <div className="text-xs font-mono text-slate-400">03</div>
                        <div className="text-sm font-semibold text-slate-900">
                          Cơ chế & Hướng xử trí
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Tóm tắt cơ chế CYP450/ADME hoặc dược lực học và gợi ý theo dõi lâm sàng
                          cho sinh viên Dược.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Always show disclaimer in clinical workspace as well */}
                  <aside
                    aria-label="Cảnh báo miễn trừ trách nhiệm y khoa"
                    className="border border-amber-300 bg-amber-50/70 rounded-lg p-4 sm:p-5"
                  >
                    <div className="flex items-start gap-3">
                      <ShieldAlert
                        className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-amber-950">
                          Cảnh báo miễn trừ trách nhiệm y khoa
                        </h3>
                        <p className="text-xs sm:text-sm leading-relaxed text-amber-900">
                          {FALLBACK_MEDICAL_DISCLAIMER}
                        </p>
                      </div>
                    </div>
                  </aside>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Clinical Case Studies for Pharmacy Students */}
        <section id="cases" className="border-t border-slate-200 bg-white py-12">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
            <div className="max-w-2xl bg-[#ffe9e9]">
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
                      <span>Đưa vào ô phân tích</span>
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
            <div className="max-w-2xl bg-[#fef0f0]">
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
            <div className="max-w-2xl bg-[#ef8c8c]">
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
          <span>Thông tin mang tính chất tham khảo học thuật, không thay thế chỉ định y khoa.</span>
        </div>
      </footer>
    </div>
  );
}
