import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Shared server-side Gemini client
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const COACH_SYSTEM_INSTRUCTION = `You are a warm, insightful Chess Grandmaster Coach reviewing a player's game (inspired by the clarity and encouragement of Chess.com Game Review).
Rules:
- Speak directly, clearly, and concisely in natural English.
- Focus on concrete positional and tactical ideas (hanging pieces, forks, pins, king safety, center control, piece activity, passed pawns, tempo, mate threats).
- Reference the exact moves provided (SAN notation) without inventing illegal moves.
- Never mention being an AI language model, APIs, JSON, prompts, or system instructions.
- Keep your coaching tone encouraging, sharp, and practical—like a real chess coach sitting across the board.`;

function parseUpstreamError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string };
  const msg = errObj?.message || 'Unexpected error communicating with the coaching service.';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || errObj?.status === 403) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets to enable AI Coach commentary.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    return {
      status: 429,
      message: 'Rate limit reached for AI Coach commentary. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: msg };
}

function safeJsonParse<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    const trimmed = text.trim();
    const cleaned = trimmed.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, coachConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

// Safe proxy for public Chess.com player games API
const usernameSchema = z
  .string()
  .trim()
  .min(1)
  .max(30)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Username may only contain letters, numbers, hyphens, and underscores.');

const archiveUrlSchema = z
  .string()
  .regex(/^https:\/\/api\.chess\.com\/pub\/player\/[a-zA-Z0-9_-]+\/games\/\d{4}\/\d{2}$/);

app.get('/api/chesscom/games', async (req, res) => {
  const parsedUser = usernameSchema.safeParse(req.query.username);
  if (!parsedUser.success) {
    res.status(400).json({ error: parsedUser.error.issues[0]?.message || 'Invalid Chess.com username.' });
    return;
  }

  const username = parsedUser.data.toLowerCase();
  const headers = {
    'User-Agent': 'RookSight/1.0 (contact: chess-review-app)',
    Accept: 'application/json',
  };

  try {
    const profileRes = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username)}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });

    if (profileRes.status === 404) {
      res.status(404).json({ error: `Chess.com player "${parsedUser.data}" was not found.` });
      return;
    }

    const profileData = profileRes.ok ? ((await profileRes.json()) as { username?: string; avatar?: string; country?: string; title?: string }) : null;

    const archivesRes = await fetch(
      `https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`,
      { headers, signal: AbortSignal.timeout(8000) }
    );

    if (!archivesRes.ok) {
      res.status(archivesRes.status === 404 ? 404 : 502).json({
        error: `Could not load game archives for "${parsedUser.data}".`,
      });
      return;
    }

    const archivesJson = (await archivesRes.json()) as { archives?: string[] };
    const archives = Array.isArray(archivesJson.archives) ? archivesJson.archives : [];

    if (archives.length === 0) {
      res.json({
        player: {
          username: profileData?.username || parsedUser.data,
          avatar: profileData?.avatar || null,
          title: profileData?.title || null,
        },
        archives: [],
        selectedArchive: null,
        games: [],
      });
      return;
    }

    const requestedArchive = typeof req.query.archive === 'string' ? req.query.archive : '';
    const latestArchive = archives[archives.length - 1];
    const targetArchive =
      requestedArchive && archiveUrlSchema.safeParse(requestedArchive).success && archives.includes(requestedArchive)
        ? requestedArchive
        : latestArchive;

    const gamesRes = await fetch(targetArchive, {
      headers,
      signal: AbortSignal.timeout(10000),
    });

    if (!gamesRes.ok) {
      res.status(502).json({ error: 'Failed to retrieve games from Chess.com.' });
      return;
    }

    const gamesJson = (await gamesRes.json()) as { games?: Array<Record<string, unknown>> };
    const rawGames = Array.isArray(gamesJson.games) ? gamesJson.games : [];

    // Filter to standard chess with PGN available, newest first, up to 40 games
    const games = rawGames
      .filter((g) => g.rules === 'chess' && typeof g.pgn === 'string' && (g.pgn as string).length > 10)
      .slice(-40)
      .reverse()
      .map((g) => {
        const white = (g.white || {}) as { username?: string; rating?: number; result?: string };
        const black = (g.black || {}) as { username?: string; rating?: number; result?: string };
        const pgn = String(g.pgn || '');
        const ecoMatch = pgn.match(/\[ECO\s+"([^"]+)"\]/);
        const ecoUrlMatch = pgn.match(/\[ECOUrl\s+"https:\/\/www\.chess\.com\/openings\/([^"]+)"\]/);
        const openingName = ecoUrlMatch
          ? ecoUrlMatch[1].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 64)
          : '';
        return {
          id: String(g.uuid || g.url || `${white.username}-${black.username}-${g.end_time}`),
          url: typeof g.url === 'string' ? g.url : undefined,
          endTime: typeof g.end_time === 'number' ? g.end_time * 1000 : Date.now(),
          timeClass: typeof g.time_class === 'string' ? g.time_class : 'rapid',
          timeControl: typeof g.time_control === 'string' ? g.time_control : '',
          rated: Boolean(g.rated),
          white: {
            username: white.username || 'White',
            rating: white.rating || 0,
            result: white.result || '',
          },
          black: {
            username: black.username || 'Black',
            rating: black.rating || 0,
            result: black.result || '',
          },
          eco: ecoMatch ? ecoMatch[1] : '',
          openingName,
          pgn,
        };
      });

    res.json({
      player: {
        username: profileData?.username || parsedUser.data,
        avatar: profileData?.avatar || null,
        title: profileData?.title || null,
      },
      archives: archives.slice(-12).reverse(),
      selectedArchive: targetArchive,
      games,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Network error';
    res.status(502).json({
      error: `Unable to reach Chess.com right now (${errMsg}). You can also paste any PGN directly.`,
    });
  }
});

