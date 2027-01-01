"""Chess engine, opening book, CAPS accuracy, and move classifier using python-chess."""

from __future__ import annotations

import io
import math
import time
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Tuple

import chess
import chess.pgn

MATE_SCORE = 30000

CLASSIFICATION_ORDER = [
    "brilliant",
    "great",
    "best",
    "excellent",
    "good",
    "book",
    "inaccuracy",
    "mistake",
    "miss",
    "blunder",
]

CLASSIFICATION_META: Dict[str, Dict[str, str]] = {
    "brilliant": {"label": "Brilliant", "symbol": "!!", "hex": "#26c2a3"},
    "great": {"label": "Great", "symbol": "!", "hex": "#5b9bd5"},
    "best": {"label": "Best", "symbol": "★", "hex": "#81b64c"},
    "excellent": {"label": "Excellent", "symbol": "✓", "hex": "#96bc4b"},
    "good": {"label": "Good", "symbol": "•", "hex": "#95b776"},
    "book": {"label": "Book", "symbol": "B", "hex": "#d5a47d"},
    "inaccuracy": {"label": "Inaccuracy", "symbol": "?!", "hex": "#f7c631"},
    "mistake": {"label": "Mistake", "symbol": "?", "hex": "#e6912c"},
    "miss": {"label": "Miss", "symbol": "×", "hex": "#ff7769"},
    "blunder": {"label": "Blunder", "symbol": "??", "hex": "#ca3431"},
}

MG_VALUE = {
    chess.PAWN: 82,
    chess.KNIGHT: 337,
    chess.BISHOP: 365,
    chess.ROOK: 477,
    chess.QUEEN: 1025,
    chess.KING: 0,
}

EG_VALUE = {
    chess.PAWN: 94,
    chess.KNIGHT: 281,
    chess.BISHOP: 297,
    chess.ROOK: 512,
    chess.QUEEN: 936,
    chess.KING: 0,
}

CAPTURE_VALUE = {
    chess.PAWN: 100,
    chess.KNIGHT: 320,
    chess.BISHOP: 330,
    chess.ROOK: 500,
    chess.QUEEN: 900,
    chess.KING: 20000,
}

PHASE_WEIGHT = {
    chess.PAWN: 0,
    chess.KNIGHT: 1,
    chess.BISHOP: 1,
    chess.ROOK: 2,
    chess.QUEEN: 4,
    chess.KING: 0,
}

# PeSTO piece-square tables indexed a1..h8 (python-chess square_mirror flips for White)
MG_PST = {
    chess.PAWN: [
        0, 0, 0, 0, 0, 0, 0, 0,
        98, 134, 61, 95, 68, 126, 34, -11,
        -6, 7, 26, 31, 65, 56, 25, -20,
        -14, 13, 6, 21, 23, 12, 17, -23,
        -27, -2, -5, 12, 17, 6, 10, -25,
        -26, -4, -4, -10, 3, 3, 33, -12,
        -35, -1, -20, -23, -15, 24, 38, -22,
        0, 0, 0, 0, 0, 0, 0, 0,
    ],
    chess.KNIGHT: [
        -167, -89, -34, -49, 61, -97, -15, -107,
        -73, -41, 72, 36, 23, 62, 7, -17,
        -47, 60, 37, 65, 84, 129, 73, 44,
        -9, 17, 19, 53, 37, 69, 18, 22,
        -13, 4, 16, 13, 28, 19, 21, -8,
        -23, -9, 12, 10, 19, 17, 25, -16,
        -29, -53, -12, -3, -1, 18, -14, -19,
        -105, -21, -58, -33, -17, -28, -19, -23,
    ],
    chess.BISHOP: [
        -29, 4, -82, -37, -25, -42, 7, -8,
        -26, 16, -18, -13, 30, 59, 18, -47,
        -16, 37, 43, 40, 35, 50, 37, -2,
        -4, 5, 19, 50, 37, 37, 7, -2,
        -6, 13, 13, 26, 34, 12, 10, 4,
        0, 15, 15, 15, 14, 27, 18, 10,
        4, 15, 16, 0, 7, 21, 33, 1,
        -33, -3, -14, -21, -13, -12, -39, -21,
    ],
    chess.ROOK: [
        32, 42, 32, 51, 63, 9, 31, 43,
        27, 32, 58, 62, 80, 67, 26, 44,
        -5, 19, 26, 36, 17, 45, 61, 16,
        -24, -11, 7, 26, 24, 35, -8, -20,
        -36, -26, -12, -1, 9, -7, 6, -23,
        -45, -25, -16, -17, 3, 0, -5, -33,
        -44, -16, -20, -9, -1, 11, -6, -71,
        -19, -13, 1, 17, 16, 7, -37, -26,
    ],
    chess.QUEEN: [
        -28, 0, 29, 12, 59, 44, 43, 45,
        -24, -39, -5, 1, -16, 57, 28, 54,
        -13, -17, 7, 8, 29, 56, 47, 57,
        -27, -27, -16, -16, -1, 17, -2, 1,
        -9, -26, -9, -10, -2, -4, 3, -3,
        -14, 2, -11, -2, -5, 2, 14, 5,
        -35, -8, 11, 2, 8, 15, -3, 1,
        -1, -18, -9, 10, -15, -25, -31, -50,
    ],
    chess.KING: [
        -65, 23, 16, -15, -56, -34, 2, 13,
        29, -1, -20, -7, -8, -4, -38, -29,
        -9, 24, 2, -16, -20, 6, 22, -22,
        -17, -20, -12, -27, -30, -25, -14, -36,
        -49, -1, -27, -39, -46, -44, -33, -51,
        -14, -14, -22, -46, -44, -30, -15, -27,
        1, 7, -8, -64, -43, -16, 9, 8,
        -15, 36, 12, -54, 8, -28, 24, 14,
    ],
}

