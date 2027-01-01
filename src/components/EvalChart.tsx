import React from 'react';
import { CLASSIFICATION_META, type AnalyzedMove } from '../types/chess';

interface EvalChartProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
  height?: number;
}

function cpToPlotY(cp: number, mate: number | null | undefined, height: number): number {
  const pad = 6;
  const usable = height - pad * 2;
  let norm = 0.5;
  if (mate !== null && mate !== undefined) {
    norm = mate === 0 ? (cp > 0 ? 1 : 0) : mate > 0 ? 0.96 : 0.04;
  } else {
    norm = 0.5 + Math.tanh(cp / 480) * 0.46;
  }
  return pad + (1 - norm) * usable;
}

export const EvalChart: React.FC<EvalChartProps> = ({ moves, currentPly, onSelectPly, height = 84 }) => {
  const width = 400;
  const totalPoints = moves.length + 1;

  const points = [
    { ply: 0, cp: 20, mate: null as number | null | undefined, classification: null as AnalyzedMove['classification'] | null },
    ...moves.map((m) => ({
      ply: m.ply,
      cp: m.evalAfterCp,
      mate: m.mateAfter,
      classification: m.classification,
    })),
  ];

  const getX = (ply: number) => (totalPoints <= 1 ? 0 : (ply / (totalPoints - 1)) * width);
  const midY = height / 2;

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.ply).toFixed(1)} ${cpToPlotY(pt.cp, pt.mate, height).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  const currentX = getX(Math.min(currentPly, points.length - 1));
  const currentPt = points[Math.min(currentPly, points.length - 1)];
  const currentY = currentPt ? cpToPlotY(currentPt.cp, currentPt.mate, height) : midY;

  const handlePointer = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ply = Math.round(ratio * (totalPoints - 1));
    onSelectPly(ply);
  };

  return (
    <div className="w-full rounded-md overflow-hidden bg-[#1a1917] border border-[#3b3935]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full block cursor-pointer"
        style={{ height }}
        onClick={handlePointer}
        onMouseMove={(e) => {
          if (e.buttons === 1) handlePointer(e);
        }}
        role="img"
        aria-label="Evaluation graph across the game"
      >
        {/* Black background already set via container; White advantage filled below curve */}
        <path d={areaPath} fill="#d9d5cc" fillOpacity="0.9" />

        {/* Center equality line */}
        <line x1="0" y1={midY} x2={width} y2={midY} stroke="#81b64c" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 3" />

        {/* Crisp evaluation stroke */}
        <path d={linePath} fill="none" stroke="#8c887f" strokeWidth="1.25" />

        {/* Key moment markers */}
        {points.map((pt) => {
          if (
            pt.classification !== 'blunder' &&
            pt.classification !== 'mistake' &&
            pt.classification !== 'miss' &&
            pt.classification !== 'brilliant'
          ) {
            return null;
          }
          const cx = getX(pt.ply);
          const cy = cpToPlotY(pt.cp, pt.mate, height);
          const color = CLASSIFICATION_META[pt.classification].color;
          return (
            <circle
              key={pt.ply}
              cx={cx}
              cy={cy}
              r={pt.ply === currentPly ? 4.2 : 3}
              fill={color}
              stroke="#1a1917"
              strokeWidth="1"
            />
          );
        })}

        {/* Active ply indicator */}
        <line x1={currentX} y1="0" x2={currentX} y2={height} stroke="#81b64c" strokeWidth="2" />
        <circle cx={currentX} cy={currentY} r="4" fill="#81b64c" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
    </div>
  );
};
