"""RookSight: AI Chess Analysis — Python + python-chess + Kivy + KivyMD app."""

from __future__ import annotations

import math
import threading
from typing import Dict, List, Optional, Tuple

import chess
from kivy.clock import Clock
from kivy.core.window import Window
from kivy.graphics import Color, Ellipse, Line, Rectangle, Triangle
from kivy.metrics import dp
from kivy.properties import BooleanProperty, ListProperty, NumericProperty, StringProperty
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.label import Label
from kivy.uix.scrollview import ScrollView
from kivy.uix.stacklayout import StackLayout
from kivy.uix.widget import Widget
from kivy.utils import get_color_from_hex
from kivymd.app import MDApp
from kivymd.uix.boxlayout import MDBoxLayout
from kivymd.uix.button import MDFlatButton, MDIconButton, MDRaisedButton
from kivymd.uix.card import MDCard
from kivymd.uix.label import MDLabel
from kivymd.uix.progressbar import MDProgressBar
from kivymd.uix.screen import MDScreen
from kivymd.uix.screenmanager import MDScreenManager
from kivymd.uix.textfield import MDTextField
from kivymd.uix.toolbar import MDTopAppBar

from chesscom_api import ask_ai_coach, fetch_chesscom_games
from engine import (
    CLASSIFICATION_META,
    CLASSIFICATION_ORDER,
    AnalyzedMove,
    GameReviewReport,
    format_eval,
    review_pgn,
)
from sample_games import SAMPLE_GAMES

PIECE_GLYPHS = {
    (chess.WHITE, chess.KING): "♔",
    (chess.WHITE, chess.QUEEN): "♕",
    (chess.WHITE, chess.ROOK): "♖",
    (chess.WHITE, chess.BISHOP): "♗",
    (chess.WHITE, chess.KNIGHT): "♘",
    (chess.WHITE, chess.PAWN): "♙",
    (chess.BLACK, chess.KING): "♚",
    (chess.BLACK, chess.QUEEN): "♛",
    (chess.BLACK, chess.ROOK): "♜",
    (chess.BLACK, chess.BISHOP): "♝",
    (chess.BLACK, chess.KNIGHT): "♞",
    (chess.BLACK, chess.PAWN): "♟",
}

BOARD_THEMES = {
    "Classic": ("#ebecd0", "#739552", "#f5f682", "#b9ca43"),
    "Walnut": ("#e8d0aa", "#a87447", "#f0df78", "#c9a646"),
    "Slate": ("#dcdde1", "#6d7785", "#d8e396", "#879e69"),
    "Marine": ("#d9e4ee", "#527da3", "#f0ee8c", "#87af6c"),
}


def hex_rgba(h: str, a: float = 1.0) -> Tuple[float, float, float, float]:
    c = get_color_from_hex(h)
    return (c[0], c[1], c[2], a)


class EvalBarWidget(Widget):
    """Vertical evaluation bar matching RookSight's web studio."""

    cp = NumericProperty(20)
    mate = NumericProperty(0)
    has_mate = BooleanProperty(False)
    flipped = BooleanProperty(False)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self.size_hint_x = None
        self.width = dp(28)
        self._label = Label(
            text="0.0",
            font_size=dp(10),
            bold=True,
            color=(0.15, 0.14, 0.13, 1),
            size_hint=(None, None),
        )
        self.add_widget(self._label)
        self.bind(pos=self._redraw, size=self._redraw, cp=self._redraw, mate=self._redraw, has_mate=self._redraw, flipped=self._redraw)

    def _redraw(self, *_):
        self.canvas.before.clear()
        if self.has_mate:
            if self.mate == 0:
                white_pct = 1.0 if self.cp > 0 else 0.0
            else:
                white_pct = 0.96 if self.mate > 0 else 0.04
            mate_val: Optional[int] = int(self.mate)
        else:
            white_pct = max(0.05, min(0.95, 0.5 + math.tanh(self.cp / 450.0) * 0.45))
            mate_val = None

        white_winning = (mate_val > 0 if (mate_val is not None and mate_val != 0) else self.cp >= 0)
        self._label.text = format_eval(int(self.cp), mate_val)
        self._label.size = (self.width, dp(18))

        with self.canvas.before:
            Color(*hex_rgba("#1e1d1b"))
            Rectangle(pos=self.pos, size=self.size)

            Color(*hex_rgba("#f0ede6"))
            bar_h = self.height * white_pct
            if self.flipped:
                Rectangle(pos=(self.x, self.top - bar_h), size=(self.width, bar_h))
            else:
                Rectangle(pos=self.pos, size=(self.width, bar_h))

            Color(*hex_rgba("#81b64c", 0.55))
            Line(points=[self.x, self.center_y, self.right, self.center_y], width=1)

        if white_winning:
            self._label.color = hex_rgba("#262421")
            self._label.pos = (self.x, self.top - dp(20) if self.flipped else self.y + dp(2))
        else:
            self._label.color = hex_rgba("#f3f2ef")
            self._label.pos = (self.x, self.y + dp(2) if self.flipped else self.top - dp(20))