EG_PST = {
    chess.PAWN: [
        0, 0, 0, 0, 0, 0, 0, 0,
        178, 173, 158, 134, 147, 132, 165, 187,
        94, 100, 85, 67, 56, 53, 82, 84,
        32, 24, 13, 5, -2, 4, 17, 17,
        13, 9, -3, -7, -7, -8, 3, -1,
        4, 7, -6, 1, 0, -5, -1, -8,
        13, 8, 8, 10, 13, 0, 2, -7,
        0, 0, 0, 0, 0, 0, 0, 0,
    ],
    chess.KNIGHT: [
        -58, -38, -13, -28, -31, -27, -63, -99,
        -25, -8, -25, -2, -9, -25, -24, -52,
        -24, -20, 10, 9, -1, -9, -19, -41,
        -17, 3, 22, 22, 22, 11, 8, -18,
        -18, -6, 16, 25, 16, 17, 4, -18,
        -23, -3, -1, 15, 10, -3, -20, -22,
        -42, -20, -10, -5, -2, -20, -23, -44,
        -29, -51, -23, -15, -22, -18, -50, -64,
    ],
    chess.BISHOP: [
        -14, -21, -11, -8, -7, -9, -17, -24,
        -8, -4, 7, -12, -3, -13, -4, -14,
        2, -8, 0, -1, -2, 6, 0, 4,
        -3, 9, 12, 9, 14, 10, 3, 2,
        -6, 3, 13, 19, 7, 10, -3, -9,
        -12, -3, 8, 10, 13, 3, -7, -15,
        -14, -18, -7, -1, 4, -9, -15, -27,
        -23, -9, -23, -5, -9, -16, -5, -17,
    ],
    chess.ROOK: [
        13, 10, 18, 15, 12, 12, 8, 5,
        11, 13, 13, 11, -3, 3, 8, 3,
        7, 7, 7, 5, 4, -3, -5, -3,
        4, 3, 13, 1, 2, 1, -1, 2,
        3, 5, 8, 4, -5, -6, -8, -11,
        -4, 0, -5, -1, -7, -12, -8, -16,
        -6, -6, 0, 2, -9, -9, -11, -3,
        -9, 2, 3, -1, -5, -13, 4, -20,
    ],
    chess.QUEEN: [
        -9, 22, 22, 27, 27, 19, 10, 20,
        -17, 20, 32, 41, 58, 25, 30, 0,
        -20, 6, 9, 49, 47, 35, 19, 9,
        3, 22, 24, 45, 57, 40, 57, 36,
        -18, 28, 19, 47, 31, 34, 39, 23,
        -16, -27, 15, 6, 9, 17, 10, 5,
        -22, -23, -30, -16, -16, -23, -36, -32,
        -33, -28, -22, -43, -5, -32, -20, -41,
    ],
    chess.KING: [
        -74, -35, -18, -18, -11, 15, 4, -17,
        -12, 17, 14, 17, 17, 38, 23, 11,
        10, 17, 23, 15, 20, 45, 44, 13,
        -8, 22, 24, 27, 26, 33, 26, 3,
        -18, -4, 21, 24, 27, 23, 9, -11,
        -19, -3, 11, 21, 23, 16, 7, -9,
        -27, -11, 4, 13, 14, 4, -5, -17,
        -53, -34, -21, -11, -28, -14, -24, -43,
    ],
}

