"""Deterministic rule engines matching https://harnesscode.bar/arena/ (embedded JS).

Internal game ids on the page: poker (Texas Hold'em), four (Connect Four), dice (Dice Race), tank (Tank Duel).
Public ids used in output JSON: texas-holdem, connect-four, dice-race, tank-duel.
All engines are 2-seat (seat 0 / seat 1). Randomness comes from an injected ``rng(n) -> int in [0, n)``.
"""
from __future__ import annotations

import random
from typing import Callable

GAMES = ["texas-holdem", "connect-four", "dice-race", "tank-duel"]

RANKS = "23456789TJQKA"
SUITS = "cdhs"
HANDS = ["High card", "One pair", "Two pair", "Three of a kind", "Straight", "Flush",
         "Full house", "Four of a kind", "Straight flush"]


def crypto_like_rng() -> Callable[[int], int]:
    sysrand = random.SystemRandom()
    return lambda n: sysrand.randrange(n)


def seeded_rng(seed: int) -> Callable[[int], int]:
    r = random.Random(seed)
    return lambda n: r.randrange(n)


# ---------------------------------------------------------------- Texas Hold'em
def best(cards: list[str]) -> int:
    """Port of JS best(): returns k*15**5 + tiebreakers."""
    if len(cards) > 5:
        return max(best([c for j, c in enumerate(cards) if j != i]) for i in range(len(cards)))
    v = sorted((RANKS.index(c[0]) + 2 for c in cards), reverse=True)
    count = lambda x: sum(1 for y in v if x == y)
    u = list(dict.fromkeys(v))
    f = all(c[1] == cards[0][1] for c in cards)
    s = 0
    if len(u) == 5:
        if v[0] - v[4] == 4:
            s = v[0]
        elif ",".join(map(str, v)) == "14,5,4,3,2":
            s = 5
    u.sort(key=lambda x: (-count(x), -x))
    a, b = count(u[0]), count(u[1])
    k = 8 if (f and s) else 7 if a == 4 else 6 if (a == 3 and b == 2) else 5 if f else 4 if s else 3 if a == 3 else 2 if b == 2 else 1 if a == 2 else 0
    seq = [s] if s else u
    return sum(x * 15 ** (4 - i) for i, x in enumerate(seq)) + k * 15 ** 5


