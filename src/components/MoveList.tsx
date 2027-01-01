import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type MoveClassification,
} from '../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { formatEval } from '../engine/chessEngine';

interface MoveListProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
  externalFilter?: MoveClassification | 'all' | 'key';
  onClearExternalFilter?: () => void;
}

type FilterOption = 'all' | 'key' | MoveClassification;

const FILTER_BUTTONS: Array<{ id: FilterOption; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'key', label: 'Key' },
  { id: 'brilliant', label: 'Brilliant' },
  { id: 'great', label: 'Great' },
  { id: 'best', label: 'Best' },
  { id: 'good', label: 'Good' },
  { id: 'inaccuracy', label: 'Inaccuracy' },
  { id: 'mistake', label: 'Mistake' },
  { id: 'miss', label: 'Miss' },
  { id: 'blunder', label: 'Blunder' },
];

function matchesFilter(move: AnalyzedMove, filter: FilterOption): boolean {
  if (filter === 'all') return true;
  if (filter === 'key') {
    return (
      move.classification === 'brilliant' ||
      move.classification === 'great' ||
      move.classification === 'mistake' ||
      move.classification === 'miss' ||
      move.classification === 'blunder'
    );
  }
  return move.classification === filter;
}

export const MoveList: React.FC<MoveListProps> = ({
  moves,
  currentPly,
  onSelectPly,
  externalFilter,
  onClearExternalFilter,
}) => {
  const [internalFilter, setInternalFilter] = useState<FilterOption>('all');
  const activeFilter = externalFilter ?? internalFilter;
  const activeMoveRef = useRef<HTMLButtonElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const handleSelectFilter = (next: FilterOption) => {
    setInternalFilter(next);
    if (onClearExternalFilter && externalFilter !== undefined) {
      onClearExternalFilter();
    }
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeMoveRef.current;
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const offsetTop = activeRect.top - containerRect.top + container.scrollTop;
    const offsetBottom = offsetTop + activeRect.height;

    if (offsetTop < container.scrollTop) {
      container.scrollTop = offsetTop - 4;
    } else if (offsetBottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = offsetBottom - container.clientHeight + 4;
    }
  }, [currentPly]);

  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = { all: moves.length, key: 0 };
    for (const m of moves) {
      counts[m.classification] = (counts[m.classification] || 0) + 1;
      if (matchesFilter(m, 'key')) counts.key++;
    }
    return counts;
  }, [moves]);

  const visibleMoves = useMemo(
    () => moves.filter((m) => matchesFilter(m, activeFilter)),
    [moves, activeFilter]
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Interactive category filter controls */}
      <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-2 border-b border-[#3b3935] no-scrollbar shrink-0">
        {FILTER_BUTTONS.map((btn) => {
          const count = filterCounts[btn.id] || 0;
          if (btn.id !== 'all' && btn.id !== 'key' && count === 0) return null;
          const isActive = activeFilter === btn.id;
          const dotColor =
            btn.id !== 'all' && btn.id !== 'key'
              ? CLASSIFICATION_META[btn.id].color
              : undefined;

          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleSelectFilter(btn.id)}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#3c3a37] text-[#f3f2ef] border border-[#5a5650]'
                  : 'text-[#9e9b95] hover:text-[#f3f2ef] hover:bg-[#312e2b] border border-transparent'
              }`}
            >
              {dotColor && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: dotColor }}
                />
              )}
              <span>{btn.label}</span>
              <span className="font-mono tabular-nums text-[10px] text-[#7c7972]">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Horizontal inline wrapping move text */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto pr-1 min-h-0">
        {visibleMoves.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8b8882]">
            No moves rated <span className="text-[#f3f2ef] font-medium">{activeFilter}</span> in this game.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 leading-none pb-2">
            {visibleMoves.map((move) => {
              const meta = CLASSIFICATION_META[move.classification];
              const isActive = currentPly === move.ply;
              const showMoveNumber = activeFilter !== 'all' || move.side === 'w';
              const movePrefix = `${move.moveNumber}${move.side === 'b' ? '…' : '.'}`;

              return (
                <span key={move.ply} className="inline-flex items-center gap-1 whitespace-nowrap">
                  {showMoveNumber && (
                    <span className="font-mono tabular-nums text-[11px] text-[#8b8882] select-none ml-1 first:ml-0">
                      {movePrefix}
                    </span>
                  )}
                  <button
                    ref={isActive ? activeMoveRef : undefined}
                    type="button"
                    onClick={() => onSelectPly(move.ply)}
                    title={`${move.moveNumber}${move.side === 'b' ? '...' : '.'} ${move.san} — ${meta.label} (${formatEval(move.evalAfterCp, move.mateAfter)})${move.bestMoveSan !== move.san ? ` · Best: ${move.bestMoveSan}` : ''}`}
                    className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#45423c] ring-1 ring-[#81b64c]/80'
                        : 'hover:bg-[#36332f]'
                    }`}
                    style={
                      !isActive &&
                      (move.classification === 'brilliant' ||
                        move.classification === 'blunder' ||
                        move.classification === 'mistake' ||
                        move.classification === 'miss')
                        ? { backgroundColor: meta.bgTint }
                        : undefined
                    }
                  >
                    <ClassificationBadge classification={move.classification} size="xs" />
                    <span className="font-mono font-semibold text-[12px] text-[#f3f2ef]">
                      {move.san}
                    </span>
                    <span
                      className="text-[10px] font-semibold tracking-tight"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
