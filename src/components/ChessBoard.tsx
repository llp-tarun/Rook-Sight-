import React, { useMemo, useState, useRef } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { BoardThemeId, MoveClassification } from '../types/chess';
import { ChessPiece } from './ChessPieces';
import { ClassificationBadge } from './ClassificationBadge';

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

export const BOARD_THEMES: Record<
  BoardThemeId,
  { name: string; light: string; dark: string; lastLight: string; lastDark: string; coordLight: string; coordDark: string }
> = {
  green: {
    name: 'Classic',
    light: '#ebecd0',
    dark: '#739552',
    lastLight: '#f5f682',
    lastDark: '#b9ca43',
    coordLight: '#739552',
    coordDark: '#ebecd0',
  },
  wood: {
    name: 'Walnut',
    light: '#e8d0aa',
    dark: '#a87447',
    lastLight: '#f0df78',
    lastDark: '#c9a646',
    coordLight: '#8c5e35',
    coordDark: '#f0dcc0',
  },
  slate: {
    name: 'Slate',
    light: '#dcdde1',
    dark: '#6d7785',
    lastLight: '#d8e396',
    lastDark: '#879e69',
    coordLight: '#5a6370',
    coordDark: '#eceef2',
  },
  marine: {
    name: 'Marine',
    light: '#d9e4ee',
    dark: '#527da3',
    lastLight: '#f0ee8c',
    lastDark: '#87af6c',
    coordLight: '#456a8c',
    coordDark: '#e4eef7',
  },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToGrid(sq: string, flipped: boolean): { col: number; row: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  if (flipped) {
    return { col: 7 - fileIdx, row: 7 - rankIdx };
  }
  return { col: fileIdx, row: rankIdx };
}

interface ChessBoardProps {
  fen: string;
  flipped: boolean;
  theme: BoardThemeId;
  lastMove?: { from: string; to: string } | null;
  classification?: MoveClassification | null;
  bestMoveArrow?: { from: string; to: string } | null;
  showBestArrow?: boolean;
  interactive?: boolean;
  onAttemptMove?: (from: string, to: string, promotion?: PieceSymbol) => boolean;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  flipped,
  theme,
  lastMove,
  classification,
  bestMoveArrow,
  showBestArrow = true,
  interactive = true,
  onAttemptMove,
}) => {
  const palette = BOARD_THEMES[theme];
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [arrowStart, setArrowStart] = useState<string | null>(null);
  const [highlightedSquares, setHighlightedSquares] = useState<Record<string, boolean>>({});
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string; color: Color } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const boardMatrix = chess.board();
  const inCheck = chess.isCheck();
  const turn = chess.turn();

  const checkKingSquare = useMemo(() => {
    if (!inCheck) return null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = boardMatrix[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [inCheck, boardMatrix, turn]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<string, boolean>();
    const map = new Map<string, boolean>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [selectedSquare, chess, interactive]);

  const clearAnnotations = () => {
    setUserArrows([]);
    setHighlightedSquares({});
  };

  const tryMove = (from: string, to: string) => {
    if (!interactive || !onAttemptMove) return;
    const moves = chess.moves({ square: from as Square, verbose: true });
    const match = moves.find((m) => m.to === to);
    if (!match) return;

    if (match.promotion) {
      setPendingPromotion({ from, to, color: chess.turn() });
      return;
    }

    const accepted = onAttemptMove(from, to);
    setSelectedSquare(null);
    if (accepted) clearAnnotations();
  };

  const handleSquareClick = (sq: string) => {
    if (Object.keys(highlightedSquares).length > 0 || userArrows.length > 0) {
      clearAnnotations();
    }
    if (!interactive || !onAttemptMove) return;

    if (selectedSquare && selectedSquare !== sq) {
      if (legalTargets.has(sq)) {
        tryMove(selectedSquare, sq);
        return;
      }
    }

    const piece = chess.get(sq as Square);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare((prev) => (prev === sq ? null : sq));
    } else {
      setSelectedSquare(null);
    }
  };

  const handleDragStart = (sq: string, e: React.DragEvent) => {
    if (!interactive || !onAttemptMove) {
      e.preventDefault();
      return;
    }
    const piece = chess.get(sq as Square);
    if (!piece || piece.color !== chess.turn()) {
      e.preventDefault();
      return;
    }
    setDragFrom(sq);
    setSelectedSquare(sq);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (sq: string, e: React.DragEvent) => {
    e.preventDefault();
    if (dragFrom && dragFrom !== sq) {
      tryMove(dragFrom, sq);
    }
    setDragFrom(null);
  };

  const handleRightMouseDown = (sq: string, e: React.MouseEvent) => {
    if (e.button !== 2) return;
    e.preventDefault();
    setArrowStart(sq);
  };

  const handleRightMouseUp = (sq: string, e: React.MouseEvent) => {
    if (e.button !== 2 || !arrowStart) return;
    e.preventDefault();
    if (arrowStart === sq) {
      setHighlightedSquares((prev) => ({ ...prev, [sq]: !prev[sq] }));
    } else {
      setUserArrows((prev) => {
        const exists = prev.some((a) => a.from === arrowStart && a.to === sq);
        if (exists) return prev.filter((a) => !(a.from === arrowStart && a.to === sq));
        return [...prev, { from: arrowStart, to: sq, color: '#f59e0b' }];
      });
    }
    setArrowStart(null);
  };

  const allArrows: BoardArrow[] = [];
  if (showBestArrow && bestMoveArrow && bestMoveArrow.from && bestMoveArrow.to && bestMoveArrow.from !== bestMoveArrow.to) {
    allArrows.push({ from: bestMoveArrow.from, to: bestMoveArrow.to, color: '#81b64c' });
  }
  allArrows.push(...userArrows);

  const badgePos =
    lastMove && classification ? squareToGrid(lastMove.to, flipped) : null;

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  return (
    <div
      ref={boardRef}
      className="relative w-full aspect-square select-none rounded-[6px] overflow-hidden shadow-[0_10px_32px_rgba(0,0,0,0.45)] border border-[#3b3935]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {displayRanks.map((rank, rIdx) =>
          displayFiles.map((file, cIdx) => {
            const sq = `${file}${rank}`;
            const fileOrig = FILES.indexOf(file);
            const rankOrig = RANKS.indexOf(rank);
            const isLight = (fileOrig + rankOrig) % 2 === 0;
            const piece = boardMatrix[rankOrig][fileOrig];

            const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isSelected = selectedSquare === sq;
            const isCheckSq = checkKingSquare === sq;
            const isLegalCapture = legalTargets.get(sq) === true;
            const isLegalEmpty = legalTargets.get(sq) === false;
            const isRightHighlighted = highlightedSquares[sq];

            let bg = isLight ? palette.light : palette.dark;
            if (isLast || isSelected) {
              bg = isLight ? palette.lastLight : palette.lastDark;
            }

            return (
              <div
                key={sq}
                data-square={sq}
                onClick={() => handleSquareClick(sq)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(sq, e)}
                onMouseDown={(e) => handleRightMouseDown(sq, e)}
                onMouseUp={(e) => handleRightMouseUp(sq, e)}
                className="relative flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: bg }}
              >
                {/* Right-click annotation highlight */}
                {isRightHighlighted && (
                  <div className="absolute inset-0 bg-[#ef6c57]/55 pointer-events-none" />
                )}

                {/* King in check radial glow */}
                {isCheckSq && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: 'radial-gradient(circle, rgba(235,54,48,0.9) 0%, rgba(235,54,48,0.35) 55%, rgba(235,54,48,0) 78%)',
                    }}
                  />
                )}

                {/* Coordinates */}
                {cIdx === 0 && (
                  <span
                    className="absolute top-[3px] left-[4px] text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none"
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                  >
                    {rank}
                  </span>
                )}
                {rIdx === 7 && (
                  <span
                    className="absolute bottom-[2px] right-[4px] text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none"
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                  >
                    {file}
                  </span>
                )}

                {/* Piece SVG */}
                {piece && (
                  <div
                    draggable={interactive && piece.color === turn}
                    onDragStart={(e) => handleDragStart(sq, e)}
                    onDragEnd={() => setDragFrom(null)}
                    className="relative z-10 w-[88%] h-[88%] transition-transform duration-150 ease-out active:scale-105 cursor-grab active:cursor-grabbing"
                  >
                    <ChessPiece color={piece.color} type={piece.type} />
                  </div>
                )}

                {/* Legal move indicator */}
                {isLegalEmpty && (
                  <div className="absolute z-20 w-[28%] h-[28%] rounded-full bg-black/22 pointer-events-none" />
                )}
                {isLegalCapture && (
                  <div className="absolute inset-0 z-20 rounded-full border-[5px] border-black/22 pointer-events-none" />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* SVG Arrow Layer */}
      {allArrows.length > 0 && (
        <svg viewBox="0 0 800 800" className="absolute inset-0 w-full h-full pointer-events-none z-20">
          {allArrows.map((arrow, idx) => {
            const from = squareToGrid(arrow.from, flipped);
            const to = squareToGrid(arrow.to, flipped);
            const x1 = from.col * 100 + 50;
            const y1 = from.row * 100 + 50;
            const x2 = to.col * 100 + 50;
            const y2 = to.row * 100 + 50;
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 10) return null;

            const ux = dx / len;
            const uy = dy / len;
            const headLen = 30;
            const headHalf = 19;
            const shaftHalf = 8.5;
            const startOffset = 22;
            const sx = x1 + ux * startOffset;
            const sy = y1 + uy * startOffset;
            const bx = x2 - ux * headLen;
            const by = y2 - uy * headLen;
            const px = -uy;
            const py = ux;

            const pts = [
              `${sx + px * shaftHalf},${sy + py * shaftHalf}`,
              `${bx + px * shaftHalf},${by + py * shaftHalf}`,
              `${bx + px * headHalf},${by + py * headHalf}`,
              `${x2},${y2}`,
              `${bx - px * headHalf},${by - py * headHalf}`,
              `${bx - px * shaftHalf},${by - py * shaftHalf}`,
              `${sx - px * shaftHalf},${sy - py * shaftHalf}`,
            ].join(' ');

            return (
              <polygon
                key={`${arrow.from}-${arrow.to}-${idx}`}
                points={pts}
                fill={arrow.color}
                fillOpacity={0.82}
              />
            );
          })}
        </svg>
      )}

      {/* Move classification badge anchored to top-right corner of destination square */}
      {badgePos && classification && (
        <div
          className="absolute z-30 pointer-events-none transition-opacity duration-150"
          style={{
            left: `calc(${(badgePos.col + 1) * 12.5}% - 13px)`,
            top: `calc(${badgePos.row * 12.5}% - 5px)`,
          }}
        >
          <ClassificationBadge classification={classification} size="md" className="ring-2 ring-[#262522]" />
        </div>
      )}

      {/* Inline pawn promotion picker */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-40 bg-black/55 flex items-center justify-center">
          <div className="bg-[#262522] border border-[#4a4742] rounded-lg p-3 shadow-xl flex items-center gap-2">
            {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  const accepted = onAttemptMove?.(pendingPromotion.from, pendingPromotion.to, p);
                  setPendingPromotion(null);
                  setSelectedSquare(null);
                  if (accepted) clearAnnotations();
                }}
                className="w-14 h-14 p-1.5 rounded-md bg-[#3c3a37] hover:bg-[#4e4b47] transition-colors flex items-center justify-center cursor-pointer"
                aria-label={`Promote to ${p}`}
              >
                <ChessPiece color={pendingPromotion.color} type={p} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
