import React, { useState, useRef } from 'react';
import { Search, Upload, Loader2, Play, ChevronRight, Globe } from 'lucide-react';
import { SAMPLE_GAMES } from '../data/sampleGames';
import type { ChessComGame } from '../types/chess';

interface ImportViewProps {
  onStartReview: (params: {
    pgn: string;
    depth: number;
    title?: string;
    timeClass?: string;
    source: 'sample' | 'chesscom' | 'pgn';
    url?: string;
  }) => void;
  isAnalyzing: boolean;
}

type SourceTab = 'chesscom' | 'pgn' | 'samples';

export const ImportView: React.FC<ImportViewProps> = ({ onStartReview, isAnalyzing }) => {
  const [tab, setTab] = useState<SourceTab>('chesscom');
  const [depth, setDepth] = useState<number>(2);

  // Chess.com lookup state
  const [username, setUsername] = useState('');
  const [loadingGames, setLoadingGames] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [fetchedGames, setFetchedGames] = useState<ChessComGame[]>([]);
  const [archives, setArchives] = useState<string[]>([]);
  const [selectedArchive, setSelectedArchive] = useState<string>('');
  const [playerLabel, setPlayerLabel] = useState<string>('');

  // PGN state
  const [pgnText, setPgnText] = useState('');
  const [pgnError, setPgnError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchChessComGames = async (userInput: string, archiveUrl?: string) => {
    const clean = userInput.trim();
    if (!clean) return;
    setLoadingGames(true);
    setLookupError(null);

    try {
      const qs = new URLSearchParams({ username: clean });
      if (archiveUrl) qs.set('archive', archiveUrl);
      const res = await fetch(`/api/chesscom/games?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Could not load games for that player.');
        setFetchedGames([]);
        return;
      }
      setPlayerLabel(data.player?.title ? `${data.player.title} ${data.player.username}` : data.player?.username || clean);
      setArchives(data.archives || []);
      setSelectedArchive(data.selectedArchive || '');
      setFetchedGames(data.games || []);
      if (!data.games || data.games.length === 0) {
        setLookupError('No standard chess games found for this month.');
      }
    } catch {
      setLookupError('Network error reaching the Chess.com lookup service.');
    } finally {
      setLoadingGames(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchChessComGames(username);
  };

  const handlePgnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pgnText.trim();
    if (!cleaned) {
      setPgnError('Paste a valid PGN before starting the review.');
      return;
    }
    setPgnError(null);
    onStartReview({ pgn: cleaned, depth, source: 'pgn' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setPgnText(text);
      setPgnError(null);
    };
    reader.readAsText(file);
  };

  const formatArchiveMonth = (url: string) => {
    const parts = url.split('/');
    const y = parts[parts.length - 2];
    const m = parts[parts.length - 1];
    return `${y}-${m}`;
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#3b3935]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f3f2ef]">
            Import a Game to Review
          </h1>
          <p className="mt-1.5 text-sm text-[#b5b2ac] max-w-xl">
            Pull recent games directly from Chess.com, paste any PGN, or launch a classic grandmaster game to inspect move classifications and coaching feedback.
          </p>
        </div>

        {/* Engine depth selector */}
        <div className="flex flex-col gap-1.5 shrink-0">
          <span className="text-[11px] font-medium text-[#8b8882]">Analysis Depth</span>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#262522] border border-[#3b3935]">
            {[
              { d: 2, label: 'Fast' },
              { d: 3, label: 'Balanced' },
              { d: 4, label: 'Deep' },
            ].map((opt) => (
              <button
                key={opt.d}
                type="button"
                onClick={() => setDepth(opt.d)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  depth === opt.d
                    ? 'bg-[#3c3a37] text-[#f3f2ef]'
                    : 'text-[#9e9b95] hover:text-[#f3f2ef]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Source Tabs */}
      <div className="flex items-center gap-6 border-b border-[#3b3935] mt-6">
        {[
          { id: 'chesscom' as SourceTab, label: 'Chess.com Player' },
          { id: 'pgn' as SourceTab, label: 'Paste or Upload PGN' },
          { id: 'samples' as SourceTab, label: 'Classic Games' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id
                ? 'border-[#81b64c] text-[#f3f2ef]'
                : 'border-transparent text-[#9e9b95] hover:text-[#f3f2ef]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Chess.com Player Import */}
      {tab === 'chesscom' && (
        <div className="mt-6 flex flex-col gap-5">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8b8882] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter Chess.com username (e.g., MagnusCarlsen, Hikaru)"
                className="w-full bg-[#262522] border border-[#3b3935] focus:border-[#81b64c] focus:outline-none rounded-lg pl-10 pr-4 py-2.5 text-sm text-[#f3f2ef] placeholder:text-[#7c7972]"
              />
            </div>

            <button
              type="submit"
              disabled={loadingGames || !username.trim()}
              className="px-5 py-2.5 rounded-lg bg-[#81b64c] hover:bg-[#95c95e] disabled:opacity-50 text-[#1a1917] font-semibold text-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingGames ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              Fetch Games
            </button>
          </form>

          {/* Quick player presets */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#8b8882]">
            <span>Quick lookup:</span>
            {['MagnusCarlsen', 'Hikaru', 'GothamChess', 'DanielNaroditsky'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setUsername(preset);
                  void fetchChessComGames(preset);
                }}
                className="text-[#c9c6c0] hover:text-[#81b64c] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          {lookupError && (
            <div className="rounded-lg bg-[#ca3431]/12 border border-[#ca3431]/40 px-4 py-3 text-xs text-[#ffb4b0]">
              {lookupError}
            </div>
          )}

          {fetchedGames.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm text-[#c9c6c0]">
                  Recent games for <span className="font-semibold text-[#f3f2ef]">{playerLabel}</span>
                </div>

                {archives.length > 1 && (
                  <select
                    value={selectedArchive}
                    onChange={(e) => {
                      setSelectedArchive(e.target.value);
                      void fetchChessComGames(username, e.target.value);
                    }}
                    className="bg-[#262522] border border-[#3b3935] rounded-md px-3 py-1.5 text-xs text-[#f3f2ef] font-mono focus:outline-none focus:border-[#81b64c]"
                  >
                    {archives.map((url) => (
                      <option key={url} value={url}>
                        {formatArchiveMonth(url)}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="rounded-lg border border-[#3b3935] bg-[#262522] overflow-hidden">
                {fetchedGames.map((g, idx) => {
                  const dateStr = new Date(g.endTime).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });
                  const resultLabel =
                    g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '½-½';

                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() =>
                        onStartReview({
                          pgn: g.pgn,
                          depth,
                          title: `${g.white.username} vs ${g.black.username}`,
                          timeClass: g.timeClass,
                          source: 'chesscom',
                          url: g.url,
                        })
                      }
                      className={`w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#312e2b] transition-colors cursor-pointer ${
                        idx !== fetchedGames.length - 1 ? 'border-b border-[#34322e]' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm text-[#f3f2ef] truncate">
                          <span className="font-semibold truncate">{g.white.username}</span>
                          <span className="font-mono tabular-nums text-xs text-[#8b8882]">({g.white.rating})</span>
                          <span className="text-[#7c7972] text-xs">vs</span>
                          <span className="font-semibold truncate">{g.black.username}</span>
                          <span className="font-mono tabular-nums text-xs text-[#8b8882]">({g.black.rating})</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9e9b95]">
                          <span className="capitalize">{g.timeClass}</span>
                          {g.openingName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{g.openingName}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{dateStr}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums text-xs font-bold text-[#d8d5ce]">{resultLabel}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#81b64c]">
                          Review
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PGN Paste / Upload */}
      {tab === 'pgn' && (
        <form onSubmit={handlePgnSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="pgn-input" className="text-sm font-medium text-[#d8d5ce]">
              Paste PGN Notation
            </label>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pgn,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#312e2b] hover:bg-[#3c3a37] text-[#f3f2ef] border border-[#3b3935] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload .pgn
              </button>
            </div>
          </div>

          <textarea
            id="pgn-input"
            value={pgnText}
            onChange={(e) => setPgnText(e.target.value)}
            rows={9}
            placeholder={`[Event "Live Chess"]\n[White "PlayerOne"]\n[Black "PlayerTwo"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4...`}
            className="w-full rounded-lg bg-[#262522] border border-[#3b3935] focus:border-[#81b64c] focus:outline-none p-4 font-mono text-xs leading-relaxed text-[#f3f2ef] placeholder:text-[#6f6c66]"
          />

          {pgnError && <p className="text-xs text-[#ff8b80]">{pgnError}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isAnalyzing || !pgnText.trim()}
              className="px-5 py-2.5 rounded-lg bg-[#81b64c] hover:bg-[#95c95e] disabled:opacity-50 text-[#1a1917] font-semibold text-sm transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Run Game Review
            </button>
          </div>
        </form>
      )}

      {/* Classic Sample Games */}
      {tab === 'samples' && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {SAMPLE_GAMES.map((game) => (
            <button
              key={game.id}
              type="button"
              disabled={isAnalyzing}
              onClick={() =>
                onStartReview({
                  pgn: game.pgn,
                  depth,
                  title: game.title,
                  source: 'sample',
                })
              }
              className="text-left rounded-lg bg-[#262522] border border-[#3b3935] hover:border-[#81b64c]/70 hover:bg-[#2c2a27] p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div>
                <div className="text-xs text-[#9e9b95] font-mono tabular-nums">
                  {game.eco} · {game.date} · {game.result}
                </div>
                <h3 className="mt-1.5 text-base font-bold text-[#f3f2ef]">{game.title}</h3>
                <p className="mt-1 text-xs text-[#b5b2ac] leading-relaxed">{game.subtitle}</p>
              </div>
              <div className="flex items-center justify-between text-xs pt-3 border-t border-[#3b3935]">
                <span className="text-[#9e9b95] truncate">{game.openingName}</span>
                <span className="font-semibold text-[#81b64c] shrink-0">Review →</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
