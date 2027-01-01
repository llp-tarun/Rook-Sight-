import React from 'react';
import { Loader2, BookOpen, TrendingUp, Target } from 'lucide-react';
import {
  CLASSIFICATION_META,
  CLASSIFICATION_ORDER,
  type CoachSummary,
  type GameReviewReport,
  type MoveClassification,
} from '../types/chess';
import { ClassificationBadge } from './ClassificationBadge';

interface ReportSummaryProps {
  report: GameReviewReport;
  summary: CoachSummary | null;
  summaryLoading: boolean;
  summaryError: string | null;
  onGenerateSummary: () => void;
  onJumpToClassification: (classification: MoveClassification) => void;
}

export const ReportSummary: React.FC<ReportSummaryProps> = ({
  report,
  summary,
  summaryLoading,
  summaryError,
  onGenerateSummary,
  onJumpToClassification,
}) => {
  return (
    <div className="flex flex-col gap-5 overflow-y-auto pr-1 h-full">
      {/* Players & Accuracy Scoreboard */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pb-4 border-b border-[#3b3935]">
        <div className="text-left min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-[2px] bg-[#f0ede6] border border-[#6e6b64] shrink-0" />
            <span className="text-sm font-semibold text-[#f3f2ef] truncate">{report.whiteName}</span>
          </div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-bold text-[#f3f2ef]">
            {report.whiteAccuracy.toFixed(1)}
            <span className="text-base text-[#8b8882] font-medium">%</span>
          </div>
          <div className="text-[11px] text-[#9e9b95] font-mono tabular-nums mt-0.5">
            Est. rating {report.whiteEstimatedRating}
          </div>
        </div>

        <div className="text-center px-2">
          <div className="font-mono tabular-nums text-xs font-bold text-[#b5b2ac]">{report.result}</div>
          <div className="text-[10px] text-[#7c7972] mt-1">Accuracy</div>
        </div>

        <div className="text-right min-w-0">
          <div className="flex items-center justify-end gap-2">
            <span className="text-sm font-semibold text-[#f3f2ef] truncate">{report.blackName}</span>
            <span className="w-3 h-3 rounded-[2px] bg-[#1e1d1b] border border-[#6e6b64] shrink-0" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-bold text-[#f3f2ef]">
            {report.blackAccuracy.toFixed(1)}
            <span className="text-base text-[#8b8882] font-medium">%</span>
          </div>
          <div className="text-[11px] text-[#9e9b95] font-mono tabular-nums mt-0.5">
            Est. rating {report.blackEstimatedRating}
          </div>
        </div>
      </div>

      {/* Classification breakdown table */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-[#d8d5ce]">Move Classifications</h3>
          <span className="text-[11px] text-[#8b8882]">Click a category to filter moves</span>
        </div>

        <div className="rounded-lg overflow-hidden border border-[#3b3935] bg-[#21201d]">
          {CLASSIFICATION_ORDER.map((cls, idx) => {
            const meta = CLASSIFICATION_META[cls];
            const wCount = report.whiteCounts[cls] || 0;
            const bCount = report.blackCounts[cls] || 0;
            const total = wCount + bCount;

            return (
              <button
                key={cls}
                type="button"
                disabled={total === 0}
                onClick={() => onJumpToClassification(cls)}
                className={`w-full grid grid-cols-[1fr_52px_52px] items-center px-3 py-2 text-xs transition-colors ${
                  idx !== CLASSIFICATION_ORDER.length - 1 ? 'border-b border-[#312e2b]' : ''
                } ${
                  total > 0
                    ? 'hover:bg-[#312e2b] cursor-pointer'
                    : 'opacity-45 cursor-default'
                }`}
              >
                <span className="flex items-center gap-2.5 text-left">
                  <ClassificationBadge classification={cls} size="sm" />
                  <span className="font-semibold" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                </span>

                <span className="font-mono tabular-nums text-center font-semibold text-[#f3f2ef]">
                  {wCount}
                </span>

                <span className="font-mono tabular-nums text-center font-semibold text-[#c9c6c0]">
                  {bCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Phase-by-phase accuracy */}
      <div>
        <h3 className="text-xs font-semibold text-[#d8d5ce] mb-2">Game Phase Accuracy</h3>
        <div className="grid grid-cols-3 gap-2">
          {(['opening', 'middlegame', 'endgame'] as const).map((phase) => {
            const w = report.whitePhaseAccuracy[phase];
            const b = report.blackPhaseAccuracy[phase];
            return (
              <div
                key={phase}
                className="rounded-md bg-[#21201d] border border-[#3b3935] p-2.5 text-center"
              >
                <div className="text-[11px] capitalize text-[#8b8882]">{phase}</div>
                <div className="mt-1.5 flex items-center justify-center gap-2 font-mono tabular-nums text-xs">
                  <span className="text-[#f3f2ef] font-semibold">{w !== null ? `${w.toFixed(0)}%` : '—'}</span>
                  <span className="text-[#5c5952]">/</span>
                  <span className="text-[#b5b2ac] font-semibold">{b !== null ? `${b.toFixed(0)}%` : '—'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Opening metadata */}
      <div className="flex items-center gap-2 text-xs text-[#b5b2ac] py-2 border-y border-[#3b3935]">
        <BookOpen className="w-3.5 h-3.5 text-[#d5a47d] shrink-0" />
        <span className="font-medium text-[#f3f2ef] truncate">{report.openingName}</span>
        {report.eco && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#9e9b95]">{report.eco}</span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-[#9e9b95] whitespace-nowrap">
          {report.moves.length} plies
        </span>
      </div>

      {/* AI Coach Post-Game Summary */}
      <div className="pb-2">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-semibold text-[#d8d5ce]">Coach Game Report</h3>
          <button
            type="button"
            onClick={onGenerateSummary}
            disabled={summaryLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#81b64c] hover:bg-[#95c95e] disabled:opacity-60 text-[#1a1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {summaryLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <TrendingUp className="w-3.5 h-3.5" />}
            {summaryLoading ? 'Writing Report...' : summary ? 'Regenerate' : 'Generate AI Report'}
          </button>
        </div>

        {summaryError && <p className="text-xs text-[#ff8b80] mb-2">{summaryError}</p>}

        {summary ? (
          <div className="rounded-lg bg-[#312e2b] border border-[#43403b] p-3.5 text-[13px] leading-relaxed flex flex-col gap-3">
            <div>
              <div className="font-semibold text-[#f3f2ef] text-sm">{summary.headline}</div>
              <p className="text-[#c9c6c0] mt-1">{summary.overview}</p>
            </div>
            <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#43403b] text-xs">
              <div>
                <span className="font-semibold text-[#f3f2ef]">{report.whiteName}: </span>
                <span className="text-[#c9c6c0]">{summary.whiteTakeaway}</span>
              </div>
              <div>
                <span className="font-semibold text-[#f3f2ef]">{report.blackName}: </span>
                <span className="text-[#c9c6c0]">{summary.blackTakeaway}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 pt-2 border-t border-[#43403b] text-xs text-[#d5e8c2]">
              <Target className="w-3.5 h-3.5 text-[#81b64c] shrink-0 mt-0.5" />
              <span>{summary.studyTip}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#8b8882] leading-relaxed">
            Generate a personalized coach breakdown summarizing the turning points, strengths for both players, and one concrete study drill.
          </p>
        )}
      </div>
    </div>
  );
};
