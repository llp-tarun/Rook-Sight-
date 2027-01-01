// Curated opening book mapping space-separated SAN prefixes to ECO code and name.
export interface OpeningEntry {
  eco: string;
  name: string;
  moves: string;
}

export const OPENING_BOOK: OpeningEntry[] = [
  // Open Games (1.e4 e5)
  { eco: 'C20', name: "King's Pawn Game", moves: 'e4 e5' },
  { eco: 'C21', name: 'Center Game', moves: 'e4 e5 d4 exd4' },
  { eco: 'C23', name: "Bishop's Opening", moves: 'e4 e5 Bc4' },
  { eco: 'C25', name: 'Vienna Game', moves: 'e4 e5 Nc3' },
  { eco: 'C30', name: "King's Gambit", moves: 'e4 e5 f4' },
  { eco: 'C33', name: "King's Gambit Accepted", moves: 'e4 e5 f4 exf4' },
  { eco: 'C33', name: "King's Gambit, Bishop's Gambit", moves: 'e4 e5 f4 exf4 Bc4' },
  { eco: 'C33', name: "King's Gambit, Immortal Variation", moves: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6' },
  { eco: 'C40', name: "King's Knight Opening", moves: 'e4 e5 Nf3' },
  { eco: 'C41', name: 'Philidor Defense', moves: 'e4 e5 Nf3 d6' },
  { eco: 'C41', name: 'Philidor Defense, Morphy Variation', moves: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5' },
  { eco: 'C42', name: "Petrov's Defense", moves: 'e4 e5 Nf3 Nf6' },
  { eco: 'C44', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4' },
  { eco: 'C45', name: 'Scotch Game, Main Line', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C46', name: 'Three Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3' },
  { eco: 'C47', name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C50', name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C51', name: 'Evans Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
  { eco: 'C52', name: 'Evans Gambit Accepted', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4' },
  { eco: 'C53', name: 'Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5' },
  { eco: 'C54', name: 'Giuoco Piano, Main Line', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4' },
  { eco: 'C55', name: 'Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C57', name: 'Fried Liver Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7' },
  { eco: 'C60', name: 'Ruy Lopez', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', name: 'Ruy Lopez, Berlin Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C70', name: 'Ruy Lopez, Morphy Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  { eco: 'C78', name: 'Ruy Lopez, Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O' },
  { eco: 'C84', name: 'Ruy Lopez, Closed Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7' },
  { eco: 'C88', name: 'Ruy Lopez, Closed Main Line', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3' },
  { eco: 'C89', name: 'Ruy Lopez, Marshall Attack', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5' },

  // Semi-Open Games
  { eco: 'B00', name: "King's Pawn Opening", moves: 'e4' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: 'e4 d5' },
  { eco: 'B01', name: 'Scandinavian Defense, Main Line', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5' },
  { eco: 'B02', name: "Alekhine's Defense", moves: 'e4 Nf6' },
  { eco: 'B06', name: 'Modern Defense', moves: 'e4 g6' },
  { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6 d4 Nf6 Nc3' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: 'e4 c6' },
  { eco: 'B12', name: 'Caro-Kann, Advance Variation', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B13', name: 'Caro-Kann, Exchange Variation', moves: 'e4 c6 d4 d5 exd5 cxd5' },
  { eco: 'B18', name: 'Caro-Kann, Classical Variation', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  { eco: 'C00', name: 'French Defense', moves: 'e4 e6' },
  { eco: 'C01', name: 'French Defense, Exchange', moves: 'e4 e6 d4 d5 exd5 exd5' },
  { eco: 'C02', name: 'French Defense, Advance', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C10', name: 'French Defense, Main Line', moves: 'e4 e6 d4 d5 Nc3' },
  { eco: 'C11', name: 'French Defense, Classical', moves: 'e4 e6 d4 d5 Nc3 Nf6' },
  { eco: 'C18', name: 'French Defense, Winawer', moves: 'e4 e6 d4 d5 Nc3 Bb4' },

  // Sicilian Defense
  { eco: 'B20', name: 'Sicilian Defense', moves: 'e4 c5' },
  { eco: 'B21', name: 'Sicilian, Smith-Morra Gambit', moves: 'e4 c5 d4 cxd4 c3' },
  { eco: 'B22', name: 'Sicilian, Alapin Variation', moves: 'e4 c5 c3' },
  { eco: 'B23', name: 'Closed Sicilian', moves: 'e4 c5 Nc3' },
  { eco: 'B27', name: 'Sicilian Defense, Open', moves: 'e4 c5 Nf3' },
  { eco: 'B30', name: 'Sicilian, Rossolimo Variation', moves: 'e4 c5 Nf3 Nc6 Bb5' },
  { eco: 'B32', name: 'Sicilian, Open', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4' },
  { eco: 'B33', name: 'Sicilian, Sveshnikov', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5' },
  { eco: 'B35', name: 'Sicilian, Accelerated Dragon', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6' },
  { eco: 'B50', name: 'Sicilian Defense', moves: 'e4 c5 Nf3 d6' },
  { eco: 'B54', name: 'Sicilian, Open Main Line', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3' },
  { eco: 'B70', name: 'Sicilian, Dragon Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6' },
  { eco: 'B80', name: 'Sicilian, Scheveningen', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6' },
  { eco: 'B90', name: 'Sicilian, Najdorf Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },

  // Closed Games (1.d4)
  { eco: 'D00', name: "Queen's Pawn Game", moves: 'd4' },
  { eco: 'D00', name: "Queen's Pawn Game", moves: 'd4 d5' },
  { eco: 'D02', name: 'London System', moves: 'd4 d5 Nf3 Nf6 Bf4' },
  { eco: 'D02', name: 'London System', moves: 'd4 Nf6 Nf3 g6 Bf4' },
  { eco: 'D02', name: 'London System', moves: 'd4 d5 Bf4' },
  { eco: 'D06', name: "Queen's Gambit", moves: 'd4 d5 c4' },
  { eco: 'D10', name: 'Slav Defense', moves: 'd4 d5 c4 c6' },
  { eco: 'D15', name: 'Slav Defense, Main Line', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6' },
  { eco: 'D35', name: "QGD, Exchange Variation", moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5' },
  { eco: 'D37', name: "QGD, Classical", moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3' },
  { eco: 'D43', name: 'Semi-Slav Defense', moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 c6' },

  // Indian Defenses
  { eco: 'A45', name: 'Indian Defense', moves: 'd4 Nf6' },
  { eco: 'A50', name: 'Indian Game', moves: 'd4 Nf6 c4' },
  { eco: 'A57', name: 'Benko Gambit', moves: 'd4 Nf6 c4 c5 d5 b5' },
  { eco: 'A80', name: 'Dutch Defense', moves: 'd4 f5' },
  { eco: 'D80', name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'D92', name: 'Grünfeld Defense, Russian System', moves: 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7' },
  { eco: 'D92', name: 'Grünfeld Defense, Game of the Century Line', moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5' },
  { eco: 'E12', name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E60', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6' },
  { eco: 'E61', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6 Nc3 Bg7' },
  { eco: 'E70', name: "King's Indian, Classical", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6' },
  { eco: 'E73', name: "King's Indian, Averbakh", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Be2 O-O Bg5' },
  { eco: 'E80', name: "King's Indian, Sämisch", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3' },
  { eco: 'E92', name: "King's Indian, Classical Main Line", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5' },

  // Flank Openings
  { eco: 'A04', name: 'Réti Opening', moves: 'Nf3' },
  { eco: 'A05', name: 'Réti Opening', moves: 'Nf3 Nf6' },
  { eco: 'A09', name: 'Réti Opening, Main Line', moves: 'Nf3 d5 c4' },
  { eco: 'A10', name: 'English Opening', moves: 'c4' },
  { eco: 'A15', name: 'Anglo-Indian Defense', moves: 'c4 Nf6' },
  { eco: 'A20', name: 'English Opening, Reversed Sicilian', moves: 'c4 e5' },
  { eco: 'A30', name: 'English Opening, Symmetrical', moves: 'c4 c5' },
  { eco: 'A00', name: 'Polish / Flank Opening', moves: 'b4' },
  { eco: 'A01', name: 'Nimzowitsch-Larsen Attack', moves: 'b3' },
  { eco: 'A02', name: "Bird's Opening", moves: 'f4' },
];

export interface BookMatch {
  eco: string;
  name: string;
  isExact: boolean;
}

export function lookupOpening(sanMoves: string[]): BookMatch | null {
  if (sanMoves.length === 0) return null;
  const line = sanMoves.join(' ');
  let bestMatch: BookMatch | null = null;
  let bestLen = 0;

  for (const entry of OPENING_BOOK) {
    if (line === entry.moves) {
      return { eco: entry.eco, name: entry.name, isExact: true };
    }
    if (line.startsWith(entry.moves + ' ') && entry.moves.length > bestLen) {
      bestLen = entry.moves.length;
      bestMatch = { eco: entry.eco, name: entry.name, isExact: false };
    }
  }
  return bestMatch;
}