class EvalChartWidget(Widget):
    """Clickable SVG-style evaluation graph with key moment dots."""

    def __init__(self, on_select_ply=None, **kwargs):
        super().__init__(**kwargs)
        self.on_select_ply = on_select_ply
        self.moves: List[AnalyzedMove] = []
        self.current_ply = 0
        self.size_hint_y = None
        self.height = dp(64)
        self.bind(pos=self._redraw, size=self._redraw)

    def set_data(self, moves: List[AnalyzedMove], current_ply: int):
        self.moves = moves
        self.current_ply = current_ply
        self._redraw()

    def _y_for_cp(self, cp: int, mate: Optional[int]) -> float:
        pad = dp(5)
        usable = max(1.0, self.height - pad * 2)
        if mate is not None:
            norm = (1.0 if cp > 0 else 0.0) if mate == 0 else (0.96 if mate > 0 else 0.04)
        else:
            norm = 0.5 + math.tanh(cp / 480.0) * 0.46
        return self.y + pad + norm * usable

    def _redraw(self, *_):
        self.canvas.clear()
        with self.canvas:
            Color(*hex_rgba("#1a1917"))
            Rectangle(pos=self.pos, size=self.size)

            Color(*hex_rgba("#81b64c", 0.4))
            Line(points=[self.x, self.center_y, self.right, self.center_y], width=1)

            if not self.moves:
                return

            total = len(self.moves) + 1
            pts_x = [self.x + (i / max(1, total - 1)) * self.width for i in range(total)]
            pts_y = [self._y_for_cp(20, None)] + [
                self._y_for_cp(m.eval_after_cp, m.mate_after) for m in self.moves
            ]

            line_pts: List[float] = []
            for x, y in zip(pts_x, pts_y):
                line_pts.extend([x, y])

            Color(*hex_rgba("#d9d5cc", 0.88))
            Line(points=line_pts, width=dp(1.4))

            for m in self.moves:
                if m.classification in ("brilliant", "mistake", "miss", "blunder"):
                    cx = pts_x[m.ply]
                    cy = pts_y[m.ply]
                    r = dp(4) if m.ply == self.current_ply else dp(2.8)
                    Color(*hex_rgba(CLASSIFICATION_META[m.classification]["hex"]))
                    Ellipse(pos=(cx - r, cy - r), size=(r * 2, r * 2))

            idx = min(self.current_ply, total - 1)
            Color(*hex_rgba("#81b64c"))
            Line(points=[pts_x[idx], self.y, pts_x[idx], self.top], width=dp(1.6))

    def on_touch_down(self, touch):
        if self.collide_point(*touch.pos) and self.moves and self.on_select_ply:
            ratio = max(0.0, min(1.0, (touch.x - self.x) / max(1.0, self.width)))
            ply = round(ratio * len(self.moves))
            self.on_select_ply(ply)
            return True
        return super().on_touch_down(touch)


