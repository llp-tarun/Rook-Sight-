import React from 'react';
import { Trash2, ChevronRight } from 'lucide-react';
import type { GameReviewReport } from '../types/chess';

interface HistoryViewProps {
  games: GameReviewReport[];
  activeId?: string;
  onOpen: (report: GameReviewReport) => void;
  onDelete: (id: string) => void;
  onGoImport: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  games,
  activeId,
  onOpen,
  onDelete,
  onGoImport,
}) => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-end justify-between gap-4 pb-6 border-b border-[#3b3935]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f3f2ef]">
            Reviewed Games
          </h1>
          <p className="mt-1.5 text-sm text-[#b5b2ac]">
            Reopen any game you have analyzed locally along with its move classifications and accuracy scores.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoImport}
          className="px-4 py-2 rounded-lg bg-[#81b64c] hover:bg-[#95c95e] text-[#1a1917] font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Import New Game
        </button>
      </div>

      {games.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-[#b5b2ac]">No reviewed games saved yet.</p>
          <button
            type="button"
            onClick={onGoImport}
            className="mt-4 px-4 py-2 rounded-lg bg-[#3c3a37] hover:bg-[#4c4945] text-[#f3f2ef] text-xs font-semibold cursor-pointer"
          >
            Import Your First Game
          </button>
        </div>
      ) : (
        <div className="mt-6 rounded-lg border border-[#3b3935] bg-[#262522] overflow-hidden">
          {games.map((g, idx) => {
            const isCurrent = g.id === activeId;
            return (
              <div
                key={g.id}
                className={`flex items-center justify-between gap-4 px-4 py-3.5 transition-colors ${
                  idx !== games.length - 1 ? 'border-b border-[#34322e]' : ''
                } ${isCurrent ? 'bg-[#312e2b]' : 'hover:bg-[#2c2a27]'}`}
              >
                <button
                  type="button"
                  onClick={() => onOpen(g)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#f3f2ef] truncate">
                      {g.whiteName} vs {g.blackName}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#8b8882]">{g.result}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#9e9b95] flex-wrap">
                    <span>{g.openingName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#f3f2ef]">
                      {g.whiteAccuracy.toFixed(1)}% / {g.blackAccuracy.toFixed(1)}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{g.moves.length} plies</span>
                    <span aria-hidden="true">·</span>
                    <span>{g.date}</span>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDelete(g.id)}
                    className="p-2 rounded-md text-[#8b8882] hover:text-[#ff8b80] hover:bg-[#3c3a37] transition-colors cursor-pointer"
                    aria-label={`Remove ${g.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpen(g)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-[#81b64c] hover:bg-[#3c3a37] transition-colors cursor-pointer"
                  >
                    Open
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