// AI Coach per-move explanation & follow-up Q&A
const explainSchema = z.object({
  fen: z.string().min(5).max(120),
  fenBefore: z.string().min(5).max(120),
  moveSan: z.string().min(1).max(16),
  playedBy: z.enum(['White', 'Black']),
  moveNumber: z.number().int().min(1).max(400),
  classification: z.string().min(1).max(32),
  evalBefore: z.string().max(24),
  evalAfter: z.string().max(24),
  bestMoveSan: z.string().max(16).optional(),
  pvSan: z.array(z.string().max(16)).max(10).optional(),
  openingName: z.string().max(120).optional(),
  recentMoves: z.string().max(300).optional(),
  question: z.string().max(400).optional(),
});

app.post('/api/coach/explain', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to unlock live AI Coach analysis.',
    });
    return;
  }

  const parsed = explainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid move explanation request.' });
    return;
  }

  const d = parsed.data;
  const prompt = d.question
    ? `A chess student is reviewing move ${d.moveNumber}${d.playedBy === 'Black' ? '...' : '.'} ${d.moveSan} (${d.classification}).
Position BEFORE move (FEN): ${d.fenBefore}
Position AFTER move (FEN): ${d.fen}
Evaluation: ${d.evalBefore} -> ${d.evalAfter}
Engine best move: ${d.bestMoveSan || d.moveSan}
Engine continuation: ${(d.pvSan || []).join(' ')}
Opening: ${d.openingName || 'Not specified'}
Recent moves: ${d.recentMoves || 'Start of game'}

Student's question: "${d.question}"

Answer clearly in 2-4 crisp sentences as a friendly chess coach.`
    : `Explain this chess move like Chess.com's Game Review Coach:
Move: ${d.moveNumber}${d.playedBy === 'Black' ? '...' : '.'} ${d.moveSan} by ${d.playedBy}
Classification: ${d.classification}
Position BEFORE move (FEN): ${d.fenBefore}
Position AFTER move (FEN): ${d.fen}
Evaluation: ${d.evalBefore} -> ${d.evalAfter}
Engine best move: ${d.bestMoveSan || d.moveSan}
Engine continuation: ${(d.pvSan || []).join(' ')}
Opening: ${d.openingName || 'Not specified'}
Recent moves: ${d.recentMoves || 'Start of game'}`;

  try {
    if (d.question) {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({
        explanation: interaction.output_text?.trim() || 'That is a sharp question—examine the piece activity and king safety in this position.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            explanation: {
              type: 'string',
              description: '2-3 crisp sentences explaining what this move did, why it earned its classification, and the concrete tactical or positional reason.',
            },
            keyIdea: {
              type: 'string',
              description: 'A short 4-8 word takeaway motif (e.g., "Pinned knight loses central control").',
            },
            betterIdea: {
              type: 'string',
              description: 'One short sentence explaining why the best move was stronger, or empty string if the played move was already best/book.',
            },
          },
          required: ['explanation', 'keyIdea', 'betterIdea'],
        },
      },
    });

    const data = safeJsonParse(interaction.output_text, {
      explanation: interaction.output_text?.trim() || 'Focus on piece coordination and tactical threats around the king.',
      keyIdea: '',
      betterIdea: '',
    });

    res.json(data);
  } catch (error) {
    const parsedErr = parseUpstreamError(error);
    res.status(parsedErr.status).json({ error: parsedErr.message });
  }
});

