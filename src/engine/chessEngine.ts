import { Chess, type Move, type PieceSymbol, type Color } from 'chess.js';
import type {
  AnalyzedMove,
  EngineEvalResult,
  GameReviewReport,
  MoveClassification,
  PhaseAccuracy,
} from '../types/chess';
import { lookupOpening } from '../data/openingBook';

// Tapered PeSTO Piece Values (MG & EG)
const MG_VALUE: Record<PieceSymbol, number> = {
  p: 82,
  n: 337,
  b: 365,
  r: 477,
  q: 1025,
  k: 0,
};

const EG_VALUE: Record<PieceSymbol, number> = {
  p: 94,
  n: 281,
  b: 297,
  r: 512,
  q: 936,
  k: 0,
};

const PHASE_WEIGHT: Record<PieceSymbol, number> = {
  p: 0,
  n: 1,
  b: 1,
  r: 2,
  q: 4,
  k: 0,
};

// PeSTO Middlegame Piece-Square Tables (from White's perspective, index 0 = a8)
const MG_PST: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    98, 134, 61, 95, 68, 126, 34, -11,
    -6, 7, 26, 31, 65, 56, 25, -20,
    -14, 13, 6, 21, 23, 12, 17, -23,
    -27, -2, -5, 12, 17, 6, 10, -25,
    -26, -4, -4, -10, 3, 3, 33, -12,
    -35, -1, -20, -23, -15, 24, 38, -22,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -167, -89, -34, -49, 61, -97, -15, -107,
    -73, -41, 72, 36, 23, 62, 7, -17,
    -47, 60, 37, 65, 84, 129, 73, 44,
    -9, 17, 19, 53, 37, 69, 18, 22,
    -13, 4, 16, 13, 28, 19, 21, -8,
    -23, -9, 12, 10, 19, 17, 25, -16,
    -29, -53, -12, -3, -1, 18, -14, -19,
    -105, -21, -58, -33, -17, -28, -19, -23,
  ],
  b: [
    -29, 4, -82, -37, -25, -42, 7, -8,
    -26, 16, -18, -13, 30, 59, 18, -47,
    -16, 37, 43, 40, 35, 50, 37, -2,
    -4, 5, 19, 50, 37, 37, 7, -2,
    -6, 13, 13, 26, 34, 12, 10, 4,
    0, 15, 15, 15, 14, 27, 18, 10,
    4, 15, 16, 0, 7, 21, 33, 1,
    -33, -3, -14, -21, -13, -12, -39, -21,
  ],
  r: [
    32, 42, 32, 51, 63, 9, 31, 43,
    27, 32, 58, 62, 80, 67, 26, 44,
    -5, 19, 26, 36, 17, 45, 61, 16,
    -24, -11, 7, 26, 24, 35, -8, -20,
    -36, -26, -12, -1, 9, -7, 6, -23,
    -45, -25, -16, -17, 3, 0, -5, -33,
    -44, -16, -20, -9, -1, 11, -6, -71,
    -19, -13, 1, 17, 16, 7, -37, -26,
  ],
  q: [
    -28, 0, 29, 12, 59, 44, 43, 45,
    -24, -39, -5, 1, -16, 57, 28, 54,
    -13, -17, 7, 8, 29, 56, 47, 57,
    -27, -27, -16, -16, -1, 17, -2, 1,
    -9, -26, -9, -10, -2, -4, 3, -3,
    -14, 2, -11, -2, -5, 2, 14, 5,
    -35, -8, 11, 2, 8, 15, -3, 1,
    -1, -18, -9, 10, -15, -25, -31, -50,
  ],
  k: [
    -65, 23, 16, -15, -56, -34, 2, 13,
    29, -1, -20, -7, -8, -4, -38, -29,
    -9, 24, 2, -16, -20, 6, 22, -22,
    -17, -20, -12, -27, -30, -25, -14, -36,
    -49, -1, -27, -39, -46, -44, -33, -51,
    -14, -14, -22, -46, -44, -30, -15, -27,
    1, 7, -8, -64, -43, -16, 9, 8,
    -15, 36, 12, -54, 8, -28, 24, 14,
  ],
};

