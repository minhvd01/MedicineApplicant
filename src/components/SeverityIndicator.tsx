import type { SeverityLevel } from '../types/interaction';

interface SeverityIndicatorProps {
  severity: SeverityLevel;
  compact?: boolean;
}

export function getSeverityMeta(severity: SeverityLevel) {
  switch (severity) {
    case 'Nghiêm trọng':
      return {
        glyph: '✖',
        label: 'Nghiêm trọng',
        textClass: 'text-rose-700',
        surfaceClass: 'bg-rose-50',
        borderClass: 'border-rose-200',
        strokeHex: '#E11D48',
        description: 'Chống chỉ định hoặc nguy cơ cao, cần tránh phối hợp / can thiệp ngay.',
      };
    case 'Trung bình':
      return {
        glyph: '▲',
        label: 'Trung bình',
        textClass: 'text-amber-700',
        surfaceClass: 'bg-amber-50',
        borderClass: 'border-amber-200',
        strokeHex: '#D97706',
        description: 'Thận trọng, cần theo dõi lâm sàng, chỉnh liều hoặc giãn cách thời điểm dùng.',
      };
    case 'Nhẹ':
    default:
      return {
        glyph: '●',
        label: 'Nhẹ',
        textClass: 'text-teal-700',
        surfaceClass: 'bg-teal-50',
        borderClass: 'border-teal-200',
        strokeHex: '#0D9488',
        description: 'Ảnh hưởng lâm sàng hạn chế, theo dõi thông thường và tư vấn bệnh nhân.',
      };
  }
}

export function SeverityIndicator({ severity, compact = false }: SeverityIndicatorProps) {
  const meta = getSeverityMeta(severity);

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0 ${meta.textClass} ${
        compact ? 'text-xs' : 'text-sm'
      }`}
    >
      <span aria-hidden="true" className="font-mono text-[11px] leading-none">
        {meta.glyph}
      </span>
      <span>{meta.label}</span>
    </span>
  );
}