// AI Coach full game summary report
const summarySchema = z.object({
  whiteName: z.string().max(80),
  blackName: z.string().max(80),
  result: z.string().max(16),
  openingName: z.string().max(120),
  whiteAccuracy: z.number().min(0).max(100),
  blackAccuracy: z.number().min(0).max(100),
  whiteCounts: z.record(z.string(), z.number()),
  blackCounts: z.record(z.string(), z.number()),
  keyMoments: z.array(
    z.object({
      moveNumber: z.number(),
      side: z.string(),
      san: z.string(),
      classification: z.string(),
      evalSwing: z.string(),
      bestSan: z.string().optional(),
    })
  ).max(10),
  pgnSnippet: z.string().max(3000),
});

app.post('/api/coach/summary', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate AI Coach summaries.',
    });
    return;
  }

  const parsed = summarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid game summary request.' });
    return;
  }

  const g = parsed.data;
  const prompt = `Write a concise, insightful post-game review report for this chess game:
White: ${g.whiteName} (${g.whiteAccuracy.toFixed(1)}% accuracy) — counts: ${JSON.stringify(g.whiteCounts)}
Black: ${g.blackName} (${g.blackAccuracy.toFixed(1)}% accuracy) — counts: ${JSON.stringify(g.blackCounts)}
Result: ${g.result}
Opening: ${g.openingName}
Key Moments: ${g.keyMoments.map((k) => `${k.moveNumber}${k.side === 'Black' ? '...' : '.'}${k.san} [${k.classification}, ${k.evalSwing}${k.bestSan ? `, best ${k.bestSan}` : ''}]`).join('; ')}
Moves: ${g.pgnSnippet.slice(0, 1500)}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string', description: 'Punchy 5-9 word game title summarizing the story of the game.' },
            overview: { type: 'string', description: '2-3 crisp sentences describing how the game unfolded and what decided it.' },
            whiteTakeaway: { type: 'string', description: '1-2 sentences highlighting what White did well or should improve.' },
            blackTakeaway: { type: 'string', description: '1-2 sentences highlighting what Black did well or should improve.' },
            studyTip: { type: 'string', description: 'One concrete actionable drill or chess concept to study next.' },
          },
          required: ['headline', 'overview', 'whiteTakeaway', 'blackTakeaway', 'studyTip'],
        },
      },
    });

    const data = safeJsonParse(interaction.output_text, {
      headline: 'Decisive Battle in the Center',
      overview: interaction.output_text?.trim() || 'Both players battled for the initiative before key tactical moments tipped the balance.',
      whiteTakeaway: 'Review the middlegame tactics to keep the initiative.',
      blackTakeaway: 'Look for active counterplay before the position locks up.',
      studyTip: 'Practice spotting undefended pieces and forcing checks before every move.',
    });

    res.json(data);
  } catch (error) {
    const parsedErr = parseUpstreamError(error);
    res.status(parsedErr.status).json({ error: parsedErr.message });
  }
});

// Mount Vite dev server in development or static dist in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RookSight: AI Chess Analysis server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
