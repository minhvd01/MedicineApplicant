import React from 'react';

interface MarkdownMessageProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Match **bold**, `code`, or *italic*
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(renderSeverityInline(text.slice(lastIndex, match.index), `t-${keyIdx++}`));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2);
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-slate-900">
          {renderSeverityInline(inner, `bi-${keyIdx}`)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 text-[12px] font-mono bg-slate-100 text-slate-800 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(renderSeverityInline(text.slice(lastIndex), `end-${keyIdx++}`));
  }

  return tokens;
}

function renderSeverityInline(text: string, keyPrefix: string): React.ReactNode {
  const severityRegex = /(Nghiêm trọng|Trung bình|Nhẹ)/g;
  const parts = text.split(severityRegex);
  if (parts.length === 1) return text;

  return (
    <React.Fragment key={keyPrefix}>
      {parts.map((part, idx) => {
        if (part === 'Nghiêm trọng') {
          return (
            <span key={idx} className="font-semibold text-rose-700">
              ✖ Nghiêm trọng
            </span>
          );
        }
        if (part === 'Trung bình') {
          return (
            <span key={idx} className="font-semibold text-amber-700">
              ▲ Trung bình
            </span>
          );
        }
        if (part === 'Nhẹ') {
          return (
            <span key={idx} className="font-semibold text-teal-700">
              ● Nhẹ
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-3 border-slate-200" />);
      i++;
      continue;
    }

    // Markdown Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2; // Skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-3 border border-slate-200 rounded-lg overflow-x-auto bg-white"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 font-semibold">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="py-2 px-3 whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/60 align-top">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="py-2 px-3 text-slate-700 leading-relaxed">
                      {renderInline(row[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'text-base font-bold text-slate-900 mt-3 mb-1.5'
          : level === 2
          ? 'text-sm font-bold text-slate-900 mt-3 mb-1.5'
          : 'text-sm font-semibold text-slate-900 mt-2.5 mb-1';
      blocks.push(
        <div key={`h-${i}`} className={cls}>
          {renderInline(text)}
        </div>
      );
      i++;
      continue;
    }

    // Unordered list (- or * or •)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5 list-disc pl-5 text-sm text-slate-700">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2.)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2 space-y-1.5 list-decimal pl-5 text-sm text-slate-700">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div
          key={`bq-${i}`}
          className="my-2 px-3.5 py-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs sm:text-sm text-amber-900 leading-relaxed"
        >
          {renderInline(quoteLines.join(' '))}
        </div>
      );
      continue;
    }

    // Disclaimer paragraph highlight
    if (trimmed.startsWith('Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật')) {
      blocks.push(
        <div
          key={`disc-${i}`}
          className="mt-3 px-3.5 py-2.5 rounded-lg border border-amber-300 bg-amber-50/80 text-xs text-amber-950 font-medium leading-relaxed"
        >
          {trimmed}
        </div>
      );
      i++;
      continue;
    }

    // Regular paragraph
    const paraLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|[-*•]\s+|\d+\.\s+|>\s?|---|\*\*\*)/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) &&
      !lines[i].trim().startsWith('Lưu ý: Thông tin chỉ mang tính chất tham khảo học thuật')
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    blocks.push(
      <p key={`p-${i}`} className="text-sm text-slate-800 leading-relaxed my-1.5">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}
