export interface SampleGame {
  id: string;
  title: string;
  subtitle: string;
  event: string;
  date: string;
  white: string;
  black: string;
  whiteRating: number;
  blackRating: number;
  result: string;
  eco: string;
  openingName: string;
  pgn: string;
}

export const SAMPLE_GAMES: SampleGame[] = [
  {
    id: 'opera-game-1858',
    title: 'The Opera Game',
    subtitle: 'Paul Morphy vs Duke of Brunswick & Count Isouard',
    event: 'Paris Opera House',
    date: '1858',
    white: 'Paul Morphy',
    black: 'Duke & Count',
    whiteRating: 2740,
    blackRating: 1620,
    result: '1-0',
    eco: 'C41',
    openingName: 'Philidor Defense',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke & Count"]
[Result "1-0"]
[ECO "C41"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'game-of-the-century-1956',
    title: 'The Game of the Century',
    subtitle: 'Donald Byrne vs 13-year-old Bobby Fischer',
    event: 'Rosenwald Memorial, New York',
    date: '1956',
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    whiteRating: 2510,
    blackRating: 2350,
    result: '0-1',
    eco: 'D92',
    openingName: 'Grünfeld Defense',
    pgn: `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[White "Donald Byrne"]
[Black "Bobby Fischer"]
[Result "0-1"]
[ECO "D92"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`,
  },
  {
    id: 'evergreen-game-1852',
    title: 'The Evergreen Game',
    subtitle: 'Adolf Anderssen vs Jean Dufresne',
    event: 'Berlin Casual',
    date: '1852',
    white: 'Adolf Anderssen',
    black: 'Jean Dufresne',
    whiteRating: 2680,
    blackRating: 2420,
    result: '1-0',
    eco: 'C52',
    openingName: 'Evans Gambit',
    pgn: `[Event "Berlin"]
[Site "Berlin GER"]
[Date "1852"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]
[ECO "C52"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`,
  },
];
