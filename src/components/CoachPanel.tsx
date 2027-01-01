import React, { useState } from 'react';
import {
  ArrowRight,
  RotateCcw,
  Send,
  Lightbulb,
  Loader2,
  Eye,
  MessageSquare,
} from 'lucide-react';
import {
  CLASSIFICATION_META,
  type AnalyzedMove,
  type CoachExplanation,
} from '../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { formatEval } from '../engine/chessEngine';
import coachAvatarImg from '../assets/images/coach_avatar_1798801098006.jpg';

interface CoachPanelProps {
  currentMove: AnalyzedMove | null;
  openingName: string;
  aiExplanation: CoachExplanation | null;
  aiLoading: boolean;
  aiError: string | null;
  onRequestAiExplanation: () => void;
  onAskFollowUp: (question: string) => Promise<string | null>;
  retryMode: boolean;
  retryStatus: 'idle' | 'wrong' | 'solved';
  retryFeedback: string;
  onToggleRetry: () => void;
  onJumpToBestLineMove?: (sanMoves: string[], index: number) => void;
  showBestArrow: boolean;
  onToggleBestArrow: () => void;
  onNextKeyMoment?: () => void;
  hasNextKeyMoment?: boolean;
  explorationEval?: { cp: number; mate: number | null; bestMoveSan: string } | null;
  isExploring: boolean;
  onExitExplore: () => void;
}