OPENING_BOOK: List[Tuple[str, str, str]] = [
    ("C20", "King's Pawn Game", "e4 e5"),
    ("C30", "King's Gambit", "e4 e5 f4"),
    ("C33", "King's Gambit Accepted", "e4 e5 f4 exf4"),
    ("C40", "King's Knight Opening", "e4 e5 Nf3"),
    ("C41", "Philidor Defense", "e4 e5 Nf3 d6"),
    ("C42", "Petrov's Defense", "e4 e5 Nf3 Nf6"),
    ("C44", "Scotch Game", "e4 e5 Nf3 Nc6 d4"),
    ("C50", "Italian Game", "e4 e5 Nf3 Nc6 Bc4"),
    ("C51", "Evans Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4"),
    ("C52", "Evans Gambit Accepted", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4"),
    ("C53", "Giuoco Piano", "e4 e5 Nf3 Nc6 Bc4 Bc5"),
    ("C55", "Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6"),
    ("C60", "Ruy Lopez", "e4 e5 Nf3 Nc6 Bb5"),
    ("C65", "Ruy Lopez, Berlin Defense", "e4 e5 Nf3 Nc6 Bb5 Nf6"),
    ("C70", "Ruy Lopez, Morphy Defense", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4"),
    ("B01", "Scandinavian Defense", "e4 d5"),
    ("B10", "Caro-Kann Defense", "e4 c6"),
    ("C00", "French Defense", "e4 e6"),
    ("B20", "Sicilian Defense", "e4 c5"),
    ("B22", "Sicilian, Alapin", "e4 c5 c3"),
    ("B50", "Sicilian Defense", "e4 c5 Nf3 d6"),
    ("B90", "Sicilian, Najdorf", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"),
    ("D00", "Queen's Pawn Game", "d4 d5"),
    ("D02", "London System", "d4 d5 Nf3 Nf6 Bf4"),
    ("D06", "Queen's Gambit", "d4 d5 c4"),
    ("D10", "Slav Defense", "d4 d5 c4 c6"),
    ("D20", "Queen's Gambit Accepted", "d4 d5 c4 dxc4"),
    ("D30", "Queen's Gambit Declined", "d4 d5 c4 e6"),
    ("D92", "Grünfeld Defense", "Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5"),
    ("E20", "Nimzo-Indian Defense", "d4 Nf6 c4 e6 Nc3 Bb4"),
    ("E60", "King's Indian Defense", "d4 Nf6 c4 g6"),
    ("A04", "Réti Opening", "Nf3"),
    ("A10", "English Opening", "c4"),
]


@dataclass
class EvalResult:
    cp: int  # White's perspective
    mate: Optional[int]
    best_move: Optional[chess.Move]
    best_san: str
    second_best_cp: Optional[int]
    pv_san: List[str] = field(default_factory=list)


@dataclass
class AnalyzedMove:
    ply: int
    move_number: int
    is_white: bool
    san: str
    uci: str
    from_sq: str
    to_sq: str
    fen_before: str
    fen_after: str
    eval_before_cp: int
    eval_after_cp: int
    mate_before: Optional[int]
    mate_after: Optional[int]
    win_prob_before: float
    win_prob_after: float
    win_drop: float
    accuracy: float
    classification: str
    best_move_san: str
    best_from_sq: str
    best_to_sq: str
    pv_san: List[str]
    coach_headline: str
    coach_body: str
    phase: str


@dataclass
class GameReviewReport:
    title: str
    white_name: str
    black_name: str
    result: str
    date: str
    opening_name: str
    eco: str
    pgn: str
    starting_fen: str
    moves: List[AnalyzedMove]
    white_accuracy: float
    black_accuracy: float
    white_est_rating: int
    black_est_rating: int
    white_counts: Dict[str, int]
    black_counts: Dict[str, int]


def lookup_opening(san_moves: List[str]) -> Optional[Tuple[str, str, bool]]:
    line = " ".join(san_moves)
    best: Optional[Tuple[str, str, bool]] = None
    best_len = 0
    for eco, name, moves in OPENING_BOOK:
        if line == moves:
            return (eco, name, True)
        if line.startswith(moves + " ") and len(moves) > best_len:
            best_len = len(moves)
            best = (eco, name, False)
    return best


def cp_to_win_prob_white(cp: int, mate: Optional[int] = None) -> float:
    if mate is not None:
        if mate == 0:
            return 100.0 if cp > 0 else 0.0
        return 99.5 if mate > 0 else 0.5
    clamped = max(-1500, min(1500, cp))
    return 50.0 + 50.0 * (2.0 / (1.0 + math.exp(-0.00368208 * clamped)) - 1.0)


def win_drop_to_accuracy(win_drop: float) -> float:
    if win_drop <= 0.1:
        return 100.0
    acc = 103.1668 * math.exp(-0.04354 * win_drop) - 3.1669
    return max(0.0, min(100.0, acc))


def format_eval(cp: int, mate: Optional[int] = None) -> str:
    if mate is not None:
        if mate == 0:
            return "1-0" if cp > 0 else "0-1"
        return f"M{abs(mate)}" if mate > 0 else f"-M{abs(mate)}"
    pawns = cp / 100.0
    if abs(pawns) < 0.05:
        return "0.0"
    return f"+{pawns:.1f}" if pawns > 0 else f"{pawns:.1f}"


def evaluate_board(board: chess.Board) -> int:
    mg_score = 0
    eg_score = 0
    phase = 0
    w_bishops = 0
    b_bishops = 0

    for sq, piece in board.piece_map().items():
        pt = piece.piece_type
        phase += PHASE_WEIGHT[pt]
        if piece.color == chess.WHITE:
            idx = chess.square_mirror(sq)
            mg_score += MG_VALUE[pt] + MG_PST[pt][idx]
            eg_score += EG_VALUE[pt] + EG_PST[pt][idx]
            if pt == chess.BISHOP:
                w_bishops += 1
        else:
            mg_score -= MG_VALUE[pt] + MG_PST[pt][sq]
            eg_score -= EG_VALUE[pt] + EG_PST[pt][sq]
            if pt == chess.BISHOP:
                b_bishops += 1

    if w_bishops >= 2:
        mg_score += 28
        eg_score += 42
    if b_bishops >= 2:
        mg_score -= 28
        eg_score -= 42

    mg_phase = min(24, phase)
    eg_phase = 24 - mg_phase
    tapered = round((mg_score * mg_phase + eg_score * eg_phase) / 24)
    return tapered if board.turn == chess.WHITE else -tapered


def _score_move(board: chess.Board, move: chess.Move, pv_move: Optional[chess.Move] = None) -> int:
    score = 0
    if pv_move and move == pv_move:
        score += 100000
    if board.is_capture(move):
        victim = board.piece_at(move.to_square)
        attacker = board.piece_at(move.from_square)
        v_val = CAPTURE_VALUE[victim.piece_type] if victim else 100
        a_val = CAPTURE_VALUE[attacker.piece_type] if attacker else 100
        score += 10000 + v_val * 10 - a_val
    if move.promotion:
        score += 9000 + CAPTURE_VALUE[move.promotion]
    if board.gives_check(move):
        score += 450
    if move.to_square in (chess.D4, chess.E4, chess.D5, chess.E5):
        score += 40
    return score


class _SearchCtx:
    def __init__(self, max_nodes: int, max_time_s: float):
        self.nodes = 0
        self.max_nodes = max_nodes
        self.deadline = time.monotonic() + max_time_s
        self.aborted = False


def _quiescence(board: chess.Board, alpha: int, beta: int, q_depth: int, ctx: _SearchCtx) -> int:
    ctx.nodes += 1
    if ctx.nodes >= ctx.max_nodes or time.monotonic() >= ctx.deadline:
        ctx.aborted = True
        return evaluate_board(board)
    if board.is_checkmate():
        return -MATE_SCORE + (10 - q_depth)
    if board.is_stalemate() or board.is_insufficient_material():
        return 0

    stand_pat = evaluate_board(board)
    if q_depth <= 0:
        return stand_pat
    if stand_pat >= beta:
        return beta
    if stand_pat > alpha:
        alpha = stand_pat

    tactical = [m for m in board.legal_moves if board.is_capture(m) or m.promotion]
    tactical.sort(key=lambda m: _score_move(board, m), reverse=True)

    for move in tactical:
        board.push(move)
        score = -_quiescence(board, -beta, -alpha, q_depth - 1, ctx)
        board.pop()
        if ctx.aborted:
            return stand_pat
        if score >= beta:
            return beta
        if score > alpha:
            alpha = score
    return alpha


def _negamax(board: chess.Board, depth: int, ply: int, alpha: int, beta: int, ctx: _SearchCtx) -> int:
    ctx.nodes += 1
    if (ctx.nodes & 255) == 0 and (ctx.nodes >= ctx.max_nodes or time.monotonic() >= ctx.deadline):
        ctx.aborted = True
        return 0
    if board.is_checkmate():
        return -MATE_SCORE + ply
    if board.is_stalemate() or board.is_insufficient_material() or board.can_claim_threefold_repetition():
        return 0
    if depth <= 0:
        return _quiescence(board, alpha, beta, 2, ctx)

    moves = list(board.legal_moves)
    if not moves:
        return 0
    moves.sort(key=lambda m: _score_move(board, m), reverse=True)

    best = -10**9
    for move in moves:
        board.push(move)
        ext = 1 if (board.is_check() and ply < 3) else 0
        score = -_negamax(board, depth - 1 + ext, ply + 1, -beta, -alpha, ctx)
        board.pop()
        if ctx.aborted:
            return 0 if best == -10**9 else best
        if score > best:
            best = score
        if score > alpha:
            alpha = score
        if alpha >= beta:
            break
    return best


def analyze_position(board: chess.Board, depth: int = 2, max_time_s: float = 0.25) -> EvalResult:
    turn_sign = 1 if board.turn == chess.WHITE else -1

    if board.is_checkmate():
        return EvalResult(cp=-MATE_SCORE if turn_sign == 1 else MATE_SCORE, mate=0, best_move=None, best_san="", second_best_cp=None)
    if board.is_stalemate() or board.is_insufficient_material():
        return EvalResult(cp=0, mate=None, best_move=None, best_san="", second_best_cp=None)

    moves = list(board.legal_moves)
    if not moves:
        return EvalResult(cp=0, mate=None, best_move=None, best_san="", second_best_cp=None)

    ctx = _SearchCtx(max_nodes=8500 if depth >= 3 else 3500, max_time_s=max_time_s)
    ordered = sorted(moves, key=lambda m: _score_move(board, m), reverse=True)

    best_move = ordered[0]
    best_score = -10**9
    second_best: Optional[int] = None

    for d in range(1, depth + 1):
        scored: List[Tuple[chess.Move, int]] = []
        aborted = False
        for m in ordered:
            board.push(m)
            if board.is_checkmate():
                s = MATE_SCORE - 1
            elif board.is_stalemate() or board.is_insufficient_material():
                s = 0
            else:
                s = -_negamax(board, d - 1, 1, -MATE_SCORE, MATE_SCORE, ctx)
            board.pop()
            if ctx.aborted and d > 1:
                aborted = True
                break
            scored.append((m, s))

        if not aborted and scored:
            scored.sort(key=lambda pair: pair[1], reverse=True)
            best_move, best_score = scored[0]
            second_best = scored[1][1] if len(scored) > 1 else None
            ordered = [pair[0] for pair in scored]
            if abs(best_score) > MATE_SCORE - 40:
                break
        if ctx.aborted:
            break

    cp_white = best_score * turn_sign
    mate = None
    if abs(best_score) > MATE_SCORE - 60:
        dist = max(1, math.ceil((MATE_SCORE - abs(best_score)) / 2))
        mate = dist if cp_white > 0 else -dist

    pv_san = [board.san(best_move)]
    return EvalResult(
        cp=cp_white,
        mate=mate,
        best_move=best_move,
        best_san=board.san(best_move),
        second_best_cp=second_best * turn_sign if second_best is not None else None,
        pv_san=pv_san,
    )


def _is_sacrifice(board_before: chess.Board, board_after: chess.Board, move: chess.Move) -> bool:
    piece = board_before.piece_at(move.from_square)
    if not piece or piece.piece_type in (chess.PAWN, chess.KING):
        return False
    p_val = CAPTURE_VALUE[piece.piece_type]
    attackers = [m for m in board_after.legal_moves if m.to_square == move.to_square]
    if not attackers:
        return False
    min_att = min(
        CAPTURE_VALUE[board_after.piece_at(m.from_square).piece_type]
        for m in attackers
        if board_after.piece_at(m.from_square)
    )
    return min_att < p_val or (p_val >= 320 and not board_before.is_capture(move))


def classify_move(
    board_before: chess.Board,
    board_after: chess.Board,
    move: chess.Move,
    san: str,
    is_book: bool,
    eval_before: EvalResult,
    eval_after: EvalResult,
    win_drop: float,
    win_before: float,
    win_after: float,
) -> str:
    if is_book:
        return "book"
    if board_after.is_checkmate():
        return "brilliant" if _is_sacrifice(board_before, board_after, move) else "best"

    side_sign = 1 if board_before.turn == chess.WHITE else -1
    played_best = move == eval_before.best_move
    margin = (
        (eval_before.cp - eval_before.second_best_cp) * side_sign
        if eval_before.second_best_cp is not None
        else 0
    )
    is_sac = _is_sacrifice(board_before, board_after, move)
    keeps_edge = eval_after.cp * side_sign >= 120 or win_after >= 55

    if is_sac and win_drop <= 6 and keeps_edge and eval_before.mate is None:
        return "brilliant"
    if played_best and margin >= 110 and win_after >= 45:
        return "great"
    if win_before >= 72 and win_drop >= 14 and (eval_before.mate is not None or win_after < 62):
        if win_drop < 28:
            return "miss"
    if eval_before.mate is None and eval_after.mate is not None and (eval_after.mate > 0) != (side_sign > 0):
        return "blunder"
    if played_best or win_drop <= 1.2:
        return "best"
    if win_drop <= 4.5:
        return "excellent"
    if win_drop <= 9.5:
        return "good"
    if win_drop <= 16.0:
        return "inaccuracy"
    if win_drop <= 25.0:
        return "mistake"
    return "blunder"


def _coach_copy(cls: str, san: str, best_san: str, e_before: str, e_after: str, opening: str) -> Tuple[str, str]:
    if cls == "book":
        return (opening or f"{san} is book theory", f"Standard opening move in the {opening or 'opening'}.")
    if cls == "brilliant":
        return (f"{san} is Brilliant!", f"A bold piece sacrifice keeping strong initiative ({e_after}).")
    if cls == "great":
        return (f"{san} is a Great move!", f"A crucial move that secures the position ({e_after}).")
    if cls == "best":
        return (f"{san} is the best move", f"Top engine choice keeping maximum control ({e_after}).")
    if cls == "excellent":
        return (f"{san} is excellent", f"Nearly matches {best_san or san} ({e_after}).")
    if cls == "good":
        return (f"{san} is a good move", f"Solid move; {best_san} was slightly stronger.")
    if cls == "inaccuracy":
        return (f"{san} is an inaccuracy", f"Eval slipped {e_before} -> {e_after}. Better was {best_san}.")
    if cls == "mistake":
        return (f"{san} is a mistake", f"Eval dropped {e_before} -> {e_after}. Look at {best_san}.")
    if cls == "miss":
        return ("Missed opportunity", f"{san} let a winning chance slip ({e_before} -> {e_after}). Best was {best_san}.")
    return (f"{san} is a blunder", f"Major swing from {e_before} to {e_after}. {best_san} was essential.")


def review_pgn(
    pgn_text: str,
    depth: int = 2,
    title_override: Optional[str] = None,
    on_progress: Optional[Callable[[int, int, str], None]] = None,
    should_cancel: Optional[Callable[[], bool]] = None,
) -> Optional[GameReviewReport]:
    game = chess.pgn.read_game(io.StringIO(pgn_text))
    if game is None:
        raise ValueError("Could not parse PGN text.")

    mainline = list(game.mainline_moves())
    if not mainline:
        raise ValueError("This PGN contains no legal moves.")

    headers = game.headers
    white = headers.get("White", "White")
    black = headers.get("Black", "Black")
    result = headers.get("Result", "*")
    date = headers.get("Date", "")
    opening = headers.get("Opening", "")
    eco = headers.get("ECO", "")

    board = game.board()
    starting_fen = board.fen()

    w_counts = {k: 0 for k in CLASSIFICATION_ORDER}
    b_counts = {k: 0 for k in CLASSIFICATION_ORDER}
    w_accs: List[float] = []
    b_accs: List[float] = []
    analyzed: List[AnalyzedMove] = []
    san_so_far: List[str] = []

    prev_eval = analyze_position(board, depth=depth, max_time_s=0.18)
    total = len(mainline)

    for idx, move in enumerate(mainline):
        if should_cancel and should_cancel():
            return None

        fen_before = board.fen()
        board_before = board.copy(stack=False)
        is_white = board.turn == chess.WHITE
        move_number = (idx // 2) + 1
        san = board.san(move)

        board.push(move)
        fen_after = board.fen()
        board_after = board.copy(stack=False)
        san_so_far.append(san)

        book = lookup_opening(san_so_far) if idx < 16 else None
        if book:
            eco, opening, is_exact = book
        else:
            is_exact = False
        is_book = is_exact or (idx < 6 and book is not None)

        eval_after = analyze_position(board, depth=depth, max_time_s=0.22 if depth >= 3 else 0.14)
        wp_w_before = cp_to_win_prob_white(prev_eval.cp, prev_eval.mate)
        wp_w_after = cp_to_win_prob_white(eval_after.cp, eval_after.mate)

        wp_before = wp_w_before if is_white else 100.0 - wp_w_before
        wp_after = wp_w_after if is_white else 100.0 - wp_w_after
        win_drop = max(0.0, wp_before - wp_after)
        acc = 100.0 if is_book else win_drop_to_accuracy(win_drop)

        cls = classify_move(
            board_before, board_after, move, san, is_book, prev_eval, eval_after, win_drop, wp_before, wp_after
        )

        if is_white:
            w_counts[cls] += 1
            w_accs.append(acc)
        else:
            b_counts[cls] += 1
            b_accs.append(acc)

        e_before = format_eval(prev_eval.cp, prev_eval.mate)
        e_after = format_eval(eval_after.cp, eval_after.mate)
        best_san = prev_eval.best_san or san
        headline, body = _coach_copy(cls, san, best_san, e_before, e_after, opening)

        phase = "opening" if move_number <= 10 else ("endgame" if len(board.piece_map()) <= 12 else "middlegame")
        analyzed.append(
            AnalyzedMove(
                ply=idx + 1,
                move_number=move_number,
                is_white=is_white,
                san=san,
                uci=move.uci(),
                from_sq=chess.square_name(move.from_square),
                to_sq=chess.square_name(move.to_square),
                fen_before=fen_before,
                fen_after=fen_after,
                eval_before_cp=prev_eval.cp,
                eval_after_cp=eval_after.cp,
                mate_before=prev_eval.mate,
                mate_after=eval_after.mate,
                win_prob_before=wp_before,
                win_prob_after=wp_after,
                win_drop=win_drop,
                accuracy=acc,
                classification=cls,
                best_move_san=best_san,
                best_from_sq=chess.square_name(prev_eval.best_move.from_square) if prev_eval.best_move else "",
                best_to_sq=chess.square_name(prev_eval.best_move.to_square) if prev_eval.best_move else "",
                pv_san=prev_eval.pv_san,
                coach_headline=headline,
                coach_body=body,
                phase=phase,
            )
        )
        prev_eval = eval_after
        if on_progress:
            on_progress(idx + 1, total, san)

    w_acc = round(sum(w_accs) / len(w_accs), 1) if w_accs else 0.0
    b_acc = round(sum(b_accs) / len(b_accs), 1) if b_accs else 0.0
    w_est = int(450 + (max(20.0, w_acc) / 100.0) ** 2.2 * 2350)
    b_est = int(450 + (max(20.0, b_acc) / 100.0) ** 2.2 * 2350)

    return GameReviewReport(
        title=title_override or f"{white} vs {black}",
        white_name=white,
        black_name=black,
        result=result,
        date=date,
        opening_name=opening or "Standard Game",
        eco=eco,
        pgn=pgn_text,
        starting_fen=starting_fen,
        moves=analyzed,
        white_accuracy=w_acc,
        black_accuracy=b_acc,
        white_est_rating=w_est,
        black_est_rating=b_est,
        white_counts=w_counts,
        black_counts=b_counts,
    )
