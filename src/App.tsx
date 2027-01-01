import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol } from 'chess.js';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  FlipVertical2,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BoardThemeId,
  CoachExplanation,
  CoachSummary,
  EngineEvalResult,
  GameReviewReport,
  MoveClassification,
} from './types/chess';
import { SAMPLE_GAMES } from './data/sampleGames';
import { BOARD_THEMES, ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { EvalChart } from './components/EvalChart';
import { CoachPanel } from './components/CoachPanel';
import { MoveList } from './components/MoveList';
import { ReportSummary } from './components/ReportSummary';
import { ImportView } from './components/ImportModal';
import { KeyMomentsView } from './components/KeyMomentsView';
import { HistoryView } from './components/HistoryView';
import { playChessSound } from './utils/sounds';

type NavView = 'review' | 'import' | 'moments' | 'history';
type RightTab = 'moves' | 'report';

const HISTORY_STORAGE_KEY = 'caissa_review_history_v1';
const THEME_STORAGE_KEY = 'caissa_review_board_theme_v1';

function loadSavedHistory(): GameReviewReport[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GameReviewReport[];
    return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
  } catch {
    return [];
  }
}

function saveHistory(items: GameReviewReport[]) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 15)));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('review');
  const [rightTab, setRightTab] = useState<RightTab>('moves');
  const [moveListFilter, setMoveListFilter] = useState<MoveClassification | 'all' | 'key' | undefined>(undefined);

  // Saved games & active review report
  const [history, setHistory] = useState<GameReviewReport[]>(() => loadSavedHistory());
  const [report, setReport] = useState<GameReviewReport | null>(null);
  const [currentPly, setCurrentPly] = useState<number>(0);

  // Board preferences
  const [flipped, setFlipped] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showBestArrow, setShowBestArrow] = useState(true);
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as BoardThemeId | null;
      return saved && BOARD_THEMES[saved] ? saved : 'green';
    } catch {
      return 'green';
    }
  });
  const [isPlaying, setIsPlaying] = useState(false);

  // Analysis Worker state
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; lastMoveSan?: string }>({
    current: 0,
    total: 0,
  });
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Retry & exploration state
  const [retryMode, setRetryMode] = useState(false);
  const [retryStatus, setRetryStatus] = useState<'idle' | 'wrong' | 'solved'>('idle');
  const [retryFeedback, setRetryFeedback] = useState('');
  const [exploreFen, setExploreFen] = useState<string | null>(null);
  const [exploreLastMove, setExploreLastMove] = useState<{ from: string; to: string } | null>(null);
  const [exploreEval, setExploreEval] = useState<EngineEvalResult | null>(null);

  // AI Coach state (cached by gameId + ply)
  const [coachCache, setCoachCache] = useState<Record<string, CoachExplanation>>({});
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [summaryCache, setSummaryCache] = useState<Record<string, CoachSummary>>({});
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const resetExploreAndRetry = useCallback(() => {
    setRetryMode(false);
    setRetryStatus('idle');
    setRetryFeedback('');
    setExploreFen(null);
    setExploreLastMove(null);
    setExploreEval(null);
    setCoachError(null);
  }, []);

  const persistTheme = (t: BoardThemeId) => {
    setBoardTheme(t);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t);
    } catch {
      // ignore
    }
  };

  // Start Web Worker and load initial Opera Game review
  const startGameReview = useCallback(
    (params: {
      pgn: string;
      depth: number;
      title?: string;
      timeClass?: string;
      source: 'sample' | 'chesscom' | 'pgn';
      url?: string;
      initialPly?: number;
    }) => {
      if (!workerRef.current) return;
      const reqId = ++requestIdRef.current;
      setAnalyzing(true);
      setAnalysisError(null);
      setIsPlaying(false);
      resetExploreAndRetry();
      setProgress({ current: 0, total: 0 });
      setActiveView('review');
      setRightTab('moves');
      setMoveListFilter(undefined);

      workerRef.current.postMessage({
        type: 'review',
        requestId: reqId,
        pgn: params.pgn,
        depth: params.depth,
        options: {
          title: params.title,
          timeClass: params.timeClass,
          source: params.source,
          url: params.url,
        },
      });
    },
    [resetExploreAndRetry]
  );

  useEffect(() => {
    const worker = new Worker(new URL('./engine/reviewWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (msg.type === 'progress') {
        if (msg.requestId !== requestIdRef.current) return;
        setProgress({ current: msg.current, total: msg.total, lastMoveSan: msg.lastMoveSan });
      } else if (msg.type === 'reviewDone') {
        if (msg.requestId !== requestIdRef.current) return;
        const doneReport = msg.report as GameReviewReport;
        setReport(doneReport);
        setAnalyzing(false);
        // Start on a dramatic move if available, otherwise move 1
        const firstKey = doneReport.moves.find(
          (m) => m.classification === 'brilliant' || m.classification === 'blunder'
        );
        setCurrentPly(firstKey ? firstKey.ply : Math.min(1, doneReport.moves.length));
        setHistory((prev) => {
          const next = [doneReport, ...prev.filter((g) => g.pgn !== doneReport.pgn)].slice(0, 15);
          saveHistory(next);
          return next;
        });
      } else if (msg.type === 'evalDone') {
        if (msg.requestId !== requestIdRef.current) return;
        setExploreEval(msg.result as EngineEvalResult);
      } else if (msg.type === 'error') {
        if (msg.requestId !== requestIdRef.current) return;
        setAnalyzing(false);
        setAnalysisError(msg.error || 'Could not analyze game.');
      }
    };

    // Immediately review cached latest game or Paul Morphy's Opera Game
    const saved = loadSavedHistory();
    if (saved.length > 0) {
      setReport(saved[0]);
      setCurrentPly(Math.min(1, saved[0].moves.length));
    } else {
      const sample = SAMPLE_GAMES[0];
      const reqId = ++requestIdRef.current;
      setAnalyzing(true);
      worker.postMessage({
        type: 'review',
        requestId: reqId,
        pgn: sample.pgn,
        depth: 2,
        options: {
          title: sample.title,
          source: 'sample',
        },
      });
    }

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const currentMove = useMemo(() => {
    if (!report || currentPly <= 0) return null;
    return report.moves[currentPly - 1] || null;
  }, [report, currentPly]);

  // Trigger audio cues on manual ply navigation
  const jumpToPly = useCallback(
    (nextPly: number, silent = false) => {
      if (!report) return;
      const clamped = Math.max(0, Math.min(report.moves.length, nextPly));
      setCurrentPly(clamped);
      resetExploreAndRetry();

      if (!silent && clamped > 0) {
        const m = report.moves[clamped - 1];
        if (m.isCheckmate) playChessSound('checkmate', muted);
        else if (m.classification === 'brilliant') playChessSound('brilliant', muted);
        else if (m.isCheck) playChessSound('check', muted);
        else if (m.isCastle) playChessSound('castle', muted);
        else if (m.captured) playChessSound('capture', muted);
        else playChessSound('move', muted);
      }
    },
    [report, muted, resetExploreAndRetry]
  );

  // Autoplay loop
  useEffect(() => {
    if (!isPlaying || !report) return;
    if (currentPly >= report.moves.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      jumpToPly(currentPly + 1);
    }, 950);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentPly, report, jumpToPly]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (activeView !== 'review' || !report) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        jumpToPly(currentPly - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        jumpToPly(currentPly + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIsPlaying(false);
        jumpToPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIsPlaying(false);
        jumpToPly(report.moves.length);
      } else if (e.key.toLowerCase() === 'f') {
        setFlipped((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, report, currentPly, jumpToPly]);

  // Determine board display state (Normal Review vs Retry Mistake vs Free Exploration)
  const displayFen = useMemo(() => {
    if (exploreFen) return exploreFen;
    if (retryMode && currentMove && retryStatus !== 'solved') return currentMove.fenBefore;
    if (currentMove) return currentMove.fenAfter;
    return report?.startingFen || new Chess().fen();
  }, [exploreFen, retryMode, retryStatus, currentMove, report]);

  const displayLastMove = useMemo(() => {
    if (exploreFen) return exploreLastMove;
    if (retryMode && currentMove && retryStatus !== 'solved') {
      const prev = currentPly >= 2 ? report?.moves[currentPly - 2] : null;
      return prev ? { from: prev.from, to: prev.to } : null;
    }
    return currentMove ? { from: currentMove.from, to: currentMove.to } : null;
  }, [exploreFen, exploreLastMove, retryMode, retryStatus, currentMove, currentPly, report]);

  const displayClassification = useMemo(() => {
    if (exploreFen) return null;
    if (retryMode && retryStatus !== 'solved') return null;
    if (retryMode && retryStatus === 'solved') return 'best' as MoveClassification;
    return currentMove?.classification || null;
  }, [exploreFen, retryMode, retryStatus, currentMove]);

  const bestMoveArrow = useMemo(() => {
    if (exploreFen && exploreEval?.bestMoveFrom && exploreEval?.bestMoveTo) {
      return { from: exploreEval.bestMoveFrom, to: exploreEval.bestMoveTo };
    }
    if (retryMode && retryStatus !== 'solved') return null;
    if (
      currentMove &&
      currentMove.classification !== 'best' &&
      currentMove.classification !== 'book' &&
      currentMove.bestMoveFrom &&
      currentMove.bestMoveTo &&
      currentMove.bestMoveSan !== currentMove.san
    ) {
      return { from: currentMove.bestMoveFrom, to: currentMove.bestMoveTo };
    }
    return null;
  }, [exploreFen, exploreEval, retryMode, retryStatus, currentMove]);

  const activeEvalCp = exploreFen
    ? (exploreEval?.cp ?? currentMove?.evalAfterCp ?? 0)
    : retryMode && retryStatus !== 'solved' && currentMove
      ? currentMove.evalBeforeCp
      : (currentMove?.evalAfterCp ?? 20);

  const activeMate = exploreFen
    ? (exploreEval?.mate ?? null)
    : retryMode && retryStatus !== 'solved' && currentMove
      ? (currentMove.mateBefore ?? null)
      : (currentMove?.mateAfter ?? null);

  // Handle user dragging/clicking a piece on the board
  const handleAttemptMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    const sim = new Chess(displayFen);
    let played;
    try {
      played = sim.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!played) return false;

    if (retryMode && currentMove && retryStatus !== 'solved') {
      if (
        played.san === currentMove.bestMoveSan ||
        (played.from === currentMove.bestMoveFrom && played.to === currentMove.bestMoveTo)
      ) {
        setRetryStatus('solved');
        setRetryFeedback(
          `Great eye! ${currentMove.bestMoveSan} is the strongest move here, keeping control of the position.`
        );
        playChessSound('correct', muted);
        return true;
      } else {
        setRetryStatus('wrong');
        setRetryFeedback(
          `${played.san} isn't the top idea. Look for forcing checks, captures, or better piece activity.`
        );
        playChessSound('error', muted);
        return false;
      }
    }

    // Free exploration sideline
    const nextFen = sim.fen();
    setExploreFen(nextFen);
    setExploreLastMove({ from: played.from, to: played.to });
    playChessSound(played.captured ? 'capture' : sim.isCheck() ? 'check' : 'move', muted);

    if (workerRef.current) {
      const reqId = ++requestIdRef.current;
      workerRef.current.postMessage({
        type: 'eval',
        requestId: reqId,
        fen: nextFen,
        depth: 2,
      });
    }
    return true;
  };

  const handleToggleRetry = () => {
    if (!currentMove) return;
    if (retryMode) {
      setRetryMode(false);
      setRetryStatus('idle');
      setRetryFeedback('');
    } else {
      setExploreFen(null);
      setRetryMode(true);
      setRetryStatus('idle');
      setRetryFeedback(
        `In the game, ${currentMove.side === 'w' ? 'White' : 'Black'} played ${currentMove.san} (${currentMove.classification}). Can you find the stronger move?`
      );
    }
  };

  // Next Key Moment jump
  const nextKeyPly = useMemo(() => {
    if (!report) return null;
    const keySet = new Set(['brilliant', 'great', 'miss', 'mistake', 'blunder']);
    const after = report.moves.find((m) => m.ply > currentPly && keySet.has(m.classification));
    return after ? after.ply : null;
  }, [report, currentPly]);

  // AI Coach API calls
  const coachCacheKey = report && currentMove ? `${report.id}:${currentMove.ply}` : '';
  const currentAiExplanation = coachCacheKey ? coachCache[coachCacheKey] || null : null;

  const handleRequestAiExplanation = async () => {
    if (!report || !currentMove) return;
    setCoachLoading(true);
    setCoachError(null);
    const recentMoves = report.moves
      .slice(Math.max(0, currentMove.ply - 7), currentMove.ply)
      .map((m) => `${m.side === 'w' ? `${m.moveNumber}.` : ''}${m.san}`)
      .join(' ');

    try {
      const res = await fetch('/api/coach/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fen: currentMove.fenAfter,
          fenBefore: currentMove.fenBefore,
          moveSan: currentMove.san,
          playedBy: currentMove.side === 'w' ? 'White' : 'Black',
          moveNumber: currentMove.moveNumber,
          classification: currentMove.classification,
          evalBefore: `${(currentMove.evalBeforeCp / 100).toFixed(1)}`,
          evalAfter: `${(currentMove.evalAfterCp / 100).toFixed(1)}`,
          bestMoveSan: currentMove.bestMoveSan,
          pvSan: currentMove.pvSan,
          openingName: report.openingName,
          recentMoves,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachError(data.error || 'Could not reach the AI Coach.');
        return;
      }
      setCoachCache((prev) => ({ ...prev, [coachCacheKey]: data as CoachExplanation }));
    } catch {
      setCoachError('Network error while asking the coach.');
    } finally {
      setCoachLoading(false);
    }
  };

  const handleAskFollowUp = async (question: string): Promise<string | null> => {
    if (!report || !currentMove) return null;
    setCoachError(null);
    try {
      const res = await fetch('/api/coach/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fen: currentMove.fenAfter,
          fenBefore: currentMove.fenBefore,
          moveSan: currentMove.san,
          playedBy: currentMove.side === 'w' ? 'White' : 'Black',
          moveNumber: currentMove.moveNumber,
          classification: currentMove.classification,
          evalBefore: `${(currentMove.evalBeforeCp / 100).toFixed(1)}`,
          evalAfter: `${(currentMove.evalAfterCp / 100).toFixed(1)}`,
          bestMoveSan: currentMove.bestMoveSan,
          pvSan: currentMove.pvSan,
          openingName: report.openingName,
          question,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachError(data.error || 'Coach could not answer right now.');
        return null;
      }
      return data.explanation || null;
    } catch {
      setCoachError('Network error asking the coach.');
      return null;
    }
  };

  const handleGenerateSummary = async () => {
    if (!report) return;
    setSummaryLoading(true);
    setSummaryError(null);

    const keyMoments = report.moves
      .filter(
        (m) =>
          m.classification === 'brilliant' ||
          m.classification === 'great' ||
          m.classification === 'miss' ||
          m.classification === 'mistake' ||
          m.classification === 'blunder'
      )
      .slice(0, 8)
      .map((m) => ({
        moveNumber: m.moveNumber,
        side: m.side === 'w' ? 'White' : 'Black',
        san: m.san,
        classification: m.classification,
        evalSwing: `${(m.evalBeforeCp / 100).toFixed(1)} -> ${(m.evalAfterCp / 100).toFixed(1)}`,
        bestSan: m.bestMoveSan,
      }));

    try {
      const res = await fetch('/api/coach/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whiteName: report.whiteName,
          blackName: report.blackName,
          result: report.result,
          openingName: report.openingName,
          whiteAccuracy: report.whiteAccuracy,
          blackAccuracy: report.blackAccuracy,
          whiteCounts: report.whiteCounts,
          blackCounts: report.blackCounts,
          keyMoments,
          pgnSnippet: report.pgn.slice(0, 2000),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSummaryError(data.error || 'Could not generate report.');
        return;
      }
      setSummaryCache((prev) => ({ ...prev, [report.id]: data as CoachSummary }));
    } catch {
      setSummaryError('Network error generating the coach report.');
    } finally {
      setSummaryLoading(false);
    }
  };

  // Player strips (top & bottom of chessboard react to flipped state)
  const topPlayer = report
    ? flipped
      ? { name: report.whiteName, rating: report.whiteRating, acc: report.whiteAccuracy, color: 'w' as const }
      : { name: report.blackName, rating: report.blackRating, acc: report.blackAccuracy, color: 'b' as const }
    : null;

  const bottomPlayer = report
    ? flipped
      ? { name: report.blackName, rating: report.blackRating, acc: report.blackAccuracy, color: 'b' as const }
      : { name: report.whiteName, rating: report.whiteRating, acc: report.whiteAccuracy, color: 'w' as const }
    : null;

  const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#21201d] text-[#f3f2ef]">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="h-14 border-b border-[#34322e] bg-[#262522] px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0">
        <button
          type="button"
          onClick={() => setActiveView('review')}
          className="text-sm sm:text-base lg:text-lg font-extrabold tracking-tight text-[#f3f2ef] whitespace-nowrap shrink-0 cursor-pointer truncate max-w-[220px] sm:max-w-none"
        >
          RookSight: AI Chess Analysis
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {[
            { id: 'review' as NavView, label: 'Review' },
            { id: 'import' as NavView, label: 'Import' },
            { id: 'moments' as NavView, label: 'Key Moments' },
            { id: 'history' as NavView, label: 'History' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === item.id
                  ? 'text-[#f3f2ef] border-[#81b64c]'
                  : 'text-[#9e9b95] border-transparent hover:text-[#f3f2ef]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setActiveView('import')}
          className="px-4 py-1.5 rounded-md bg-[#81b64c] hover:bg-[#95c95e] text-[#1a1917] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Import Game
        </button>
      </header>

      {/* Mobile compact nav row */}
      <nav className="flex md:hidden items-center justify-around border-b border-[#34322e] bg-[#262522] text-xs font-medium">
        {[
          { id: 'review' as NavView, label: 'Review' },
          { id: 'import' as NavView, label: 'Import' },
          { id: 'moments' as NavView, label: 'Moments' },
          { id: 'history' as NavView, label: 'History' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
            className={`flex-1 py-2.5 border-b-2 transition-colors whitespace-nowrap ${
              activeView === item.id
                ? 'text-[#f3f2ef] border-[#81b64c]'
                : 'text-[#9e9b95] border-transparent'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 min-h-0">
        {activeView === 'import' && (
          <ImportView onStartReview={startGameReview} isAnalyzing={analyzing} />
        )}

        {activeView === 'moments' && (
          <KeyMomentsView
            report={report}
            onJumpToMove={(ply, startRetry) => {
              setActiveView('review');
              setRightTab('moves');
              jumpToPly(ply);
              if (startRetry && report && report.moves[ply - 1]) {
                const mv = report.moves[ply - 1];
                setRetryMode(true);
                setRetryStatus('idle');
                setRetryFeedback(
                  `In the game, ${mv.side === 'w' ? 'White' : 'Black'} played ${mv.san} (${mv.classification}). Find the stronger move.`
                );
              }
            }}
            onGoImport={() => setActiveView('import')}
          />
        )}

        {activeView === 'history' && (
          <HistoryView
            games={history}
            activeId={report?.id}
            onOpen={(saved) => {
              setReport(saved);
              setCurrentPly(Math.min(1, saved.moves.length));
              resetExploreAndRetry();
              setActiveView('review');
            }}
            onDelete={(id) => {
              setHistory((prev) => {
                const next = prev.filter((g) => g.id !== id);
                saveHistory(next);
                return next;
              });
            }}
            onGoImport={() => setActiveView('import')}
          />
        )}

        {activeView === 'review' && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 lg:py-5 lg:h-[calc(100vh-3.5rem)] flex flex-col">
            {/* Engine analysis progress strip */}
            {analyzing && (
              <div className="mb-3 rounded-lg bg-[#262522] border border-[#3b3935] px-4 py-2.5 flex items-center gap-4">
                <Loader2 className="w-4 h-4 text-[#81b64c] animate-spin shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[#f3f2ef]">
                      Analyzing game moves with chess engine
                      {progress.lastMoveSan ? ` · ${progress.lastMoveSan}` : ''}
                    </span>
                    <span className="font-mono tabular-nums text-[#81b64c] font-semibold">
                      {progress.total > 0 ? `${progress.current}/${progress.total} · ${progressPct}%` : 'Starting...'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#3c3a37] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#81b64c] transition-all duration-150"
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {analysisError && (
              <div className="mb-3 rounded-lg bg-[#ca3431]/15 border border-[#ca3431]/40 px-4 py-2.5 text-xs text-[#ffb4b0]">
                {analysisError}
              </div>
            )}

            {/* Studio 2-Column Workspace */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.18fr)_minmax(380px,490px)] gap-5 items-stretch">
              {/* Left Column: Eval Bar + Board + Player Strips + Transport Controls */}
              <div className="flex flex-col items-center justify-center min-h-0">
                <div className="w-full max-w-[660px] flex flex-col gap-2">
                  {/* Top Player Bar */}
                  {topPlayer && (
                    <div className="flex items-center justify-between px-1 pl-10">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-3.5 h-3.5 rounded-[3px] border border-[#5a5650] shrink-0 ${
                            topPlayer.color === 'w' ? 'bg-[#f0ede6]' : 'bg-[#1a1917]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#f3f2ef] truncate">
                          {topPlayer.name}
                        </span>
                        {topPlayer.rating && (
                          <span className="font-mono tabular-nums text-xs text-[#8b8882]">
                            ({topPlayer.rating})
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#b5b2ac] whitespace-nowrap shrink-0">
                        {topPlayer.acc.toFixed(1)}% accuracy
                      </span>
                    </div>
                  )}

                  {/* Eval Bar + Square Chessboard */}
                  <div className="flex items-stretch gap-2.5 w-full">
                    <div className="flex self-stretch">
                      <EvalBar cp={activeEvalCp} mate={activeMate} flipped={flipped} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <ChessBoard
                        fen={displayFen}
                        flipped={flipped}
                        theme={boardTheme}
                        lastMove={displayLastMove}
                        classification={displayClassification}
                        bestMoveArrow={bestMoveArrow}
                        showBestArrow={showBestArrow}
                        interactive={true}
                        onAttemptMove={handleAttemptMove}
                      />
                    </div>
                  </div>

                  {/* Bottom Player Bar */}
                  {bottomPlayer && (
                    <div className="flex items-center justify-between px-1 pl-10">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-3.5 h-3.5 rounded-[3px] border border-[#5a5650] shrink-0 ${
                            bottomPlayer.color === 'w' ? 'bg-[#f0ede6]' : 'bg-[#1a1917]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#f3f2ef] truncate">
                          {bottomPlayer.name}
                        </span>
                        {bottomPlayer.rating && (
                          <span className="font-mono tabular-nums text-xs text-[#8b8882]">
                            ({bottomPlayer.rating})
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#b5b2ac] whitespace-nowrap shrink-0">
                        {bottomPlayer.acc.toFixed(1)}% accuracy
                      </span>
                    </div>
                  )}

                  {/* Board Playback & Theme Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-9 pt-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          jumpToPly(0);
                        }}
                        disabled={!report || currentPly === 0}
                        className="p-2 rounded-md bg-[#2a2825] hover:bg-[#3c3a37] disabled:opacity-40 text-[#e5e2db] transition-colors cursor-pointer"
                        aria-label="First move"
                      >
                        <ChevronFirst className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          jumpToPly(currentPly - 1);
                        }}
                        disabled={!report || currentPly === 0}
                        className="p-2 rounded-md bg-[#2a2825] hover:bg-[#3c3a37] disabled:opacity-40 text-[#e5e2db] transition-colors cursor-pointer"
                        aria-label="Previous move"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        disabled={!report || report.moves.length === 0}
                        className="px-3 py-2 rounded-md bg-[#3c3a37] hover:bg-[#4e4b47] disabled:opacity-40 text-[#f3f2ef] transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                        aria-label={isPlaying ? 'Pause' : 'Auto-play'}
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isPlaying ? 'Pause' : 'Play'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          jumpToPly(currentPly + 1);
                        }}
                        disabled={!report || currentPly >= report.moves.length}
                        className="p-2 rounded-md bg-[#2a2825] hover:bg-[#3c3a37] disabled:opacity-40 text-[#e5e2db] transition-colors cursor-pointer"
                        aria-label="Next move"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          jumpToPly(report?.moves.length || 0);
                        }}
                        disabled={!report || currentPly >= report.moves.length}
                        className="p-2 rounded-md bg-[#2a2825] hover:bg-[#3c3a37] disabled:opacity-40 text-[#e5e2db] transition-colors cursor-pointer"
                        aria-label="Last move"
                      >
                        <ChevronLast className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={boardTheme}
                        onChange={(e) => persistTheme(e.target.value as BoardThemeId)}
                        aria-label="Board theme"
                        className="bg-[#2a2825] border border-[#3b3935] rounded-md px-2.5 py-1.5 text-xs text-[#d8d5ce] focus:outline-none focus:border-[#81b64c] cursor-pointer"
                      >
                        {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => (
                          <option key={id} value={id}>
                            {BOARD_THEMES[id].name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setFlipped((f) => !f)}
                        className="p-2 rounded-md bg-[#2a2825] hover:bg-[#3c3a37] text-[#d8d5ce] transition-colors cursor-pointer"
                        title="Flip board (F)"
                        aria-label="Flip board"
                      >
                        <FlipVertical2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="p-2 rounded-md bg-[#2a2825] hover:bg-[#3c3a37] text-[#d8d5ce] transition-colors cursor-pointer"
                        title={muted ? 'Unmute sounds' : 'Mute sounds'}
                        aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
                      >
                        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Unified Game Review Panel */}
              <aside className="rounded-lg bg-[#262522] border border-[#3b3935] flex flex-col min-h-[540px] lg:min-h-0 overflow-hidden">
                {/* Panel header & segmented tabs */}
                <div className="px-4 pt-3.5 pb-3 border-b border-[#3b3935] flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#f3f2ef] truncate">
                      {report ? report.title : 'Game Review'}
                    </h2>
                    {report && (
                      <div className="text-[11px] text-[#9e9b95] truncate">
                        {report.openingName}
                        {report.eco ? ` · ${report.eco}` : ''} · {report.result}
                      </div>
                    )}
                  </div>

                  <div className="inline-flex items-center p-0.5 rounded-md bg-[#1e1d1b] border border-[#3b3935] shrink-0">
                    <button
                      type="button"
                      onClick={() => setRightTab('moves')}
                      className={`px-3 py-1 rounded-[5px] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        rightTab === 'moves' ? 'bg-[#3c3a37] text-[#f3f2ef]' : 'text-[#9e9b95] hover:text-[#f3f2ef]'
                      }`}
                    >
                      Coach & Moves
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightTab('report')}
                      className={`px-3 py-1 rounded-[5px] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        rightTab === 'report' ? 'bg-[#3c3a37] text-[#f3f2ef]' : 'text-[#9e9b95] hover:text-[#f3f2ef]'
                      }`}
                    >
                      Report
                    </button>
                  </div>
                </div>

                {/* Panel Body */}
                {!report ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                    <Loader2 className="w-6 h-6 text-[#81b64c] animate-spin mb-3" />
                    <div className="text-sm font-semibold text-[#f3f2ef]">Preparing Game Review</div>
                    <p className="mt-1 text-xs text-[#9e9b95]">
                      Evaluating each move and calculating classifications...
                    </p>
                  </div>
                ) : rightTab === 'moves' ? (
                  <div className="flex-1 flex flex-col min-h-0 p-4 gap-3.5 overflow-hidden">
                    {/* Interactive Evaluation Graph */}
                    <div className="shrink-0">
                      <EvalChart
                        moves={report.moves}
                        currentPly={currentPly}
                        onSelectPly={(ply) => {
                          setIsPlaying(false);
                          jumpToPly(ply);
                        }}
                        height={72}
                      />
                    </div>

                    {/* Coach Panel */}
                    <div className="shrink-0">
                      <CoachPanel
                        currentMove={currentMove}
                        openingName={report.openingName}
                        aiExplanation={currentAiExplanation}
                        aiLoading={coachLoading}
                        aiError={coachError}
                        onRequestAiExplanation={() => void handleRequestAiExplanation()}
                        onAskFollowUp={handleAskFollowUp}
                        retryMode={retryMode}
                        retryStatus={retryStatus}
                        retryFeedback={retryFeedback}
                        onToggleRetry={handleToggleRetry}
                        showBestArrow={showBestArrow}
                        onToggleBestArrow={() => setShowBestArrow((s) => !s)}
                        onNextKeyMoment={nextKeyPly !== null ? () => jumpToPly(nextKeyPly) : undefined}
                        hasNextKeyMoment={nextKeyPly !== null}
                        isExploring={Boolean(exploreFen)}
                        explorationEval={
                          exploreEval
                            ? {
                                cp: exploreEval.cp,
                                mate: exploreEval.mate,
                                bestMoveSan: exploreEval.bestMoveSan,
                              }
                            : null
                        }
                        onExitExplore={() => {
                          setExploreFen(null);
                          setExploreLastMove(null);
                          setExploreEval(null);
                        }}
                      />
                    </div>

                    {/* Classified Move List with category filter */}
                    <div className="flex-1 min-h-0 border-t border-[#3b3935] pt-3 flex flex-col overflow-hidden">
                      <MoveList
                        moves={report.moves}
                        currentPly={currentPly}
                        onSelectPly={(ply) => {
                          setIsPlaying(false);
                          jumpToPly(ply);
                        }}
                        externalFilter={moveListFilter}
                        onClearExternalFilter={() => setMoveListFilter(undefined)}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 p-4 overflow-hidden">
                    <ReportSummary
                      report={report}
                      summary={summaryCache[report.id] || null}
                      summaryLoading={summaryLoading}
                      summaryError={summaryError}
                      onGenerateSummary={() => void handleGenerateSummary()}
                      onJumpToClassification={(cls) => {
                        setMoveListFilter(cls);
                        setRightTab('moves');
                        const match = report.moves.find((m) => m.classification === cls);
                        if (match) jumpToPly(match.ply);
                      }}
                    />
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