// PeSTO Endgame Piece-Square Tables
const EG_PST: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    178, 173, 158, 134, 147, 132, 165, 187,
    94, 100, 85, 67, 56, 53, 82, 84,
    32, 24, 13, 5, -2, 4, 17, 17,
    13, 9, -3, -7, -7, -8, 3, -1,
    4, 7, -6, 1, 0, -5, -1, -8,
    13, 8, 8, 10, 13, 0, 2, -7,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -58, -38, -13, -28, -31, -27, -63, -99,
    -25, -8, -25, -2, -9, -25, -24, -52,
    -24, -20, 10, 9, -1, -9, -19, -41,
    -17, 3, 22, 22, 22, 11, 8, -18,
    -18, -6, 16, 25, 16, 17, 4, -18,
    -23, -3, -1, 15, 10, -3, -20, -22,
    -42, -20, -10, -5, -2, -20, -23, -44,
    -29, -51, -23, -15, -22, -18, -50, -64,
  ],
  b: [
    -14, -21, -11, -8, -7, -9, -17, -24,
    -8, -4, 7, -12, -3, -13, -4, -14,
    2, -8, 0, -1, -2, 6, 0, 4,
    -3, 9, 12, 9, 14, 10, 3, 2,
    -6, 3, 13, 19, 7, 10, -3, -9,
    -12, -3, 8, 10, 13, 3, -7, -15,
    -14, -18, -7, -1, 4, -9, -15, -27,
    -23, -9, -23, -5, -9, -16, -5, -17,
  ],
  r: [
    13, 10, 18, 15, 12, 12, 8, 5,
    11, 13, 13, 11, -3, 3, 8, 3,
    7, 7, 7, 5, 4, -3, -5, -3,
    4, 3, 13, 1, 2, 1, -1, 2,
    3, 5, 8, 4, -5, -6, -8, -11,
    -4, 0, -5, -1, -7, -12, -8, -16,
    -6, -6, 0, 2, -9, -9, -11, -3,
    -9, 2, 3, -1, -5, -13, 4, -20,
  ],
  q: [
    -9, 22, 22, 27, 27, 19, 10, 20,
    -17, 20, 32, 41, 58, 25, 30, 0,
    -20, 6, 9, 49, 47, 35, 19, 9,
    3, 22, 24, 45, 57, 40, 57, 36,
    -18, 28, 19, 47, 31, 34, 39, 23,
    -16, -27, 15, 6, 9, 17, 10, 5,
    -22, -23, -30, -16, -16, -23, -36, -32,
    -33, -28, -22, -43, -5, -32, -20, -41,
  ],
  k: [
    -74, -35, -18, -18, -11, 15, 4, -17,
    -12, 17, 14, 17, 17, 38, 23, 11,
    10, 17, 23, 15, 20, 45, 44, 13,
    -8, 22, 24, 27, 26, 33, 26, 3,
    -18, -4, 21, 24, 27, 23, 9, -11,
    -19, -3, 11, 21, 23, 16, 7, -9,
    -27, -11, 4, 13, 14, 4, -5, -17,
    -53, -34, -21, -11, -28, -14, -24, -43,
  ],
};

const MATE_SCORE = 30000;
const CAPTURE_VALUE: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluateBoard(chess: Chess): number {
  const board = chess.board();
  let mgScore = 0;
  let egScore = 0;
  let phase = 0;
  let wBishops = 0;
  let bBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const sqW = r * 8 + c;
      const sqB = (7 - r) * 8 + c;
      phase += PHASE_WEIGHT[piece.type];

      if (piece.color === 'w') {
        mgScore += MG_VALUE[piece.type] + MG_PST[piece.type][sqW];
        egScore += EG_VALUE[piece.type] + EG_PST[piece.type][sqW];
        if (piece.type === 'b') wBishops++;
      } else {
        mgScore -= MG_VALUE[piece.type] + MG_PST[piece.type][sqB];
        egScore -= EG_VALUE[piece.type] + EG_PST[piece.type][sqB];
        if (piece.type === 'b') bBishops++;
      }
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) {
    mgScore += 28;
    egScore += 42;
  }
  if (bBishops >= 2) {
    mgScore -= 28;
    egScore -= 42;
  }

  const mgPhase = Math.min(24, phase);
  const egPhase = 24 - mgPhase;
  const tapered = Math.round((mgScore * mgPhase + egScore * egPhase) / 24);

  // Return from side-to-move perspective for Negamax
  return chess.turn() === 'w' ? tapered : -tapered;
}

