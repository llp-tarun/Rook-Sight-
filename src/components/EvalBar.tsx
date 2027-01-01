import React from 'react';
import { formatEval } from '../engine/chessEngine';

interface EvalBarProps {
  cp: number;
  mate?: number | null;
  flipped: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({ cp, mate, flipped }) => {
  // Map cp to visual percentage of White's bar (5% to 95%, 0%/100% on mate)
  let whitePct = 50;
  if (mate !== null && mate !== undefined) {
    if (mate === 0) whitePct = cp > 0 ? 100 : 0;
    else whitePct = mate > 0 ? 96 : 4;
  } else {
    const tanh = Math.tanh(cp / 450);
    whitePct = Math.max(5, Math.min(95, 50 + tanh * 45));
  }

  const label = formatEval(cp, mate);
  const whiteWinning = mate !== null && mate !== undefined ? (mate === 0 ? cp > 0 : mate > 0) : cp >= 0;

  return (
    <div
      className="relative w-7 sm:w-8 h-full rounded-[4px] overflow-hidden bg-[#1e1d1b] border border-[#3b3935] select-none shrink-0"
      aria-label={`Position evaluation ${label}`}
      title={`Evaluation: ${label}`}
    >
      {/* White portion anchored bottom normally, or top when flipped */}
      <div
        className="absolute inset-x-0 bg-[#f0ede6] transition-transform duration-300 ease-out"
        style={{
          height: '100%',
          bottom: flipped ? 'auto' : 0,
          top: flipped ? 0 : 'auto',
          transformOrigin: flipped ? 'top' : 'bottom',
          transform: `scaleY(${whitePct / 100})`,
        }}
      />

      {/* Midline tick */}
      <div className="absolute inset-x-0 top-1/2 h-[1px] bg-[#81b64c]/45 pointer-events-none" />

      {/* Crisp numeric score label */}
      <span
        className={`absolute inset-x-0 text-center font-mono tabular-nums text-[10px] font-bold leading-none px-0.5 pointer-events-none ${
          whiteWinning
            ? flipped
              ? 'top-1.5 text-[#262421]'
              : 'bottom-1.5 text-[#262421]'
            : flipped
              ? 'bottom-1.5 text-[#f3f2ef]'
              : 'top-1.5 text-[#f3f2ef]'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
