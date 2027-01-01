# RookSight: AI Chess Analysis (Python + python-chess + Kivy + KivyMD)

This folder contains a full native desktop/mobile port of **RookSight: AI Chess Analysis** built with **Python**, **`python-chess`**, **Kivy**, and **KivyMD**.

## Features
- **Chess Engine & Move Classifications (`engine.py`)**: Uses `python-chess` with tapered PeSTO piece-square tables, alpha-beta search, quiescence search, opening book detection, CAPS-style win probability & accuracy %, and full move ratings (**Brilliant**, **Great**, **Best**, **Excellent**, **Good**, **Book**, **Inaccuracy**, **Mistake**, **Miss**, **Blunder**).
- **Interactive Board (`main.py`)**: Custom Kivy Canvas chessboard with 4 themes, check highlight, best-move green arrow, destination-square classification badge, vertical evaluation bar, and clickable evaluation graph.
- **Horizontal Wrapping Move List**: Displays rated moves left-to-right with classification symbols, SAN notation, and labels while keeping focus fixed on the board when pressing Next/Back or Left/Right arrow keys.
- **Chess.com Import & PGN Support (`chesscom_api.py`)**: Fetch recent games by Chess.com username, paste PGNs, or review built-in classic games (*The Opera Game*, *Game of the Century*, *The Evergreen Game*).
- **Retry Mode & Optional AI Coach**: Tap squares to retry mistakes on the board, and optionally set `GEMINI_API_KEY` to ask the Gemini AI Coach about any move.

## Run Locally (Desktop)
```bash
cd python_kivy
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export GEMINI_API_KEY="YOUR_KEY"  # optional, for live AI Coach replies
python main.py
```

## Build Android APK (Optional, Linux/macOS/WSL)
```bash
pip install buildozer
buildozer android debug
```