class ChessBoardWidget(Widget):
    """Interactive Kivy chessboard with last-move highlight, arrows, and classification badge."""

    fen = StringProperty(chess.STARTING_FEN)
    flipped = BooleanProperty(False)
    theme_name = StringProperty("Classic")
    last_move_uci = StringProperty("")
    best_move_uci = StringProperty("")
    classification = StringProperty("")
    show_best_arrow = BooleanProperty(True)

    def __init__(self, on_attempt_move=None, **kwargs):
        super().__init__(**kwargs)
        self.on_attempt_move = on_attempt_move
        self.selected_square: Optional[chess.Square] = None
        self.piece_labels: List[Label] = []
        self.badge_label: Optional[Label] = None
        self.bind(
            pos=self._redraw,
            size=self._redraw,
            fen=self._redraw,
            flipped=self._redraw,
            theme_name=self._redraw,
            last_move_uci=self._redraw,
            best_move_uci=self._redraw,
            classification=self._redraw,
            show_best_arrow=self._redraw,
        )

    def _board_geom(self) -> Tuple[float, float, float]:
        side = min(self.width, self.height)
        ox = self.x + (self.width - side) / 2.0
        oy = self.y + (self.height - side) / 2.0
        return ox, oy, side / 8.0

    def _sq_to_xy(self, sq: chess.Square, ox: float, oy: float, sq_size: float) -> Tuple[float, float]:
        file_i = chess.square_file(sq)
        rank_i = chess.square_rank(sq)
        if self.flipped:
            col = 7 - file_i
            row = 7 - rank_i
        else:
            col = file_i
            row = rank_i
        return ox + col * sq_size, oy + row * sq_size

    def _xy_to_sq(self, x: float, y: float) -> Optional[chess.Square]:
        ox, oy, sq_size = self._board_geom()
        col = int((x - ox) // sq_size)
        row = int((y - oy) // sq_size)
        if not (0 <= col < 8 and 0 <= row < 8):
            return None
        file_i = 7 - col if self.flipped else col
        rank_i = 7 - row if self.flipped else row
        return chess.square(file_i, rank_i)

    def _redraw(self, *_):
        self.canvas.clear()
        for lbl in self.piece_labels:
            self.remove_widget(lbl)
        self.piece_labels.clear()
        if self.badge_label:
            self.remove_widget(self.badge_label)
            self.badge_label = None

        ox, oy, sq_size = self._board_geom()
        if sq_size <= 2:
            return

        light_h, dark_h, last_l_h, last_d_h = BOARD_THEMES.get(self.theme_name, BOARD_THEMES["Classic"])
        board = chess.Board(self.fen)
        last_squares = set()
        last_to: Optional[chess.Square] = None
        if len(self.last_move_uci) >= 4:
            try:
                lm = chess.Move.from_uci(self.last_move_uci)
                last_squares = {lm.from_square, lm.to_square}
                last_to = lm.to_square
            except ValueError:
                pass

        with self.canvas:
            for rank_i in range(8):
                for file_i in range(8):
                    sq = chess.square(file_i, rank_i)
                    sx, sy = self._sq_to_xy(sq, ox, oy, sq_size)
                    is_light = (file_i + rank_i) % 2 == 1
                    if sq in last_squares or sq == self.selected_square:
                        col_hex = last_l_h if is_light else last_d_h
                    else:
                        col_hex = light_h if is_light else dark_h
                    Color(*hex_rgba(col_hex))
                    Rectangle(pos=(sx, sy), size=(sq_size, sq_size))

            # Highlight king in check
            if board.is_check():
                ksq = board.king(board.turn)
                if ksq is not None:
                    kx, ky = self._sq_to_xy(ksq, ox, oy, sq_size)
                    Color(0.92, 0.21, 0.19, 0.55)
                    Ellipse(pos=(kx + sq_size * 0.06, ky + sq_size * 0.06), size=(sq_size * 0.88, sq_size * 0.88))

            # Best move arrow
            if self.show_best_arrow and len(self.best_move_uci) >= 4 and self.best_move_uci != self.last_move_uci:
                try:
                    bm = chess.Move.from_uci(self.best_move_uci)
                    fx, fy = self._sq_to_xy(bm.from_square, ox, oy, sq_size)
                    tx, ty = self._sq_to_xy(bm.to_square, ox, oy, sq_size)
                    x1, y1 = fx + sq_size / 2, fy + sq_size / 2
                    x2, y2 = tx + sq_size / 2, ty + sq_size / 2
                    dx, dy = x2 - x1, y2 - y1
                    length = math.hypot(dx, dy)
                    if length > 5:
                        ux, uy = dx / length, dy / length
                        px, py = -uy, ux
                        head = sq_size * 0.34
                        bx, by = x2 - ux * head, y2 - uy * head
                        Color(*hex_rgba("#81b64c", 0.85))
                        Line(points=[x1, y1, bx, by], width=max(2.0, sq_size * 0.085))
                        Triangle(
                            points=[
                                x2, y2,
                                bx + px * head * 0.55, by + py * head * 0.55,
                                bx - px * head * 0.55, by - py * head * 0.55,
                            ]
                        )
                except ValueError:
                    pass

            # Destination square classification badge circle
            if last_to is not None and self.classification in CLASSIFICATION_META:
                meta = CLASSIFICATION_META[self.classification]
                bx, by = self._sq_to_xy(last_to, ox, oy, sq_size)
                br = max(dp(9), sq_size * 0.22)
                cx = bx + sq_size - br * 0.85
                cy = by + sq_size - br * 0.85
                Color(*hex_rgba("#262522"))
                Ellipse(pos=(cx - br - 1.5, cy - br - 1.5), size=((br + 1.5) * 2, (br + 1.5) * 2))
                Color(*hex_rgba(meta["hex"]))
                Ellipse(pos=(cx - br, cy - br), size=(br * 2, br * 2))

                self.badge_label = Label(
                    text=meta["symbol"],
                    font_size=max(dp(8), br * 0.95),
                    bold=True,
                    color=(1, 1, 1, 1),
                    size_hint=(None, None),
                    size=(br * 2, br * 2),
                    pos=(cx - br, cy - br),
                )

        # Draw crisp piece glyphs
        for sq, piece in board.piece_map().items():
            sx, sy = self._sq_to_xy(sq, ox, oy, sq_size)
            glyph = PIECE_GLYPHS[(piece.color, piece.piece_type)]
            lbl = Label(
                text=glyph,
                font_size=sq_size * 0.72,
                color=(0.98, 0.97, 0.94, 1) if piece.color == chess.WHITE else (0.12, 0.11, 0.10, 1),
                outline_color=(0.12, 0.11, 0.10, 1) if piece.color == chess.WHITE else (0.90, 0.88, 0.84, 0.65),
                outline_width=1,
                size_hint=(None, None),
                size=(sq_size, sq_size),
                pos=(sx, sy),
            )
            self.piece_labels.append(lbl)
            self.add_widget(lbl)

        if self.badge_label:
            self.add_widget(self.badge_label)

    def on_touch_down(self, touch):
        if not self.collide_point(*touch.pos) or not self.on_attempt_move:
            return super().on_touch_down(touch)
        sq = self._xy_to_sq(touch.x, touch.y)
        if sq is None:
            return super().on_touch_down(touch)
        board = chess.Board(self.fen)
        if self.selected_square is not None and self.selected_square != sq:
            move = chess.Move(self.selected_square, sq)
            if move in board.legal_moves or chess.Move(self.selected_square, sq, promotion=chess.QUEEN) in board.legal_moves:
                self.on_attempt_move(self.selected_square, sq)
                self.selected_square = None
                self._redraw()
                return True
        piece = board.piece_at(sq)
        self.selected_square = sq if (piece and piece.color == board.turn) else None
        self._redraw()
        return True


class RookSightApp(MDApp):
    """Main KivyMD application for RookSight: AI Chess Analysis."""

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self.report: Optional[GameReviewReport] = None
        self.current_ply = 0
        self.active_filter = "all"
        self.retry_mode = False
        self.flipped = False
        self.theme_names = list(BOARD_THEMES.keys())
        self.theme_idx = 0
        self.cancel_flag = False

    def build(self):
        Window.size = (1180, 760)
        Window.clearcolor = hex_rgba("#21201d")
        self.theme_cls.theme_style = "Dark"
        self.theme_cls.primary_palette = "Green"

        root = MDBoxLayout(orientation="vertical")

        # Top navigation bar (KivyMD 1.2.0 stable API)
        toolbar = MDTopAppBar(
            title="RookSight: AI Chess Analysis",
            md_bg_color=hex_rgba("#262522"),
            specific_text_color=hex_rgba("#f3f2ef"),
            elevation=0,
            left_action_items=[["chess-rook", lambda *_: self._switch("review")]],
            right_action_items=[
                ["chart-box", lambda *_: self._switch("report")],
                ["import", lambda *_: self._switch("import")],
            ],
        )
        root.add_widget(toolbar)

        self.progress_bar = MDProgressBar(value=0, size_hint_y=None, height=dp(3))
        root.add_widget(self.progress_bar)

        self.sm = MDScreenManager()
        self.sm.add_widget(self._build_review_screen())
        self.sm.add_widget(self._build_report_screen())
        self.sm.add_widget(self._build_import_screen())
        root.add_widget(self.sm)

        # Keyboard arrows keep focus on the board without scrolling move list
        Window.bind(on_key_down=self._on_key_down)

        # Analyze The Opera Game immediately on launch
        Clock.schedule_once(lambda *_: self.start_review(SAMPLE_GAMES[0]["pgn"], title=SAMPLE_GAMES[0]["title"]), 0.2)
        return root

    def _switch(self, name: str):
        self.sm.current = name

    def _on_key_down(self, _win, key, *_):
        if self.sm.current != "review" or not self.report:
            return
        if key == 276:  # Left
            self.jump_to_ply(self.current_ply - 1)
        elif key == 275:  # Right
            self.jump_to_ply(self.current_ply + 1)
        elif key == 278:  # Home
            self.jump_to_ply(0)
        elif key == 279:  # End
            self.jump_to_ply(len(self.report.moves))

    def _build_review_screen(self) -> MDScreen:
        screen = MDScreen(name="review")
        main = BoxLayout(orientation="vertical", padding=dp(10), spacing=dp(8))

        # Top split: Board + EvalBar (left) | Coach & EvalChart (right)
        top_split = BoxLayout(orientation="horizontal", spacing=dp(12), size_hint_y=0.72)

        board_col = BoxLayout(orientation="vertical", spacing=dp(6), size_hint_x=0.58)
        self.top_player_lbl = MDLabel(text="Black", font_style="Caption", size_hint_y=None, height=dp(22))
        board_col.add_widget(self.top_player_lbl)

        board_row = BoxLayout(orientation="horizontal", spacing=dp(6))
        self.eval_bar = EvalBarWidget()
        self.board_widget = ChessBoardWidget(on_attempt_move=self._on_board_move)
        board_row.add_widget(self.eval_bar)
        board_row.add_widget(self.board_widget)
        board_col.add_widget(board_row)

        self.bottom_player_lbl = MDLabel(text="White", font_style="Caption", size_hint_y=None, height=dp(22))
        board_col.add_widget(self.bottom_player_lbl)

        # Playback bar under board
        controls = BoxLayout(orientation="horizontal", spacing=dp(6), size_hint_y=None, height=dp(40))
        for icon, fn in [
            ("skip-previous", lambda *_: self.jump_to_ply(0)),
            ("chevron-left", lambda *_: self.jump_to_ply(self.current_ply - 1)),
            ("chevron-right", lambda *_: self.jump_to_ply(self.current_ply + 1)),
            ("skip-next", lambda *_: self.jump_to_ply(len(self.report.moves) if self.report else 0)),
            ("rotate-3d-variant", self._flip_board),
            ("palette", self._cycle_theme),
        ]:
            controls.add_widget(MDIconButton(icon=icon, on_release=fn))
        board_col.add_widget(controls)
        top_split.add_widget(board_col)

        # Right Coach & Evaluation panel
        coach_col = BoxLayout(orientation="vertical", spacing=dp(10), size_hint_x=0.42)
        self.eval_chart = EvalChartWidget(on_select_ply=self.jump_to_ply)
        coach_col.add_widget(self.eval_chart)

        coach_card = MDCard(
            orientation="vertical",
            padding=dp(14),
            spacing=dp(8),
            md_bg_color=hex_rgba("#2b2926"),
        )
        self.coach_title = MDLabel(text="Analyzing game...", bold=True, adaptive_height=True)
        self.coach_body = MDLabel(text="Move classifications will appear momentarily.", adaptive_height=True)
        self.coach_meta = MDLabel(text="", theme_text_color="Secondary", adaptive_height=True)
        coach_card.add_widget(self.coach_title)
        coach_card.add_widget(self.coach_body)
        coach_card.add_widget(self.coach_meta)

        action_row = BoxLayout(orientation="horizontal", spacing=dp(8), size_hint_y=None, height=dp(40))
        self.retry_btn = MDRaisedButton(
            text="Retry Move",
            md_bg_color=hex_rgba("#81b64c"),
            text_color=hex_rgba("#1a1917"),
            on_release=self._toggle_retry,
        )
        self.ai_btn = MDFlatButton(
            text="Ask AI Coach",
            theme_text_color="Custom",
            text_color=hex_rgba("#f3f2ef"),
            md_bg_color=hex_rgba("#3c3a37"),
            on_release=self._ask_coach_for_current,
        )
        action_row.add_widget(self.retry_btn)
        action_row.add_widget(self.ai_btn)
        coach_card.add_widget(action_row)
        coach_col.add_widget(coach_card)

        # Category filter chips
        filter_scroll = ScrollView(do_scroll_y=False, size_hint_y=None, height=dp(38))
        self.filter_row = BoxLayout(orientation="horizontal", spacing=dp(4), size_hint_x=None)
        self.filter_row.bind(minimum_width=self.filter_row.setter("width"))
        filter_scroll.add_widget(self.filter_row)
        coach_col.add_widget(filter_scroll)

        top_split.add_widget(coach_col)
        main.add_widget(top_split)

        # Bottom horizontal wrapping move list (keeps focus on the board!)
        moves_card = MDCard(
            orientation="vertical",
            padding=dp(8),
            size_hint_y=0.28,
            md_bg_color=hex_rgba("#262522"),
        )
        self.move_scroll = ScrollView(do_scroll_x=False, do_scroll_y=True)
        self.move_flow = StackLayout(
            orientation="lr-tb",
            spacing=dp(6),
            padding=dp(2),
            size_hint_y=None,
        )
        self.move_flow.bind(minimum_height=self.move_flow.setter("height"))
        self.move_scroll.add_widget(self.move_flow)
        moves_card.add_widget(self.move_scroll)
        main.add_widget(moves_card)

        screen.add_widget(main)
        return screen

    def _build_report_screen(self) -> MDScreen:
        screen = MDScreen(name="report")
        scroll = ScrollView()
        box = MDBoxLayout(orientation="vertical", padding=dp(16), spacing=dp(10), adaptive_height=True)
        self.report_header = MDLabel(text="Game Report", bold=True, adaptive_height=True)
        self.report_accuracy = MDLabel(text="", adaptive_height=True)
        self.report_breakdown = BoxLayout(orientation="vertical", spacing=dp(4), size_hint_y=None)
        self.report_breakdown.bind(minimum_height=self.report_breakdown.setter("height"))
        box.add_widget(self.report_header)
        box.add_widget(self.report_accuracy)
        box.add_widget(self.report_breakdown)
        scroll.add_widget(box)
        screen.add_widget(scroll)
        return screen

    def _build_import_screen(self) -> MDScreen:
        screen = MDScreen(name="import")
        scroll = ScrollView()
        box = MDBoxLayout(orientation="vertical", padding=dp(16), spacing=dp(12), adaptive_height=True)

        box.add_widget(MDLabel(text="Import from Chess.com", bold=True, adaptive_height=True))
        self.username_input = MDTextField(hint_text="Chess.com username (e.g. MagnusCarlsen)")
        box.add_widget(self.username_input)
        box.add_widget(
            MDRaisedButton(
                text="Fetch Chess.com Games",
                md_bg_color=hex_rgba("#81b64c"),
                text_color=hex_rgba("#1a1917"),
                on_release=self._fetch_games_async,
            )
        )
        self.fetched_box = BoxLayout(orientation="vertical", spacing=dp(4), size_hint_y=None)
        self.fetched_box.bind(minimum_height=self.fetched_box.setter("height"))
        box.add_widget(self.fetched_box)

        box.add_widget(MDLabel(text="Paste PGN", bold=True, adaptive_height=True))
        self.pgn_input = MDTextField(hint_text="Paste PGN notation here...", multiline=True)
        box.add_widget(self.pgn_input)
        box.add_widget(
            MDRaisedButton(
                text="Review PGN",
                md_bg_color=hex_rgba("#81b64c"),
                text_color=hex_rgba("#1a1917"),
                on_release=lambda *_: self.start_review(self.pgn_input.text),
            )
        )

        box.add_widget(MDLabel(text="Classic Sample Games", bold=True, adaptive_height=True))
        for sample in SAMPLE_GAMES:
            box.add_widget(
                MDFlatButton(
                    text=f"Review: {sample['title']}",
                    theme_text_color="Custom",
                    text_color=hex_rgba("#81b64c"),
                    on_release=lambda _btn, s=sample: self.start_review(s["pgn"], title=s["title"]),
                )
            )

        scroll.add_widget(box)
        screen.add_widget(scroll)
        return screen

    def start_review(self, pgn_text: str, depth: int = 2, title: Optional[str] = None):
        if not pgn_text.strip():
            return
        self.cancel_flag = True
        self._switch("review")
        self.coach_title.text = "Analyzing moves..."
        self.coach_body.text = "Running chess engine evaluation and move classifications."
        self.progress_bar.value = 5

        def worker():
            self.cancel_flag = False
            try:
                rep = review_pgn(
                    pgn_text,
                    depth=depth,
                    title_override=title,
                    on_progress=lambda cur, tot, san: Clock.schedule_once(
                        lambda *_: self._on_progress(cur, tot, san)
                    ),
                    should_cancel=lambda: self.cancel_flag,
                )
                if rep:
                    Clock.schedule_once(lambda *_: self._on_review_done(rep))
            except Exception as exc:
                Clock.schedule_once(lambda *_: setattr(self.coach_body, "text", str(exc)))

        threading.Thread(target=worker, daemon=True).start()

    def _on_progress(self, cur: int, tot: int, san: str):
        pct = (cur / max(1, tot)) * 100
        self.progress_bar.value = pct
        self.coach_meta.text = f"Analyzing ply {cur}/{tot} · {san}"

    def _on_review_done(self, report: GameReviewReport):
        self.report = report
        self.current_ply = 1 if report.moves else 0
        self.active_filter = "all"
        self.retry_mode = False
        self.progress_bar.value = 0
        self._render_filters()
        self._render_move_flow()
        self._render_report()
        self.jump_to_ply(self.current_ply)

    def _render_filters(self):
        self.filter_row.clear_widgets()
        if not self.report:
            return
        options = ["all", "brilliant", "great", "best", "good", "inaccuracy", "mistake", "miss", "blunder"]
        for opt in options:
            label = opt.title()
            is_active = self.active_filter == opt
            btn = MDFlatButton(
                text=label,
                theme_text_color="Custom",
                text_color=hex_rgba("#1a1917" if is_active else "#d8d5ce"),
                md_bg_color=hex_rgba("#81b64c" if is_active else "#312e2b"),
                on_release=lambda _b, o=opt: self._set_filter(o),
            )
            self.filter_row.add_widget(btn)

    def _set_filter(self, opt: str):
        self.active_filter = opt
        self._render_filters()
        self._render_move_flow()

    def _render_move_flow(self):
        """Render moves horizontally left-to-right with classification symbol, SAN, and label."""
        self.move_flow.clear_widgets()
        if not self.report:
            return
        for move in self.report.moves:
            if self.active_filter != "all" and move.classification != self.active_filter:
                continue
            meta = CLASSIFICATION_META[move.classification]
            prefix = f"{move.move_number}{'.' if move.is_white else '…'} " if (self.active_filter != "all" or move.is_white) else ""
            is_active = move.ply == self.current_ply
            text = f"{prefix}{meta['symbol']} {move.san} {meta['label']}"
            btn = MDFlatButton(
                text=text,
                theme_text_color="Custom",
                text_color=hex_rgba("#f3f2ef" if is_active else meta["hex"]),
                md_bg_color=hex_rgba("#45423c" if is_active else "#21201d"),
                on_release=lambda _b, p=move.ply: self.jump_to_ply(p),
            )
            self.move_flow.add_widget(btn)

    def _render_report(self):
        if not self.report:
            return
        r = self.report
        self.report_header.text = f"{r.title} ({r.result}) · {r.opening_name}"
        self.report_accuracy.text = (
            f"{r.white_name}: {r.white_accuracy:.1f}% (est. {r.white_est_rating})    |    "
            f"{r.black_name}: {r.black_accuracy:.1f}% (est. {r.black_est_rating})"
        )
        self.report_breakdown.clear_widgets()
        for cls in CLASSIFICATION_ORDER:
            meta = CLASSIFICATION_META[cls]
            row = MDLabel(
                text=f"{meta['symbol']}  {meta['label']:<12}  White: {r.white_counts[cls]}   Black: {r.black_counts[cls]}",
                adaptive_height=True,
                theme_text_color="Custom",
                text_color=hex_rgba(meta["hex"]),
            )
            self.report_breakdown.add_widget(row)

    def jump_to_ply(self, ply: int):
        if not self.report:
            return
        self.current_ply = max(0, min(len(self.report.moves), ply))
        self.retry_mode = False

        if self.current_ply == 0:
            self.board_widget.fen = self.report.starting_fen
            self.board_widget.last_move_uci = ""
            self.board_widget.best_move_uci = ""
            self.board_widget.classification = ""
            self.eval_bar.cp = 20
            self.eval_bar.has_mate = False
            self.coach_title.text = self.report.opening_name
            self.coach_body.text = "Use Next/Back or arrow keys to step through every rated move."
            self.coach_meta.text = f"{self.report.white_name} vs {self.report.black_name} · {self.report.result}"
        else:
            mv = self.report.moves[self.current_ply - 1]
            meta = CLASSIFICATION_META[mv.classification]
            self.board_widget.fen = mv.fen_after
            self.board_widget.last_move_uci = mv.uci
            self.board_widget.best_move_uci = (
                f"{mv.best_from_sq}{mv.best_to_sq}"
                if mv.best_move_san != mv.san and mv.classification not in ("best", "book")
                else ""
            )
            self.board_widget.classification = mv.classification
            self.eval_bar.cp = mv.eval_after_cp
            self.eval_bar.has_mate = mv.mate_after is not None
            self.eval_bar.mate = mv.mate_after or 0

            self.coach_title.text = f"{mv.move_number}{'.' if mv.is_white else '…'} {mv.san} — {meta['label']} ({meta['symbol']})"
            self.coach_body.text = mv.coach_body
            self.coach_meta.text = (
                f"Eval {format_eval(mv.eval_before_cp, mv.mate_before)} -> {format_eval(mv.eval_after_cp, mv.mate_after)}"
                f"  ·  Accuracy {mv.accuracy:.0f}%  ·  Best {mv.best_move_san}"
            )

        self.top_player_lbl.text = (
            f"{self.report.white_name} ({self.report.white_accuracy:.1f}%)"
            if self.flipped
            else f"{self.report.black_name} ({self.report.black_accuracy:.1f}%)"
        )
        self.bottom_player_lbl.text = (
            f"{self.report.black_name} ({self.report.black_accuracy:.1f}%)"
            if self.flipped
            else f"{self.report.white_name} ({self.report.white_accuracy:.1f}%)"
        )
        self.eval_chart.set_data(self.report.moves, self.current_ply)
        # Keep the board focused; only refresh move highlight without scrolling the screen
        self._render_move_flow()

    def _toggle_retry(self, *_):
        if not self.report or self.current_ply == 0:
            return
        mv = self.report.moves[self.current_ply - 1]
        self.retry_mode = not self.retry_mode
        if self.retry_mode:
            self.board_widget.fen = mv.fen_before
            self.board_widget.best_move_uci = ""
            self.board_widget.classification = ""
            self.coach_title.text = "Find the stronger move"
            self.coach_body.text = f"In the game {mv.san} was played ({mv.classification}). Tap two squares on the board."
        else:
            self.jump_to_ply(self.current_ply)

    def _on_board_move(self, from_sq: chess.Square, to_sq: chess.Square):
        if not self.retry_mode or not self.report or self.current_ply == 0:
            return
        mv = self.report.moves[self.current_ply - 1]
        attempt = f"{chess.square_name(from_sq)}{chess.square_name(to_sq)}"
        if attempt == f"{mv.best_from_sq}{mv.best_to_sq}":
            self.retry_mode = False
            self.coach_title.text = "Correct! Best move found"
            self.coach_body.text = f"{mv.best_move_san} is the top engine choice here."
            self.board_widget.fen = mv.fen_after
            self.board_widget.classification = "best"
        else:
            self.coach_title.text = "Try again"
            self.coach_body.text = f"Not quite — look for forcing checks, captures, or threats instead of {attempt}."

    def _ask_coach_for_current(self, *_):
        if not self.report or self.current_ply == 0:
            return
        mv = self.report.moves[self.current_ply - 1]
        self.coach_meta.text = "Asking AI Coach..."

        def worker():
            try:
                ans = ask_ai_coach(
                    f"Move {mv.move_number}{'.' if mv.is_white else '...'} {mv.san} rated {mv.classification}. "
                    f"FEN after: {mv.fen_after}. Eval: {format_eval(mv.eval_before_cp, mv.mate_before)} to "
                    f"{format_eval(mv.eval_after_cp, mv.mate_after)}. Best move: {mv.best_move_san}."
                )
                msg = ans or "Set GEMINI_API_KEY in your environment to enable live AI Coach commentary."
            except Exception as exc:
                msg = f"AI Coach unavailable: {exc}"
            Clock.schedule_once(lambda *_: setattr(self.coach_body, "text", msg))

        threading.Thread(target=worker, daemon=True).start()

    def _fetch_games_async(self, *_):
        user = self.username_input.text.strip()
        if not user:
            return
        self.fetched_box.clear_widgets()
        self.fetched_box.add_widget(MDLabel(text=f"Loading games for {user}...", adaptive_height=True))

        def worker():
            try:
                games = fetch_chesscom_games(user)
                Clock.schedule_once(lambda *_: self._show_fetched_games(games))
            except Exception as exc:
                Clock.schedule_once(lambda *_: self._show_fetch_error(str(exc)))

        threading.Thread(target=worker, daemon=True).start()

    def _show_fetch_error(self, err: str):
        self.fetched_box.clear_widgets()
        self.fetched_box.add_widget(MDLabel(text=err, adaptive_height=True))

    def _show_fetched_games(self, games: List[Dict[str, str]]):
        self.fetched_box.clear_widgets()
        if not games:
            self.fetched_box.add_widget(MDLabel(text="No standard games found for this month.", adaptive_height=True))
            return
        for g in games:
            self.fetched_box.add_widget(
                MDFlatButton(
                    text=f"{g['title']} ({g['subtitle']})",
                    theme_text_color="Custom",
                    text_color=hex_rgba("#f3f2ef"),
                    on_release=lambda _b, item=g: self.start_review(item["pgn"], title=item["title"]),
                )
            )

    def _flip_board(self, *_):
        self.flipped = not self.flipped
        self.board_widget.flipped = self.flipped
        self.eval_bar.flipped = self.flipped
        self.jump_to_ply(self.current_ply)

    def _cycle_theme(self, *_):
        self.theme_idx = (self.theme_idx + 1) % len(self.theme_names)
        self.board_widget.theme_name = self.theme_names[self.theme_idx]


if __name__ == "__main__":
    RookSightApp().run()