export const CoachPanel: React.FC<CoachPanelProps> = ({
  currentMove,
  openingName,
  aiExplanation,
  aiLoading,
  aiError,
  onRequestAiExplanation,
  onAskFollowUp,
  retryMode,
  retryStatus,
  retryFeedback,
  onToggleRetry,
  showBestArrow,
  onToggleBestArrow,
  onNextKeyMoment,
  hasNextKeyMoment,
  explorationEval,
  isExploring,
  onExitExplore,
}) => {
  const [question, setQuestion] = useState('');
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [qaLoading, setQaLoading] = useState(false);

  const meta = currentMove ? CLASSIFICATION_META[currentMove.classification] : null;
  const canRetry =
    currentMove &&
    (currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'miss' ||
      currentMove.classification === 'blunder');

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || qaLoading) return;
    setQaLoading(true);
    setQuestion('');
    const answer = await onAskFollowUp(trimmed);
    setQaLoading(false);
    if (answer) {
      setQaHistory((prev) => [...prev.slice(-2), { q: trimmed, a: answer }]);
    }
  };

  if (isExploring) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3.5 p-4 rounded-lg bg-[#312e2b] border border-[#44413c]">
          <img
            src={coachAvatarImg}
            alt="Chess Coach"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border border-[#4a4742] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-[#f3f2ef]">Exploring a sideline</div>
            <p className="text-[13px] leading-relaxed text-[#b5b2ac] mt-1">
              {explorationEval
                ? `Current engine evaluation is ${formatEval(explorationEval.cp, explorationEval.mate)}. Strongest reply here looks like ${explorationEval.bestMoveSan || 'continuing actively'}.`
                : 'Make any legal move on the board to test ideas and compare lines.'}
            </p>
            <button
              type="button"
              onClick={onExitExplore}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#81b64c] hover:bg-[#95c95e] text-[#1a1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Return to Game
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {/* Coach portrait + move commentary bubble */}
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <img
            src={coachAvatarImg}
            alt="Grandmaster Coach"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-lg object-cover border border-[#4a4742] bg-[#262522]"
          />
        </div>

        <div className="relative flex-1 min-w-0 rounded-lg bg-[#312e2b] border border-[#43403b] p-3">
          {/* Speech card header */}
          {currentMove && meta ? (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <ClassificationBadge classification={currentMove.classification} size="sm" />
                  <span className="font-mono font-bold text-[15px] text-[#f3f2ef] tabular-nums">
                    {currentMove.moveNumber}
                    {currentMove.side === 'b' ? '...' : '.'} {currentMove.san}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#b5b2ac] whitespace-nowrap shrink-0">
                  {formatEval(currentMove.evalAfterCp, currentMove.mateAfter)}
                </span>
              </div>

              <div className="mt-2 text-[13.5px] leading-relaxed text-[#eceae5]">
                {retryMode ? (
                  <div>
                    <div className="font-semibold text-[#f3f2ef] flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-[#f7c631]" />
                      {retryStatus === 'solved'
                        ? 'You found the best move!'
                        : retryStatus === 'wrong'
                          ? 'Not quite — try another candidate'
                          : 'Find the stronger move on the board'}
                    </div>
                    <p className="mt-1 text-[13px] text-[#b5b2ac]">{retryFeedback}</p>
                  </div>
                ) : aiExplanation ? (
                  <>
                    <p>{aiExplanation.explanation}</p>
                    {aiExplanation.keyIdea && (
                      <div className="mt-2 text-xs text-[#b5b2ac]">
                        <span className="text-[#8b8882]">Key motif: </span>
                        <span className="text-[#f3f2ef] font-medium">{aiExplanation.keyIdea}</span>
                      </div>
                    )}
                    {aiExplanation.betterIdea && (
                      <div className="mt-1.5 text-xs text-[#b5b2ac]">
                        <span className="text-[#81b64c] font-medium">Better idea: </span>
                        {aiExplanation.betterIdea}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="font-medium text-[#f3f2ef]">{currentMove.coachHeadline}</p>
                    <p className="mt-1 text-[#c9c6c0]">{currentMove.coachBody}</p>
                  </>
                )}
              </div>
            </>
          ) : (
            <div>
              <div className="text-sm font-semibold text-[#f3f2ef]">Ready to review</div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#c9c6c0]">
                {openingName ? `${openingName}. ` : ''}
                Step through the moves using the arrows or click any move in the list to inspect its rating, evaluation swing, and coaching feedback.
              </p>
            </div>
          )}

          {aiError && (
            <p className="mt-2 text-xs text-[#ff8b80]">{aiError}</p>
          )}
        </div>
      </div>

      {/* Move metrics row */}
      {currentMove && (
        <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#3b3935] text-xs">
          <div>
            <div className="text-[#8b8882]">Eval Swing</div>
            <div className="font-mono tabular-nums text-[#f3f2ef] mt-0.5 font-medium">
              {formatEval(currentMove.evalBeforeCp, currentMove.mateBefore)} →{' '}
              {formatEval(currentMove.evalAfterCp, currentMove.mateAfter)}
            </div>
          </div>
          <div>
            <div className="text-[#8b8882]">Move Accuracy</div>
            <div className="font-mono tabular-nums text-[#f3f2ef] mt-0.5 font-medium">
              {currentMove.accuracy.toFixed(0)}%
            </div>
          </div>
          <div>
            <div className="text-[#8b8882]">Best Move</div>
            <div className="font-mono tabular-nums text-[#81b64c] mt-0.5 font-semibold">
              {currentMove.bestMoveSan || currentMove.san}
            </div>
          </div>
        </div>
      )}

      {/* Primary action bar for current move */}
      {currentMove && (
        <div className="flex flex-wrap items-center gap-2">
          {canRetry && (
            <button
              type="button"
              onClick={onToggleRetry}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                retryMode
                  ? 'bg-[#3c3a37] text-[#f3f2ef] hover:bg-[#4c4945]'
                  : 'bg-[#81b64c] text-[#1a1917] hover:bg-[#95c95e]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {retryMode ? 'Exit Retry' : 'Retry Move'}
            </button>
          )}

          <button
            type="button"
            onClick={onRequestAiExplanation}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-[#3c3a37] hover:bg-[#4c4945] text-[#f3f2ef] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MessageSquare className="w-3.5 h-3.5 text-[#81b64c]" />
            )}
            {aiLoading ? 'Coach Thinking...' : aiExplanation ? 'Refresh Coach' : 'Explain With Coach'}
          </button>

          <button
            type="button"
            onClick={onToggleBestArrow}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showBestArrow
                ? 'bg-[#81b64c]/20 text-[#9cd067] border border-[#81b64c]/40'
                : 'bg-[#312e2b] text-[#b5b2ac] hover:bg-[#3c3a37] border border-[#3b3935]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Best Arrow
          </button>

          {hasNextKeyMoment && onNextKeyMoment && (
            <button
              type="button"
              onClick={onNextKeyMoment}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs font-medium bg-[#312e2b] hover:bg-[#3c3a37] text-[#f3f2ef] border border-[#3b3935] transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto"
            >
              Next Key
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Recommended Engine Line (PV) */}
      {currentMove && currentMove.pvSan.length > 0 && !retryMode && (
        <div className="rounded-md bg-[#21201d] border border-[#3b3935] px-3 py-2.5">
          <div className="text-[11px] font-medium text-[#8b8882] mb-1.5">Engine Line</div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums text-[#d8d5ce]">
            {currentMove.pvSan.map((san, idx) => (
              <span
                key={`${san}-${idx}`}
                className={idx === 0 ? 'text-[#81b64c] font-semibold' : 'text-[#b5b2ac]'}
              >
                {san}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Ask Follow-Up Question */}
      {currentMove && (
        <div className="mt-1">
          {qaHistory.length > 0 && (
            <div className="flex flex-col gap-2 mb-2.5">
              {qaHistory.map((item, idx) => (
                <div key={idx} className="rounded-md bg-[#21201d] border border-[#3b3935] p-2.5 text-xs">
                  <div className="font-medium text-[#b5b2ac]">You: {item.q}</div>
                  <div className="mt-1 text-[#eceae5] leading-relaxed">{item.a}</div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAsk} className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask the coach about this position..."
              className="flex-1 min-w-0 bg-[#1e1d1b] border border-[#3b3935] focus:border-[#81b64c] focus:outline-none rounded-md px-3 py-2 text-xs text-[#f3f2ef] placeholder:text-[#7a7770]"
            />
            <button
              type="submit"
              disabled={qaLoading || !question.trim()}
              className="px-3 py-2 rounded-md bg-[#3c3a37] hover:bg-[#81b64c] hover:text-[#1a1917] disabled:opacity-45 text-[#f3f2ef] transition-colors shrink-0 cursor-pointer"
              aria-label="Ask coach"
            >
              {qaLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
