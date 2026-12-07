import { useMemo, useState } from 'react';
import { ShieldAlert, CheckCircle2, AlertTriangle, Stethoscope } from 'lucide-react';
import type { InteractionAnalysisResponse, SeverityLevel } from '../types/interaction';
import { FALLBACK_MEDICAL_DISCLAIMER } from '../data/clinicalPresets';
import { InteractionNetworkGraph } from './InteractionNetworkGraph';
import { SeverityIndicator, getSeverityMeta } from './SeverityIndicator';

interface InteractionResultsProps {
  data: InteractionAnalysisResponse;
}

type FilterOption = 'Tất cả' | SeverityLevel;

export function InteractionResults({ data }: InteractionResultsProps) {
  const [severityFilter, setSeverityFilter] = useState<FilterOption>('Tất cả');
  const [selectedInteractionId, setSelectedInteractionId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const severe = data.interactions.filter((i) => i.severity === 'Nghiêm trọng').length;
    const moderate = data.interactions.filter((i) => i.severity === 'Trung bình').length;
    const mild = data.interactions.filter((i) => i.severity === 'Nhẹ').length;
    return {
      totalMeds: data.recognizedMedications.length,
      totalInteractions: data.interactions.length,
      severe,
      moderate,
      mild,
    };
  }, [data]);

  const filteredInteractions = useMemo(() => {
    if (severityFilter === 'Tất cả') return data.interactions;
    return data.interactions.filter((item) => item.severity === severityFilter);
  }, [data.interactions, severityFilter]);

  const handleSelectFromGraph = (id: string) => {
    setSeverityFilter('Tất cả');
    setSelectedInteractionId(id);
    const el = document.getElementById(`interaction-item-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const disclaimerText =
    data.medicalDisclaimer && data.medicalDisclaimer.trim().length > 0
      ? data.medicalDisclaimer
      : FALLBACK_MEDICAL_DISCLAIMER;

  return (
    <div className="space-y-6">
      {/* 1. Quantitative Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Hoạt chất nhận diện</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {counts.totalMeds}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-rose-700">✖ Nghiêm trọng</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-rose-700">
            {counts.severe}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-amber-700">▲ Trung bình</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {counts.moderate}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-teal-700">● Nhẹ</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-teal-700">
            {counts.mild}
          </div>
        </div>
      </div>

      {/* 2. Clinical Pharmacist Assessment */}
      <section className="border border-slate-200 bg-white rounded-lg p-5">
        <div className="flex items-start gap-3">
          <Stethoscope className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              Nhận định tổng quan của Dược sĩ lâm sàng
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">{data.overallSummary}</p>
          </div>
        </div>

        {data.unrecognizedEntries && data.unrecognizedEntries.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex items-start gap-2.5 text-sm text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-medium">Mục chưa nhận diện rõ: </span>
              <span>{data.unrecognizedEntries.join(', ')}</span>
            </div>
          </div>
        )}
      </section>

      {/* 3. Recognized Medications Table */}
      {data.recognizedMedications.length > 0 && (
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-semibold text-slate-900">
              Chuẩn hóa hoạt chất trong đơn thuốc
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/40">
                  <th className="py-2.5 px-4 font-mono w-12">#</th>
                  <th className="py-2.5 px-4">Tên nhập vào</th>
                  <th className="py-2.5 px-4">Hoạt chất chuẩn (INN)</th>
                  <th className="py-2.5 px-4">Nhóm dược lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.recognizedMedications.map((med, idx) => (
                  <tr key={`${med.inputName}-${idx}`} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{med.inputName}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {med.activeIngredient}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{med.drugClass}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 4. Interactive Network Graph */}
      <InteractionNetworkGraph
        medications={data.recognizedMedications}
        interactions={data.interactions}
        selectedInteractionId={selectedInteractionId}
        onSelectInteraction={handleSelectFromGraph}
      />

      {/* 4b. Summary Table + Bullet Points */}
      {(data.interactions.length > 0 || (data.bulletSummary && data.bulletSummary.length > 0)) && (
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-semibold text-slate-900">
              Bảng tóm tắt tương tác thuốc &amp; Điểm nhấn lâm sàng
            </h3>
          </div>

          {data.interactions.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/40">
                    <th className="py-2.5 px-4">Cặp thuốc</th>
                    <th className="py-2.5 px-4 w-36">Mức độ</th>
                    <th className="py-2.5 px-4">Cơ chế ngắn gọn</th>
                    <th className="py-2.5 px-4">Xử trí / Thời điểm uống</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.interactions.map((item) => (
                    <tr
                      key={`summary-${item.id}`}
                      onClick={() => handleSelectFromGraph(item.id)}
                      className="hover:bg-slate-50/70 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {item.drugA} × {item.drugB}
                      </td>
                      <td className="py-2.5 px-4">
                        <SeverityIndicator severity={item.severity} compact />
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{item.mechanismShort}</td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {item.pharmacistRecommendation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.bulletSummary && data.bulletSummary.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/40">
              <h4 className="text-xs font-semibold text-slate-700 mb-2">
                Tóm tắt nhanh bằng gạch đầu dòng
              </h4>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {data.bulletSummary.map((point, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 5. Detailed Interactions List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            Chi tiết tương tác thuốc tiềm ẩn ({filteredInteractions.length})
          </h3>

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Lọc mức độ tương tác"
          >
            {(['Tất cả', 'Nghiêm trọng', 'Trung bình', 'Nhẹ'] as FilterOption[]).map((option) => {
              const isActive = severityFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSeverityFilter(option)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {data.interactions.length === 0 ? (
          <div className="border border-slate-200 bg-white rounded-lg p-6 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900">
                Không phát hiện tương tác thuốc bất lợi rõ rệt giữa các hoạt chất đã nhập
              </div>
              <p className="text-sm text-slate-600">
                Tuy nhiên, vẫn cần theo dõi đáp ứng điều trị, chức năng gan thận và các thuốc tự mua
                ngoài đơn của người bệnh.
              </p>
            </div>
          </div>
        ) : filteredInteractions.length === 0 ? (
          <div className="border border-slate-200 bg-white rounded-lg p-6 text-sm text-slate-600">
            Không có cặp tương tác nào thuộc mức độ{' '}
            <span className="font-semibold text-slate-900">{severityFilter}</span> trong đơn thuốc
            này.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInteractions.map((item) => {
              const meta = getSeverityMeta(item.severity);
              const isHighlighted = selectedInteractionId === item.id;

              return (
                <article
                  key={item.id}
                  id={`interaction-item-${item.id}`}
                  onClick={() => setSelectedInteractionId(item.id)}
                  className={`border rounded-lg bg-white transition-colors p-5 cursor-pointer ${
                    isHighlighted
                      ? 'border-blue-500 ring-1 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="space-y-1">
                      <h4 className="text-base font-semibold text-slate-900">
                        {item.drugA} <span className="text-slate-400 font-normal mx-1">×</span>{' '}
                        {item.drugB}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{item.mechanismCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span>Chứng cứ: {item.evidenceLevel}</span>
                      </div>
                    </div>

                    <div
                      className={`px-2.5 py-1 rounded border ${meta.surfaceClass} ${meta.borderClass}`}
                    >
                      <SeverityIndicator severity={item.severity} />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500">
                        Cơ chế dược lý
                      </div>
                      <p className="text-slate-800 leading-relaxed">{item.mechanismShort}</p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500">
                        Hệ quả lâm sàng
                      </div>
                      <p className="text-slate-800 leading-relaxed">{item.clinicalConsequence}</p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-blue-700">
                        Khuyến nghị của Dược sĩ
                      </div>
                      <p className="text-slate-800 leading-relaxed">
                        {item.pharmacistRecommendation}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 6. Safe Notes */}
      {data.safeNotes && data.safeNotes.length > 0 && (
        <section className="border border-slate-200 bg-white rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Ghi chú thực hành lâm sàng bổ sung
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
            {data.safeNotes.map((note, idx) => (
              <li key={idx} className="leading-relaxed">
                {note}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. Mandatory Medical Disclaimer at the very bottom of results */}
      <aside
        aria-label="Cảnh báo miễn trừ trách nhiệm y khoa"
        className="border border-amber-300 bg-amber-50/70 rounded-lg p-4 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-amber-950">
              Cảnh báo miễn trừ trách nhiệm y khoa
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-amber-900">
              {disclaimerText}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
