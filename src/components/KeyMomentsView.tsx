import React, { useMemo } from 'react';
import { RotateCcw, ArrowRight } from 'lucide-react';
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type GameReviewReport,
} from '../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { formatEval } from '../engine/chessEngine';

interface KeyMomentsViewProps {
  report: GameReviewReport | null;
  onJumpToMove: (ply: number, startRetry?: boolean) => void;
  onGoImport: () => void;
}

export const KeyMomentsView: React.FC<KeyMomentsViewProps> = ({
  report,
  onJumpToMove,
  onGoImport,
}) => {
  const keyMoves = useMemo(() => {
    if (!report) return [];
    return report.moves.filter(
      (m) =>
        m.classification === 'brilliant' ||
        m.classification === 'great' ||
        m.classification === 'miss' ||
        m.classification === 'mistake' ||
        m.classification === 'blunder'
    );
  }, [report]);

  if (!report) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-sm text-[#b5b2ac]">Load a game to inspect its turning points and critical moves.</p>
        <button
          type="button"
          onClick={onGoImport}
          className="mt-4 px-4 py-2 rounded-lg bg-[#81b64c] text-[#1a1917] font-semibold text-xs cursor-pointer"
        >
          Import Game
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#3b3935]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f3f2ef]">
            Key Moments
          </h1>
          <p className="mt-1.5 text-sm text-[#b5b2ac]">
            {report.whiteName} vs {report.blackName} · {report.openingName} · {keyMoves.length} critical moves flagged
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToMove(keyMoves[0]?.ply ?? 1)}
          className="px-4 py-2 rounded-lg bg-[#3c3a37] hover:bg-[#4c4945] text-[#f3f2ef] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open on Board
        </button>
      </div>

      {keyMoves.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#b5b2ac]">
          Remarkably clean game—no major blunders, mistakes, or sacrifices flagged.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {keyMoves.map((move: AnalyzedMove) => {
            const meta = CLASSIFICATION_META[move.classification];
            const isMistakeLike =
              move.classification === 'mistake' ||
              move.classification === 'miss' ||
              move.classification === 'blunder';

            return (
              <div
                key={move.ply}
                className="rounded-lg bg-[#262522] border border-[#3b3935] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClassificationBadge classification={move.classification} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums font-bold text-sm text-[#f3f2ef]">
                            {move.moveNumber}
                            {move.side === 'b' ? '...' : '.'} {move.san}
                          </span>
                          <span className="text-xs font-semibold" style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8b8882] font-mono tabular-nums">
                          {move.side === 'w' ? report.whiteName : report.blackName} ·{' '}
                          {formatEval(move.evalBeforeCp, move.mateBefore)} →{' '}
                          {formatEval(move.evalAfterCp, move.mateAfter)}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] capitalize text-[#8b8882] shrink-0">
                      {move.phase}
                    </span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#c9c6c0]">{move.coachBody}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#34322e]">
                  <span className="font-mono tabular-nums text-[11px] text-[#b5b2ac]">
                    Best:{' '}
                    <span className="text-[#81b64c] font-semibold">
                      {move.bestMoveSan || move.san}
                    </span>
                  </span>

                  <div className="flex items-center gap-2">
                    {isMistakeLike && (
                      <button
                        type="button"
                        onClick={() => onJumpToMove(move.ply, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#81b64c] hover:bg-[#95c95e] text-[#1a1917] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onJumpToMove(move.ply)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#3c3a37] hover:bg-[#4c4945] text-[#f3f2ef] transition-colors cursor-pointer"
                    >
                      Inspect
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