function getMaterialBalance(chess: Chess): { w: number; b: number } {
  const board = chess.board();
  let w = 0;
  let b = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      const val = CAPTURE_VALUE[p.type];
      if (p.color === 'w') w += val;
      else b += val;
    }
  }
  return { w, b };
}

function scoreMove(move: Move, pvMoveSan?: string): number {
  let score = 0;
  if (pvMoveSan && move.san === pvMoveSan) score += 100000;
  if (move.captured) {
    score += 10000 + CAPTURE_VALUE[move.captured] * 10 - CAPTURE_VALUE[move.piece];
  }
  if (move.promotion) {
    score += 9000 + CAPTURE_VALUE[move.promotion];
  }
  if (move.san.includes('#')) score += 50000;
  else if (move.san.includes('+')) score += 450;
  if (move.flags.includes('k') || move.flags.includes('q')) score += 320;
  // Mild center encouragement
  if (move.to === 'd4' || move.to === 'e4' || move.to === 'd5' || move.to === 'e5') {
    score += 45;
  }
  return score;
}

interface SearchContext {
  nodes: number;
  maxNodes: number;
  deadline: number;
  aborted: boolean;
}

function quiescence(chess: Chess, alpha: number, beta: number, qDepth: number, ctx: SearchContext): number {
  ctx.nodes++;
  if (ctx.nodes >= ctx.maxNodes || Date.now() >= ctx.deadline) {
    ctx.aborted = true;
    return evaluateBoard(chess);
  }

  if (chess.isCheckmate()) return -MATE_SCORE + (10 - qDepth);
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) return 0;

  const standPat = evaluateBoard(chess);
  if (qDepth <= 0) return standPat;

  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;

  const moves = chess.moves({ verbose: true });
  const tactical = moves.filter((m) => m.captured || m.promotion);
  tactical.sort((a, b) => scoreMove(b) - scoreMove(a));

  for (const move of tactical) {
    chess.move(move);
    const score = -quiescence(chess, -beta, -alpha, qDepth - 1, ctx);
    chess.undo();
    if (ctx.aborted) return standPat;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  chess: Chess,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  pvLine: string[],
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && (ctx.nodes >= ctx.maxNodes || Date.now() >= ctx.deadline)) {
    ctx.aborted = true;
    return 0;
  }

  if (chess.isCheckmate()) return -MATE_SCORE + ply;
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) return 0;

  if (depth <= 0) {
    return quiescence(chess, alpha, beta, 3, ctx);
  }

  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return 0;

  moves.sort((a, b) => scoreMove(b, pvLine[ply]) - scoreMove(a, pvLine[ply]));

  let bestScore = -Infinity;
  const childPv: string[] = [];

  for (const move of moves) {
    chess.move(move);
    const extension = chess.isCheck() && ply < 4 ? 1 : 0;
    const score = -negamax(chess, depth - 1 + extension, ply + 1, -beta, -alpha, childPv, ctx);
    chess.undo();

    if (ctx.aborted) return bestScore === -Infinity ? 0 : bestScore;

    if (score > bestScore) {
      bestScore = score;
      pvLine[ply] = move.san;
    }
    if (score > alpha) {
      alpha = score;
    }
    if (alpha >= beta) break;
  }

  return bestScore;
}

function extractPv(fen: string, firstMove: Move, depth: number): string[] {
  const pv: string[] = [firstMove.san];
  const sim = new Chess(fen);
  try {
    sim.move(firstMove);
    for (let i = 1; i < Math.min(depth + 1, 5); i++) {
      if (sim.isGameOver()) break;
      const legal = sim.moves({ verbose: true });
      if (legal.length === 0) break;
      let best: Move = legal[0];
      let bestVal = -Infinity;
      const ctx: SearchContext = { nodes: 0, maxNodes: 600, deadline: Date.now() + 30, aborted: false };
      for (const m of legal) {
        sim.move(m);
        const s = -negamax(sim, 0, 1, -MATE_SCORE, MATE_SCORE, [], ctx);
        sim.undo();
        if (s > bestVal) {
          bestVal = s;
          best = m;
        }
      }
      pv.push(best.san);
      sim.move(best);
    }
  } catch {
    // ignore PV error
  }
  return pv;
}

