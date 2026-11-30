import { useMemo } from 'react';
import type { DrugInteraction, RecognizedMedication, SeverityLevel } from '../types/interaction';
import { getSeverityMeta } from './SeverityIndicator';

interface InteractionNetworkGraphProps {
  medications: RecognizedMedication[];
  interactions: DrugInteraction[];
  selectedInteractionId: string | null;
  onSelectInteraction: (id: string) => void;
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|ui)\b/gi, '')
    .trim();
}

function findNodeIndex(drugName: string, nodes: { label: string; inputName: string }[]): number {
  const target = normalizeName(drugName);
  const exactIdx = nodes.findIndex(
    (n) => normalizeName(n.label) === target || normalizeName(n.inputName) === target
  );
  if (exactIdx !== -1) return exactIdx;

  return nodes.findIndex((n) => {
    const a = normalizeName(n.label);
    const b = normalizeName(n.inputName);
    return (
      (a.length > 2 && target.includes(a)) ||
      (target.length > 2 && a.includes(target)) ||
      (b.length > 2 && target.includes(b))
    );
  });
}

function severityPriority(severity: SeverityLevel): number {
  if (severity === 'Nghiêm trọng') return 3;
  if (severity === 'Trung bình') return 2;
  return 1;
}

export function InteractionNetworkGraph({
  medications,
  interactions,
  selectedInteractionId,
  onSelectInteraction,
}: InteractionNetworkGraphProps) {
  const layout = useMemo(() => {
    const baseNodes = medications.map((m) => ({
      label: m.activeIngredient || m.inputName,
      inputName: m.inputName,
    }));

    // Ensure any drug mentioned in interactions also exists as a node
    for (const inter of interactions) {
      if (findNodeIndex(inter.drugA, baseNodes) === -1) {
        baseNodes.push({ label: inter.drugA, inputName: inter.drugA });
      }
      if (findNodeIndex(inter.drugB, baseNodes) === -1) {
        baseNodes.push({ label: inter.drugB, inputName: inter.drugB });
      }
    }

    const width = 640;
    const height = 270;
    const cx = width / 2;
    const cy = height / 2;
    const rx = Math.min(210, 110 + baseNodes.length * 16);
    const ry = 88;

    const positionedNodes = baseNodes.map((node, index) => {
      const angle = (index / Math.max(baseNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * rx;
      const y = cy + Math.sin(angle) * ry;
      return {
        ...node,
        index,
        x,
        y,
        highestSeverity: null as SeverityLevel | null,
      };
    });

    const edges = interactions
      .map((inter) => {
        const fromIdx = findNodeIndex(inter.drugA, positionedNodes);
        const toIdx = findNodeIndex(inter.drugB, positionedNodes);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return null;

        const fromNode = positionedNodes[fromIdx];
        const toNode = positionedNodes[toIdx];

        if (
          !fromNode.highestSeverity ||
          severityPriority(inter.severity) > severityPriority(fromNode.highestSeverity)
        ) {
          fromNode.highestSeverity = inter.severity;
        }
        if (
          !toNode.highestSeverity ||
          severityPriority(inter.severity) > severityPriority(toNode.highestSeverity)
        ) {
          toNode.highestSeverity = inter.severity;
        }

        return {
          interaction: inter,
          from: fromNode,
          to: toNode,
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);

    return { width, height, nodes: positionedNodes, edges };
  }, [medications, interactions]);

  if (layout.nodes.length < 2) {
    return null;
  }

  return (
    <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Sơ đồ mạng lưới tương tác thuốc
          </h3>
          <p className="text-xs text-slate-500">
            Nhấp vào đường nối giữa hai hoạt chất để xem chi tiết cơ chế bên dưới
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 text-rose-700 whitespace-nowrap">
            <span className="inline-block w-4 border-t-2 border-rose-600" aria-hidden="true" />
            <span>✖ Nghiêm trọng</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700 whitespace-nowrap">
            <span
              className="inline-block w-4 border-t-2 border-dashed border-amber-600"
              aria-hidden="true"
            />
            <span>▲ Trung bình</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-teal-700 whitespace-nowrap">
            <span
              className="inline-block w-4 border-t-2 border-dotted border-teal-600"
              aria-hidden="true"
            />
            <span>● Nhẹ</span>
          </span>
        </div>
      </div>

      <div className="relative bg-white p-2 sm:p-4">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full h-auto max-h-[280px] select-none"
          role="img"
          aria-label="Sơ đồ mạng lưới các cặp tương tác thuốc"
        >
          <defs>
            <pattern id="clinical-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width={layout.width} height={layout.height} fill="url(#clinical-grid)" />

          {/* Edges */}
          {layout.edges.map(({ interaction, from, to }) => {
            const meta = getSeverityMeta(interaction.severity);
            const isSelected = selectedInteractionId === interaction.id;
            const dashArray =
              interaction.severity === 'Trung bình'
                ? '6 4'
                : interaction.severity === 'Nhẹ'
                ? '2 4'
                : undefined;

            return (
              <g
                key={interaction.id}
                onClick={() => onSelectInteraction(interaction.id)}
                className="cursor-pointer group"
              >
                {/* Invisible wider hit target */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="transparent"
                  strokeWidth={14}
                />
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={meta.strokeHex}
                  strokeWidth={isSelected ? 3.5 : interaction.severity === 'Nghiêm trọng' ? 2.5 : 2}
                  strokeDasharray={dashArray}
                  strokeOpacity={isSelected ? 1 : 0.78}
                />
                {/* Midpoint glyph marker */}
                <g transform={`translate(${(from.x + to.x) / 2}, ${(from.y + to.y) / 2})`}>
                  <rect
                    x={-10}
                    y={-10}
                    width={20}
                    height={20}
                    rx={4}
                    fill="#FFFFFF"
                    stroke={meta.strokeHex}
                    strokeWidth={isSelected ? 2 : 1.25}
                  />
                  <text
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={700}
                    fill={meta.strokeHex}
                  >
                    {meta.glyph}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Nodes */}
          {layout.nodes.map((node) => {
            const meta = node.highestSeverity ? getSeverityMeta(node.highestSeverity) : null;
            const labelText =
              node.label.length > 18 ? `${node.label.slice(0, 16)}…` : node.label;
            const boxWidth = Math.max(96, Math.min(156, labelText.length * 7.2 + 24));

            return (
              <g key={node.label} transform={`translate(${node.x}, ${node.y})`}>
                <rect
                  x={-boxWidth / 2}
                  y={-16}
                  width={boxWidth}
                  height={32}
                  rx={6}
                  fill="#FFFFFF"
                  stroke={meta ? meta.strokeHex : '#CBD5E1'}
                  strokeWidth={meta ? 1.5 : 1}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={600}
                  fill="#0F172A"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {labelText}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