def hand_kind(cards: list[str]) -> str:
    return HANDS[best(cards) // 15 ** 5]


def shuffle_deck(rng) -> list[str]:
    a = [r + s for r in RANKS for s in SUITS]
    for i in range(51, 0, -1):
        j = rng(i + 1)
        a[i], a[j] = a[j], a[i]
    return a


class Poker:
    """One hand of fixed-limit heads-up Hold'em, exactly as the page plays it."""
    game = "texas-holdem"

    def __init__(self, rng, first: int = 0):
        self.n = 2
        self.first = first
        deck = shuffle_deck(rng)
        self.holes = [deck[0:2], deck[2:4]]
        self.deck = deck[4:]
        self.players = [{"stack": 100, "bet": 0, "folded": False, "action": ""} for _ in range(2)]
        self.stage = 0
        self.increases = 0
        self.target = 0
        self.pot = 0
        self.board: list[str] = []
        self.result = None
        self.shown = False
        self.names = ["seat0", "seat1"]
        sb = first  # heads-up: button posts SB
        bb = (sb + 1) % 2
        self._pay(sb, 1)
        self._pay(bb, 2)
        self.players[sb]["action"] = "SB"
        self.players[bb]["action"] = "BB"
        self.target = 2
        self.turn = (bb + 1) % 2
        self.todo = set(self.alive())
        self.log: list[str] = []

    def set_names(self, names):
        self.names = list(names)

    def street(self):
        return ["Pre-flop", "Flop", "Turn", "River"][self.stage]

    def unit(self):
        return 2 if self.stage < 2 else 4

    def alive(self):
        return [i for i in range(2) if not self.players[i]["folded"]]

    def _pay(self, i, c):
        p = self.players[i]
        p["stack"] -= c
        p["bet"] += c
        self.pot += c

    @property
    def done(self):
        return self.result is not None

    def _end(self, winners, why):
        if self.result:
            return
        n, first = self.n, self.first
        order = sorted(winners, key=lambda a: (a - first + n - 1) % n)
        for j, i in enumerate(order):
            self.players[i]["stack"] += self.pot // len(order) + (1 if j < self.pot % len(order) else 0)
        self.result = {"winners": list(winners), "why": why}

    def legal(self):
        to_call = self.target - self.players[self.turn]["bet"]
        return (["call", "fold"] if to_call else ["check"]) + (["raise"] if self.increases < 2 else [])

    def view(self, seat=None):
        seat = self.turn if seat is None else seat
        return {
            "game": "poker", "me": seat, "seats": 2, "first": self.first,
            "hole": list(self.holes[seat]), "board": list(self.board), "street": self.street(),
            "players": [dict(p) for p in self.players], "pot": self.pot,
            "toCall": self.target - self.players[seat]["bet"], "unit": self.unit(),
            "increases": self.increases, "legal": self.legal() if seat == self.turn else [],
        }

    def snapshot(self):
        # replay snapshot; opponent hole cards are only included at showdown (like the page)
        return {
            "street": self.street(), "board": list(self.board), "pot": self.pot,
            "button": self.first, "nextToAct": None if self.done else self.turn,
            "holes": [list(h) for h in self.holes],
            "players": [dict(p) for p in self.players],
            "shown": self.shown, "result": self.result,
        }

    def move(self, a):
        if self.done:
            return
        if a not in self.legal():
            return
        i = self.turn
        p = self.players[i]
        to_call = self.target - p["bet"]
        self.todo.discard(i)
        p["action"] = (f"{'Raise' if self.target else 'Bet'} to {self.target + self.unit()}" if a == "raise"
                       else f"Call {to_call}" if a == "call" else "Fold" if a == "fold" else "Check")
        self.log.append(f"{self.street()} · {self.names[i]}: {p['action']}")
        if a == "fold":
            p["folded"] = True
        else:
            if a == "raise":
                self.target += self.unit()
                self.increases += 1
                self.todo = set(j for j in self.alive() if j != i)
            self._pay(i, self.target - p["bet"])
        if len(self.alive()) == 1:
            return self._end(self.alive(), "Everyone else folded")
        if not self.todo:
            if self.stage == 3:
                self.shown = True
                alive = self.alive()
                values = [best(self.holes[j] + self.board) for j in alive]
                top = max(values)
                return self._end([j for j, v in zip(alive, values) if v == top], HANDS[top // 15 ** 5])
            k = 1 if self.stage else 3
            self.board.extend(self.deck[:k])
            self.deck = self.deck[k:]
            self.stage += 1
            self.target = self.increases = 0
            for q in self.players:
                q["bet"] = 0
                if not q["folded"]:
                    q["action"] = ""
            self.todo = set(self.alive())
            self.turn = self.first
        self.turn = (self.turn + 1) % 2
        while self.turn not in self.todo:
            self.turn = (self.turn + 1) % 2

    def outcome(self):
        """(winner seat or None, why). A split pot is a draw (winner None)."""
        w = self.result["winners"]
        return (w[0] if len(w) == 1 else None), self.result["why"]


# ---------------------------------------------------------------- Connect Four
def line(board, c, p):
    rows_with_space = [idx for idx, row in enumerate(board) if row[c] is None]
    r = rows_with_space[-1] if rows_with_space else -1
    if r < 0:
        return []
    for x, y in [(1, 0), (0, 1), (1, 1), (1, -1)]:
        cells = [r * 7 + c]
        for d in (-1, 1):
            i = d
            while True:
                rr, cc = r + i * y, c + i * x
                if 0 <= rr < 6 and 0 <= cc < 7 and board[rr][cc] == p:
                    cells.append(rr * 7 + cc)
                    i += d
                else:
                    break
        if len(cells) >= 4:
            return cells
    return []


class ConnectFour:
    game = "connect-four"

    def __init__(self, first: int = 0):
        self.board = [[None] * 7 for _ in range(6)]
        self.turn = first
        self.first = first
        self.result = None
        self.marked = []
        self.log = []
        self.names = ["seat0", "seat1"]

    def set_names(self, names):
        self.names = list(names)

    @property
    def done(self):
        return self.result is not None

    def legal(self):
        return [i for i, x in enumerate(self.board[0]) if x is None]

    def view(self, seat=None):
        seat = self.turn if seat is None else seat
        return {"game": "four", "me": seat, "seats": 2, "first": self.first,
                "board": [r[:] for r in self.board], "legal": self.legal()}

    def snapshot(self):
        return {"board": [r[:] for r in self.board], "nextToAct": None if self.done else self.turn,
                "marked": list(self.marked), "result": self.result}

    def move(self, a):
        if self.done or a not in self.legal():
            return
        i = self.turn
        self.marked = line(self.board, a, i)
        r = max(idx for idx, row in enumerate(self.board) if row[a] is None)
        self.board[r][a] = i
        self.log.append(f"{self.names[i]} drops in column {a + 1}")
        if self.marked:
            self.result = {"winners": [i], "why": "Four in a row"}
            return
        if None not in self.board[0]:
            self.result = {"winners": [], "why": "Board full"}
            return
        self.turn = (i + 1) % 2

    def outcome(self):
        w = self.result["winners"]
        return (w[0] if len(w) == 1 else None), self.result["why"]


# ---------------------------------------------------------------- Dice Race
class DiceRace:
    game = "dice-race"

    def __init__(self, rng, first: int = 0):
        self.rng = rng
        self.turn = first
        self.first = first
        self.pending = 0
        self.die = 0
        self.scores = [0, 0]
        self.result = None
        self.log = []
        self.names = ["seat0", "seat1"]

    def set_names(self, names):
        self.names = list(names)

    @property
    def done(self):
        return self.result is not None

    def legal(self):
        return ["roll", "bank"] if self.pending else ["roll"]

    def view(self, seat=None):
        seat = self.turn if seat is None else seat
        return {"game": "dice", "me": seat, "seats": 2, "first": self.first, "scores": self.scores[:],
                "pending": self.pending, "die": self.die, "legal": self.legal()}

    def snapshot(self):
        return {"scores": self.scores[:], "pending": self.pending, "die": self.die,
                "nextToAct": None if self.done else self.turn, "result": self.result}

    def move(self, a):
        if self.done or a not in self.legal():
            return
        i = self.turn
        name = self.names[i]
        if a == "roll":
            self.die = self.rng(6) + 1
            self.log.append(f"{name} rolls {self.die}" + (f" · loses {self.pending}" if self.die == 1 else ""))
            if self.die != 1:
                self.pending += self.die
                return
        else:
            self.scores[i] += self.pending
            self.log.append(f"{name} banks {self.pending}")
            self.pending = 0
            if self.scores[i] >= 30:
                self.result = {"winners": [i], "why": "Reached 30 points"}
                return
        self.pending = 0
        self.turn = (i + 1) % 2

    def outcome(self):
        w = self.result["winners"]
        return (w[0] if len(w) == 1 else None), self.result["why"]


# ---------------------------------------------------------------- Tank Duel
MAPS = {
    "Delta": [
        "...............", "...##..~..##...", ".......~.......", "..~..#...#..~..", "..~....#....~..",
        "..~..#...#..~..", ".......~.......", "...##..~..##...", "...............",
    ],
    "Quarry": [
        ".....#...#.....", ".##....~....##.", "....#..~..#....", "....#.....#....", "...~~~...~~~...",
        "....#.....#....", "....#..~..#....", ".##....~....##.", ".....#...#.....",
    ],
}
DX = [0, 1, 0, -1]
DY = [-1, 0, 1, 0]
DIR_NAMES = ["up", "right", "down", "left"]


def _cell(mp, x, y):
    if 0 <= y < len(mp) and 0 <= x < len(mp[y]):
        return mp[y][x]
    return None


class TankDuel:
    """Simultaneous ticks (250 ms on the page), 120 ticks = 30 s."""
    game = "tank-duel"

    def __init__(self, terrain: str = "Delta"):
        self.terrain = terrain
        self.map = MAPS[terrain]
        self.tick = 0
        self.result = None
        self.shots = []
        self.log = []
        self.tanks = [{"x": x, "y": 4, "dir": 3 if i else 1, "hp": 3, "cool": 0} for i, x in enumerate([1, 13])]
        self.names = ["seat0", "seat1"]

    def set_names(self, names):
        self.names = list(names)

    @property
    def done(self):
        return self.result is not None

    def view(self, me):
        return {"game": "tank", "me": me, "seats": 2, "tick": self.tick, "map": self.map[:],
                "tanks": [dict(t) for t in self.tanks], "shots": [dict(s) for s in self.shots]}

    def snapshot(self):
        return {"tick": self.tick, "terrain": self.terrain, "tanks": [dict(t) for t in self.tanks],
                "shots": [dict(s) for s in self.shots], "result": self.result}

    @staticmethod
    def normalize(a):
        a = a if isinstance(a, dict) else {}
        d = a.get("dir")
        ok = isinstance(d, int) and not isinstance(d, bool) and d in (0, 1, 2, 3)
        return {"dir": d if ok else None, "move": a.get("move") is True, "fire": a.get("fire") is True}

    def advance(self, inputs):
        if self.done:
            return
        moves = []
        for i in range(2):
            m = self.normalize(inputs[i])
            moves.append({**m, "dir": self.tanks[i]["dir"] if m["dir"] is None else m["dir"]})
        dest = []
        for i in range(2):
            t, m = self.tanks[i], moves[i]
            px, py = t["x"] + DX[m["dir"]], t["y"] + DY[m["dir"]]
            o = self.tanks[1 - i]
            if m["move"] and _cell(self.map, px, py) == "." and not (px == o["x"] and py == o["y"]):
                dest.append((px, py))
            else:
                dest.append((t["x"], t["y"]))
        for i, t in enumerate(self.tanks):
            if dest[0] != dest[1]:
                t["x"], t["y"] = dest[i]
            t["dir"] = moves[i]["dir"]
            if moves[i]["fire"] and not t["cool"]:
                self.shots.append({"x": t["x"], "y": t["y"], "dir": t["dir"], "owner": i})
                t["cool"] = 2
            if t["cool"]:
                t["cool"] -= 1
        for j in range(3):
            kept = []
            for s in self.shots:
                if j:
                    s["x"] += DX[s["dir"]]
                    s["y"] += DY[s["dir"]]
                c = _cell(self.map, s["x"], s["y"])
                if c not in (".", "~"):
                    continue
                e = self.tanks[1 - s["owner"]]
                if not (e["x"] == s["x"] and e["y"] == s["y"]):
                    kept.append(s)
                    continue
                e["hp"] = max(0, e["hp"] - 1)
                self.log.append(f"{self.names[s['owner']]} hits · {e['hp']} HP left")
            self.shots = kept
        self.tick += 1
        a, b = self.tanks[0]["hp"], self.tanks[1]["hp"]
        if self.tick >= 120 or a == 0 or b == 0:
            winners = [] if a == b else [0 if a > b else 1]
            why = ("Double knockout" if a == b else "Knockout") if (not a or not b) else ("Equal health" if a == b else "More health at time")
            self.result = {"winners": winners, "why": why}

    def outcome(self):
        w = self.result["winners"]
        return (w[0] if len(w) == 1 else None), self.result["why"]