export function analyzePosition(fen: string, depth = 3, maxTimeMs = 280): EngineEvalResult {
  const chess = new Chess(fen);
  const turnSign = chess.turn() === 'w' ? 1 : -1;

  if (chess.isCheckmate()) {
    return {
      cp: turnSign === 1 ? -MATE_SCORE : MATE_SCORE,
      mate: 0,
      bestMoveSan: '',
      bestMoveFrom: '',
      bestMoveTo: '',
      secondBestCp: null,
      pvSan: [],
    };
  }

  if (chess.isDraw() || chess.isStalemate()) {
    return {
      cp: 0,
      mate: null,
      bestMoveSan: '',
      bestMoveFrom: '',
      bestMoveTo: '',
      secondBestCp: null,
      pvSan: [],
    };
  }

  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) {
    return {
      cp: 0,
      mate: null,
      bestMoveSan: '',
      bestMoveFrom: '',
      bestMoveTo: '',
      secondBestCp: null,
      pvSan: [],
    };
  }

  if (moves.length === 1) {
    const only = moves[0];
    const ctx: SearchContext = { nodes: 0, maxNodes: 2500, deadline: Date.now() + maxTimeMs, aborted: false };
    chess.move(only);
    const raw = -negamax(chess, Math.max(1, depth - 1), 1, -MATE_SCORE, MATE_SCORE, [], ctx);
    chess.undo();
    const cpWhite = raw * turnSign;
    const mate = Math.abs(raw) > MATE_SCORE - 50 ? Math.sign(cpWhite) * Math.max(1, Math.ceil((MATE_SCORE - Math.abs(raw)) / 2)) : null;
    return {
      cp: cpWhite,
      mate,
      bestMoveSan: only.san,
      bestMoveFrom: only.from,
      bestMoveTo: only.to,
      bestMovePromotion: only.promotion,
      secondBestCp: null,
      pvSan: extractPv(fen, only, depth),
    };
  }

  const start = Date.now();
  const ctx: SearchContext = {
    nodes: 0,
    maxNodes: depth >= 4 ? 14000 : depth === 3 ? 6500 : 2800,
    deadline: start + maxTimeMs,
    aborted: false,
  };

  // Iterative deepening up to target depth
  let bestMove = moves[0];
  let bestScore = -Infinity;
  let secondBestScore: number | null = null;
  let orderedMoves = [...moves].sort((a, b) => scoreMove(b) - scoreMove(a));

  for (let d = 1; d <= depth; d++) {
    const scored: Array<{ move: Move; score: number }> = [];
    const pvLine: string[] = [];
    let iterAborted = false;

    for (const m of orderedMoves) {
      chess.move(m);
      let s: number;
      if (chess.isCheckmate()) {
        s = MATE_SCORE - 1;
      } else if (chess.isDraw() || chess.isStalemate()) {
        s = 0;
      } else {
        s = -negamax(chess, d - 1, 1, -MATE_SCORE, MATE_SCORE, pvLine, ctx);
      }
      chess.undo();

      if (ctx.aborted && d > 1) {
        iterAborted = true;
        break;
      }
      scored.push({ move: m, score: s });
    }

    if (!iterAborted && scored.length > 0) {
      scored.sort((a, b) => b.score - a.score);
      bestMove = scored[0].move;
      bestScore = scored[0].score;
      secondBestScore = scored.length > 1 ? scored[1].score : null;
      orderedMoves = scored.map((x) => x.move);
      if (Math.abs(bestScore) > MATE_SCORE - 30) break;
    }
    if (ctx.aborted || Date.now() - start >= maxTimeMs * 0.85) break;
  }

  const cpWhite = bestScore * turnSign;
  const mate =
    Math.abs(bestScore) > MATE_SCORE - 60
      ? Math.sign(cpWhite) * Math.max(1, Math.ceil((MATE_SCORE - Math.abs(bestScore)) / 2))
      : null;

  return {
    cp: cpWhite,
    mate,
    bestMoveSan: bestMove.san,
    bestMoveFrom: bestMove.from,
    bestMoveTo: bestMove.to,
    bestMovePromotion: bestMove.promotion,
    secondBestCp: secondBestScore !== null ? secondBestScore * turnSign : null,
    pvSan: extractPv(fen, bestMove, depth),
  };
}

