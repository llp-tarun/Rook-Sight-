"""Chess.com public player API client and optional Gemini AI Coach helper."""

from __future__ import annotations

import os
import re
from typing import Dict, List, Optional

import requests

USERNAME_RE = re.compile(r"^[a-zA-Z0-9_-]{1,30}$")
HEADERS = {"User-Agent": "RookSight/1.0 (python-kivy chess analysis)"}


def fetch_chesscom_games(username: str, limit: int = 20) -> List[Dict[str, str]]:
    """Fetch recent standard chess PGNs for a Chess.com username."""
    clean = username.strip()
    if not USERNAME_RE.match(clean):
        raise ValueError("Username may only contain letters, numbers, hyphens, and underscores.")

    archives_url = f"https://api.chess.com/pub/player/{clean.lower()}/games/archives"
    res = requests.get(archives_url, headers=HEADERS, timeout=10)
    if res.status_code == 404:
        raise ValueError(f'Player "{clean}" was not found on Chess.com.')
    res.raise_for_status()

    archives = res.json().get("archives", [])
    if not archives:
        return []

    latest_res = requests.get(archives[-1], headers=HEADERS, timeout=12)
    latest_res.raise_for_status()
    raw_games = latest_res.json().get("games", [])

    results: List[Dict[str, str]] = []
    for g in reversed(raw_games):
        if g.get("rules") != "chess" or not g.get("pgn"):
            continue
        w = g.get("white", {})
        b = g.get("black", {})
        results.append(
            {
                "title": f"{w.get('username', 'White')} vs {b.get('username', 'Black')}",
                "subtitle": f"{g.get('time_class', 'chess').title()} · {w.get('rating', '?')} vs {b.get('rating', '?')}",
                "pgn": g["pgn"],
            }
        )
        if len(results) >= limit:
            break
    return results


def ask_ai_coach(prompt: str) -> Optional[str]:
    """Optional Gemini AI Coach commentary using GEMINI_API_KEY from environment."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return None
    from google import genai

    client = genai.Client(api_key=api_key)
    interaction = client.interactions.create(
        model="gemini-helium",
        input=prompt,
        system_instruction=(
            "You are a concise, encouraging chess grandmaster coach reviewing a game. "
            "Explain tactical and positional ideas clearly in 2-3 sentences."
        ),
        store=False,
    )
    return interaction.output_text
