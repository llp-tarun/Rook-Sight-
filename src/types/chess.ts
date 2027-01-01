export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export type BoardThemeId = 'green' | 'wood' | 'slate' | 'marine';

export interface ClassificationMeta {
  id: MoveClassification;
  label: string;
  symbol: string;
  color: string;
  bgTint: string;
  description: string;
}

export const CLASSIFICATION_ORDER: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    id: 'brilliant',
    label: 'Brilliant',
    symbol: '!!',
    color: '#26c2a3',
    bgTint: 'rgba(38, 194, 163, 0.16)',
    description: 'A daring piece sacrifice that keeps or wins the advantage',
  },
  great: {
    id: 'great',
    label: 'Great',
    symbol: '!',
    color: '#5b9bd5',
    bgTint: 'rgba(91, 155, 213, 0.16)',
    description: 'The crucial move that turns or secures the position',
  },
  best: {
    id: 'best',
    label: 'Best',
    symbol: '★',
    color: '#81b64c',
    bgTint: 'rgba(129, 182, 76, 0.16)',
    description: 'The strongest move in the position',
  },
  excellent: {
    id: 'excellent',
    label: 'Excellent',
    symbol: '✓',
    color: '#96bc4b',
    bgTint: 'rgba(150, 188, 75, 0.14)',
    description: 'Nearly as strong as the best engine choice',
  },
  good: {
    id: 'good',
    label: 'Good',
    symbol: '•',
    color: '#95b776',
    bgTint: 'rgba(149, 183, 118, 0.12)',
    description: 'A solid, reasonable continuation',
  },
  book: {
    id: 'book',
    label: 'Book',
    symbol: 'B',
    color: '#d5a47d',
    bgTint: 'rgba(213, 164, 125, 0.15)',
    description: 'Established opening theory',
  },
  inaccuracy: {
    id: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f7c631',
    bgTint: 'rgba(247, 198, 49, 0.16)',
    description: 'Slightly weakens your position or gives up a small edge',
  },
  mistake: {
    id: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#e6912c',
    bgTint: 'rgba(230, 145, 44, 0.16)',
    description: 'Noticeably worsens your evaluation or lets tactics slip',
  },
  miss: {
    id: 'miss',
    label: 'Miss',
    symbol: '×',
    color: '#ff7769',
    bgTint: 'rgba(255, 119, 105, 0.16)',
    description: 'Overlooked a clear winning tactic or punishing reply',
  },
  blunder: {
    id: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#ca3431',
    bgTint: 'rgba(202, 52, 49, 0.18)',
    description: 'A severe mistake that hangs material or swings the game',
  },
};

export interface AnalyzedMove {
  ply: number; // 1-indexed half-move
  moveNumber: number;
  side: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  promotion?: string;
  captured?: string;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: boolean;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number; // from White's perspective
  evalAfterCp: number; // from White's perspective
  mateBefore?: number | null; // positive = White mates, negative = Black mates
  mateAfter?: number | null;
  winProbBefore: number; // for the moving side, 0..100
  winProbAfter: number; // for the moving side, 0..100
  winDrop: number; // winProbBefore - winProbAfter
  accuracy: number; // 0..100
  classification: MoveClassification;
  bestMoveSan: string;
  bestMoveFrom: string;
  bestMoveTo: string;
  pvSan: string[];
  coachHeadline: string;
  coachBody: string;
  openingName?: string;
  eco?: string;
  phase: 'opening' | 'middlegame' | 'endgame';
}

export interface PhaseAccuracy {
  opening: number | null;
  middlegame: number | null;
  endgame: number | null;
}

export interface GameReviewReport {
  id: string;
  title: string;
  whiteName: string;
  blackName: string;
  whiteRating?: number;
  blackRating?: number;
  result: string;
  date: string;
  event?: string;
  timeClass?: string;
  openingName: string;
  eco: string;
  pgn: string;
  startingFen: string;
  moves: AnalyzedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteEstimatedRating: number;
  blackEstimatedRating: number;
  whiteCounts: Record<MoveClassification, number>;
  blackCounts: Record<MoveClassification, number>;
  whitePhaseAccuracy: PhaseAccuracy;
  blackPhaseAccuracy: PhaseAccuracy;
  analyzedAt: number;
  depth: number;
  source: 'sample' | 'chesscom' | 'pgn';
  url?: string;
}

export interface ChessComGame {
  id: string;
  url?: string;
  endTime: number;
  timeClass: string;
  timeControl: string;
  rated: boolean;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
  eco: string;
  openingName: string;
  pgn: string;
}

export interface CoachExplanation {
  explanation: string;
  keyIdea: string;
  betterIdea: string;
}

export interface CoachSummary {
  headline: string;
  overview: string;
  whiteTakeaway: string;
  blackTakeaway: string;
  studyTip: string;
}

export interface EngineEvalResult {
  cp: number; // White's perspective
  mate: number | null; // positive = White mates
  bestMoveSan: string;
  bestMoveFrom: string;
  bestMoveTo: string;
  bestMovePromotion?: string;
  secondBestCp: number | null;
  pvSan: string[];
}