// Chess.com-style Win Probability curve (0..100 for White)
export function cpToWinProbWhite(cp: number, mate?: number | null): number {
  if (mate !== null && mate !== undefined) {
    if (mate === 0) return cp > 0 ? 100 : 0;
    return mate > 0 ? 99.5 : 0.5;
  }
  const clamped = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

// CAPS-style move accuracy from win probability drop
export function winDropToAccuracy(winDrop: number): number {
  if (winDrop <= 0.1) return 100;
  const acc = 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

export function formatEval(cp: number, mate?: number | null): string {
  if (mate !== null && mate !== undefined) {
    if (mate === 0) return cp > 0 ? '1-0' : '0-1';
    return mate > 0 ? `M${Math.abs(mate)}` : `-M${Math.abs(mate)}`;
  }
  const pawns = cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

function estimateGameRating(accuracy: number, baseRating?: number): number {
  const fromAcc = Math.round(450 + Math.pow(Math.max(20, accuracy) / 100, 2.2) * 2350);
  if (baseRating && baseRating > 400) {
    return Math.round(fromAcc * 0.55 + baseRating * 0.45);
  }
  return fromAcc;
}

function detectPhase(chess: Chess, moveNumber: number): 'opening' | 'middlegame' | 'endgame' {
  if (moveNumber <= 10) return 'opening';
  const board = chess.board();
  let majorMinor = 0;
  let queens = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k' || p.type === 'p') continue;
      majorMinor++;
      if (p.type === 'q') queens++;
    }
  }
  if (majorMinor <= 6 || (queens === 0 && majorMinor <= 8)) return 'endgame';
  return 'middlegame';
}

function isPieceSacrifice(chessBefore: Chess, chessAfter: Chess, move: Move): boolean {
  if (move.piece === 'p' || move.piece === 'k') return false;
  const matBefore = getMaterialBalance(chessBefore);
  const matAfter = getMaterialBalance(chessAfter);
  const side = move.color;
  const diffBefore = side === 'w' ? matBefore.w - matBefore.b : matBefore.b - matBefore.w;
  const diffAfter = side === 'w' ? matAfter.w - matAfter.b : matAfter.b - matAfter.w;
  // Did the move offer a minor/major piece to capture?
  const enemyReplies = chessAfter.moves({ verbose: true });
  const capturesToSquare = enemyReplies.filter((r) => r.to === move.to && r.captured);
  if (capturesToSquare.length === 0) return false;
  const pieceVal = CAPTURE_VALUE[move.piece];
  const minAttacker = Math.min(...capturesToSquare.map((r) => CAPTURE_VALUE[r.piece]));
  if (minAttacker < pieceVal || diffAfter < diffBefore) {
    return true;
  }
  return pieceVal >= 320 && !move.captured && capturesToSquare.length >= 1;
}

function buildLocalCoachCopy(
  classification: MoveClassification,
  move: Move & { isCheckmate?: boolean },
  bestMoveSan: string,
  evalBeforeStr: string,
  evalAfterStr: string,
  openingName?: string
): { headline: string; body: string } {
  const pieceNames: Record<PieceSymbol, string> = {
    p: 'pawn',
    n: 'knight',
    b: 'bishop',
    r: 'rook',
    q: 'queen',
    k: 'king',
  };
  const pName = pieceNames[move.piece];

  switch (classification) {
    case 'book':
      return {
        headline: openingName ? `${openingName}` : `${move.san} is a book move`,
        body: openingName
          ? `Following standard theory in the ${openingName}. Both sides are developing smoothly.`
          : `A well-known theoretical move that maintains balance and piece development.`,
      };
    case 'brilliant':
      return {
        headline: `${move.san} is Brilliant!`,
        body: move.isCheckmate
          ? `A stunning finish! ${move.san} delivers checkmate after sacrificing material.`
          : `A bold ${pName} sacrifice that keeps full tactical compensation and puts serious pressure on the opponent (${evalAfterStr}).`,
      };
    case 'great':
      return {
        headline: `${move.san} is a Great move!`,
        body: `This was the key move in the position—finding it secures your advantage (${evalAfterStr}) while other options fall short.`,
      };
    case 'best':
      return {
        headline: `${move.san} is the best move`,
        body: move.san.includes('#')
          ? `${move.san} forces checkmate immediately.`
          : `Optimal play! Moving the ${pName} to ${move.to} keeps maximum control (${evalAfterStr}).`,
      };
    case 'excellent':
      return {
        headline: `${move.san} is excellent`,
        body: `Very strong play—virtually matching the top move (${bestMoveSan || move.san}) and keeping the position sharp (${evalAfterStr}).`,
      };
    case 'good':
      return {
        headline: `${move.san} is a good move`,
        body: `A solid choice, though ${bestMoveSan && bestMoveSan !== move.san ? `${bestMoveSan} was slightly more precise.` : 'there are sharper ideas to explore.'}`,
      };
    case 'inaccuracy':
      return {
        headline: `${move.san} is an inaccuracy`,
        body: `The evaluation shifted from ${evalBeforeStr} to ${evalAfterStr}. ${bestMoveSan ? `${bestMoveSan} kept tighter control of the position.` : ''}`,
      };
    case 'mistake':
      return {
        headline: `${move.san} is a mistake`,
        body: `This lets the evaluation slip (${evalBeforeStr} to ${evalAfterStr}). Playing ${bestMoveSan || 'a safer move'} was significantly better here.`,
      };
    case 'miss':
      return {
        headline: `You missed a big chance`,
        body: `${move.san} let a winning opportunity slip away (${evalBeforeStr} to ${evalAfterStr}). Look closely at ${bestMoveSan} instead.`,
      };
    case 'blunder':
      return {
        headline: `${move.san} is a blunder`,
        body: `A serious tactical swing from ${evalBeforeStr} to ${evalAfterStr}. ${bestMoveSan ? `${bestMoveSan} was the crucial alternative to hold or win the game.` : 'Watch out for counter-threats and undefended pieces.'}`,
      };
  }
}

export function classifyMove(params: {
  chessBefore: Chess;
  chessAfter: Chess;
  move: Move;
  isBook: boolean;
  evalBefore: EngineEvalResult;
  evalAfter: EngineEvalResult;
  winDrop: number;
  winProbBefore: number;
  winProbAfter: number;
}): MoveClassification {
  const { chessBefore, chessAfter, move, isBook, evalBefore, evalAfter, winDrop, winProbBefore, winProbAfter } = params;

  if (isBook) return 'book';
  if (chessAfter.isCheckmate()) {
    if (isPieceSacrifice(chessBefore, chessAfter, move)) return 'brilliant';
    return 'best';
  }

  const sideSign = move.color === 'w' ? 1 : -1;
  const playedMatchesBest = move.san === evalBefore.bestMoveSan;
  const secondBestCp = evalBefore.secondBestCp;
  const bestMargin = secondBestCp !== null ? (evalBefore.cp - secondBestCp) * sideSign : 0;
  const isOnlyMove = playedMatchesBest && bestMargin >= 110;
  const isSac = isPieceSacrifice(chessBefore, chessAfter, move);
  const keepsAdvantage = (evalAfter.cp * sideSign) >= 120 || winProbAfter >= 55;

  // Brilliant: sacrifice that is best/near-best and keeps good advantage or creates huge attack
  if (isSac && winDrop <= 6 && keepsAdvantage && evalBefore.mate === null) {
    return 'brilliant';
  }

  // Great: only winning/holding move
  if (isOnlyMove && winProbAfter >= 45) {
    return 'great';
  }

  // Check for Miss: had a big advantage (winProbBefore >= 72 or mate) and blew it while opponent just blundered or left tactic
  if (winProbBefore >= 72 && winDrop >= 14 && (evalBefore.mate !== null || winProbAfter < 62)) {
    if (winDrop < 28) return 'miss';
  }

  // Allowed mate
  if (evalBefore.mate === null && evalAfter.mate !== null && Math.sign(evalAfter.mate) !== sideSign) {
    return 'blunder';
  }

  // Missed mate in 1–4
  if (evalBefore.mate !== null && Math.sign(evalBefore.mate) === sideSign && (evalAfter.mate === null || Math.sign(evalAfter.mate) !== sideSign)) {
    if (winProbAfter < 82) return 'miss';
  }

  if (playedMatchesBest || winDrop <= 1.2) return 'best';
  if (winDrop <= 4.5) return 'excellent';
  if (winDrop <= 9.5) return 'good';
  if (winDrop <= 16) return 'inaccuracy';
  if (winDrop <= 25) return 'mistake';
  return 'blunder';
}

export interface PgnHeaderInfo {
  white: string;
  black: string;
  whiteRating?: number;
  blackRating?: number;
  result: string;
  date: string;
  event: string;
  eco: string;
  openingName: string;
}

export function extractPgnHeaders(pgn: string): PgnHeaderInfo {
  const get = (tag: string) => {
    const m = pgn.match(new RegExp(`\\[${tag}\\s+"([^"]*)"\\]`));
    return m ? m[1].trim() : '';
  };
  const wElo = parseInt(get('WhiteElo'), 10);
  const bElo = parseInt(get('BlackElo'), 10);
  const ecoUrl = get('ECOUrl');
  const openingFromUrl = ecoUrl
    ? ecoUrl
        .split('/openings/')[1]
        ?.replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .slice(0, 60) || ''
    : '';

  return {
    white: get('White') || 'White',
    black: get('Black') || 'Black',
    whiteRating: Number.isFinite(wElo) && wElo > 0 ? wElo : undefined,
    blackRating: Number.isFinite(bElo) && bElo > 0 ? bElo : undefined,
    result: get('Result') || '*',
    date: get('Date').replace(/\.\?\?/g, '') || new Date().toISOString().slice(0, 10),
    event: get('Event') || '',
    eco: get('ECO') || '',
    openingName: get('Opening') || openingFromUrl,
  };
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function reviewGameSync(
  pgn: string,
  options: {
    depth?: number;
    id?: string;
    title?: string;
    timeClass?: string;
    source?: 'sample' | 'chesscom' | 'pgn';
    url?: string;
    onProgress?: (current: number, total: number, lastMoveSan?: string) => void;
    shouldCancel?: () => boolean;
  } = {}
): GameReviewReport | null {
  const depth = options.depth ?? 2;
  const loader = new Chess();
  loader.loadPgn(pgn);
  const history = loader.history({ verbose: true });
  if (history.length === 0) {
    throw new Error('This PGN does not contain any legal moves.');
  }

  const headers = extractPgnHeaders(pgn);
  const startFen = loader.getHeaders().FEN || new Chess().fen();
  const replay = new Chess(startFen);

  const total = history.length;
  const analyzedMoves: AnalyzedMove[] = [];
  const sanSoFar: string[] = [];
  let detectedOpeningName = headers.openingName;
  let detectedEco = headers.eco;

  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();
  const whiteAccList: number[] = [];
  const blackAccList: number[] = [];
  const whitePhase: Record<'opening' | 'middlegame' | 'endgame', number[]> = { opening: [], middlegame: [], endgame: [] };
  const blackPhase: Record<'opening' | 'middlegame' | 'endgame', number[]> = { opening: [], middlegame: [], endgame: [] };

  let prevEval: EngineEvalResult = analyzePosition(replay.fen(), depth, 180);

  for (let i = 0; i < history.length; i++) {
    if (options.shouldCancel?.()) return null;

    const rawMove = history[i];
    const fenBefore = replay.fen();
    const chessBefore = new Chess(fenBefore);
    const moveNumber = Math.floor(i / 2) + 1;
    const side: Color = rawMove.color;
    const phase = detectPhase(chessBefore, moveNumber);

    const played = replay.move(rawMove.san);
    const fenAfter = replay.fen();
    const chessAfter = new Chess(fenAfter);
    sanSoFar.push(played.san);

    const bookMatch = i < 16 ? lookupOpening(sanSoFar) : null;
    if (bookMatch) {
      detectedOpeningName = bookMatch.name;
      detectedEco = bookMatch.eco;
    }
    const isBook = Boolean(bookMatch?.isExact) || (i < 6 && Boolean(bookMatch));

    const evalAfter = analyzePosition(fenAfter, depth, depth >= 3 ? 210 : 120);

    const winProbWhiteBefore = cpToWinProbWhite(prevEval.cp, prevEval.mate);
    const winProbWhiteAfter = cpToWinProbWhite(evalAfter.cp, evalAfter.mate);

    const winProbBefore = side === 'w' ? winProbWhiteBefore : 100 - winProbWhiteBefore;
    const winProbAfter = side === 'w' ? winProbWhiteAfter : 100 - winProbWhiteAfter;
    const winDrop = Math.max(0, winProbBefore - winProbAfter);
    const accuracy = isBook ? 100 : winDropToAccuracy(winDrop);

    const classification = classifyMove({
      chessBefore,
      chessAfter,
      move: played,
      isBook,
      evalBefore: prevEval,
      evalAfter,
      winDrop,
      winProbBefore,
      winProbAfter,
    });

    if (side === 'w') {
      whiteCounts[classification]++;
      whiteAccList.push(accuracy);
      whitePhase[phase].push(accuracy);
    } else {
      blackCounts[classification]++;
      blackAccList.push(accuracy);
      blackPhase[phase].push(accuracy);
    }

    const evalBeforeStr = formatEval(prevEval.cp, prevEval.mate);
    const evalAfterStr = formatEval(evalAfter.cp, evalAfter.mate);
    const copy = buildLocalCoachCopy(
      classification,
      { ...played, isCheckmate: chessAfter.isCheckmate() } as Move & { isCheckmate: boolean },
      prevEval.bestMoveSan,
      evalBeforeStr,
      evalAfterStr,
      bookMatch?.name || detectedOpeningName
    );

    analyzedMoves.push({
      ply: i + 1,
      moveNumber,
      side,
      san: played.san,
      uci: `${played.from}${played.to}${played.promotion || ''}`,
      from: played.from,
      to: played.to,
      promotion: played.promotion,
      captured: played.captured,
      isCheck: chessAfter.isCheck(),
      isCheckmate: chessAfter.isCheckmate(),
      isCastle: played.flags.includes('k') || played.flags.includes('q'),
      fenBefore,
      fenAfter,
      evalBeforeCp: prevEval.cp,
      evalAfterCp: evalAfter.cp,
      mateBefore: prevEval.mate,
      mateAfter: evalAfter.mate,
      winProbBefore,
      winProbAfter,
      winDrop,
      accuracy,
      classification,
      bestMoveSan: prevEval.bestMoveSan || played.san,
      bestMoveFrom: prevEval.bestMoveFrom || played.from,
      bestMoveTo: prevEval.bestMoveTo || played.to,
      pvSan: prevEval.pvSan.length > 0 ? prevEval.pvSan : [played.san],
      coachHeadline: copy.headline,
      coachBody: copy.body,
      openingName: bookMatch?.name || undefined,
      eco: bookMatch?.eco || undefined,
      phase,
    });

    prevEval = evalAfter;
    options.onProgress?.(i + 1, total, played.san);
  }

  const whiteAccuracy = Math.round((average(whiteAccList) ?? 0) * 10) / 10;
  const blackAccuracy = Math.round((average(blackAccList) ?? 0) * 10) / 10;

  const whitePhaseAccuracy: PhaseAccuracy = {
    opening: average(whitePhase.opening) !== null ? Math.round((average(whitePhase.opening) as number) * 10) / 10 : null,
    middlegame: average(whitePhase.middlegame) !== null ? Math.round((average(whitePhase.middlegame) as number) * 10) / 10 : null,
    endgame: average(whitePhase.endgame) !== null ? Math.round((average(whitePhase.endgame) as number) * 10) / 10 : null,
  };

  const blackPhaseAccuracy: PhaseAccuracy = {
    opening: average(blackPhase.opening) !== null ? Math.round((average(blackPhase.opening) as number) * 10) / 10 : null,
    middlegame: average(blackPhase.middlegame) !== null ? Math.round((average(blackPhase.middlegame) as number) * 10) / 10 : null,
    endgame: average(blackPhase.endgame) !== null ? Math.round((average(blackPhase.endgame) as number) * 10) / 10 : null,
  };

  return {
    id: options.id || `game-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: options.title || `${headers.white} vs ${headers.black}`,
    whiteName: headers.white,
    blackName: headers.black,
    whiteRating: headers.whiteRating,
    blackRating: headers.blackRating,
    result: headers.result,
    date: headers.date,
    event: headers.event,
    timeClass: options.timeClass,
    openingName: detectedOpeningName || 'Standard Game',
    eco: detectedEco || '',
    pgn,
    startingFen: startFen,
    moves: analyzedMoves,
    whiteAccuracy,
    blackAccuracy,
    whiteEstimatedRating: estimateGameRating(whiteAccuracy, headers.whiteRating),
    blackEstimatedRating: estimateGameRating(blackAccuracy, headers.blackRating),
    whiteCounts,
    blackCounts,
    whitePhaseAccuracy,
    blackPhaseAccuracy,
    analyzedAt: Date.now(),
    depth,
    source: options.source || 'pgn',
    url: options.url,
  };
}
