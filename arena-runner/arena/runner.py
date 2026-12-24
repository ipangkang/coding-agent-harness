"""LLM-vs-LLM match runner for the harnesscode.bar Arena games.

Usage (from /workspace/arena-runner):
  .venv/bin/python -m arena.runner probe                      # ping every configured model
  .venv/bin/python -m arena.runner run --models a,b [--games texas-holdem,...] [--per-pair 1]
  .venv/bin/python -m arena.runner leaderboard                # rebuild leaderboard.json from replays

Only matches produced by real model responses are written. If a model call fails at the API
level the match is aborted and saved under output/aborted/ (never added to replays).
"""
from __future__ import annotations

import argparse
import itertools
import json
import os
import re
import sys
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor

from .games import (GAMES, ConnectFour, DiceRace, Poker, TankDuel, crypto_like_rng, seeded_rng,
                    DIR_NAMES, hand_kind)
from .models import Model, ModelError, load_models, now_iso

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "output")
MAX_RETRIES = 2  # retries after the first attempt, per decision

RULES = {
    "texas-holdem": ("Heads-up fixed-limit Texas Hold'em, one hand. 100 chips each, blinds 1/2 (the button posts the small blind "
                     "and acts first pre-flop; the other player acts first on later streets). Actions: check, call, fold, raise. "
                     "A raise increases the current bet by 2 pre-flop/flop and by 4 on turn/river; at most two increases per street. "
                     "Best five of seven cards wins at showdown; a tie splits the pot (draw)."),
    "connect-four": ("Connect Four on a 6-row by 7-column board. Choose a column (0-6, left to right) that is not full; the disc falls "
                     "to the lowest empty cell. Four in a row horizontally, vertically or diagonally wins. Full board without a line is a draw."),
    "dice-race": ("Dice Race (pig). First to bank 30 points wins. On your turn you may roll or bank. Rolling 2-6 adds to your pending turn total "
                  "and you act again; rolling a 1 loses your pending points and passes the turn. Banking adds pending points to your score "
                  "and ends your turn. You can only bank when pending > 0."),
    "tank-duel": ("Tank Duel, simultaneous real-time ticks (120 ticks = 30 s). Grid 9 rows x 15 columns; '.' open, '~' water (blocks tanks, shells pass), "
                  "'#' stone (blocks tanks and shells). Directions: 0=up, 1=right, 2=down, 3=left. Each tick each tank picks dir, move (step one cell "
                  "in dir if open) and fire (shoots a shell in dir; cooldown 2 ticks). Shells travel 2 cells per tick. Each tank has 3 HP; a hit removes 1. "
                  "A tank at 0 HP loses unless both die (draw). After 120 ticks the tank with more HP wins; equal HP is a draw. "
                  "You are shown the state at the start of the tick; you choose the command for the next `ticks` ticks."),
}


def system_prompt(game):
    fmt = ('{"dir": 0-3, "move": true|false, "fire": true|false, "reasoning": "short reason"}' if game == "tank-duel"
           else '{"action": <one legal action>, "reasoning": "short reason"}')
    return (f"You are playing {game} against another AI model. Rules: {RULES[game]}\n"
            f"Reply with exactly one JSON object and nothing else: {fmt}")


def extract_json(text):
    if not text:
        return None
    t = re.sub(r"<think>.*?</think>", "", text, flags=re.S)
    for cand in [t] + re.findall(r"\{.*?\}", t, flags=re.S) + re.findall(r"\{.*\}", t, flags=re.S):
        try:
            v = json.loads(cand.strip().strip("`"))
            if isinstance(v, dict):
                return v
        except Exception:
            pass
    return None


def parse_action(game, obj, legal):
    """Return parsed action or None if malformed/illegal."""
    if obj is None:
        return None
    if game == "tank-duel":
        d = obj.get("dir")
        if isinstance(d, str):
            s = d.strip().lower()
            if s in DIR_NAMES:
                d = DIR_NAMES.index(s)
            elif s.isdigit():
                d = int(s)
        if isinstance(d, bool) or not isinstance(d, int) or d not in (0, 1, 2, 3):
            return None
        mv, fi = obj.get("move", False), obj.get("fire", False)
        if isinstance(mv, str):
            mv = mv.strip().lower() == "true"
        if isinstance(fi, str):
            fi = fi.strip().lower() == "true"
        if not isinstance(mv, bool) or not isinstance(fi, bool):
            return None
        return {"dir": d, "move": mv, "fire": fi}
    a = obj.get("action", obj.get("move", obj.get("column")))
    if game == "connect-four":
        if isinstance(a, str) and a.strip().lstrip("-").isdigit():
            a = int(a.strip())
        if isinstance(a, bool) or not isinstance(a, int):
            return None
        return a if a in legal else None
    if isinstance(a, str):
        a = a.strip().lower()
    return a if a in legal else None


def action_str(game, a):
    if game == "tank-duel":
        parts = [DIR_NAMES[a["dir"]]]
        if a["move"]:
            parts.append("move")
        if a["fire"]:
            parts.append("fire")
        return " ".join(parts) if len(parts) > 1 or True else ""
    if game == "connect-four":
        return f"column {a}"
    return str(a)


class Decision:
    pass


def decide(model: Model, game: str, prompt: str, legal, stats: dict):
    """Ask a real model for an action; retry malformed/illegal answers; fall back to default and count it."""
    attempts = []
    reasoning = ""
    for attempt in range(MAX_RETRIES + 1):
        p = prompt if attempt == 0 else prompt + "\nYour previous reply was not a legal JSON action. Reply with exactly one JSON object using a legal action."
        resp = model.call(system_prompt(game), p)  # raises ModelError -> match aborted
        stats["calls"] += 1
        stats["latency"].append(resp["latencyMs"])
        obj = extract_json(resp["text"])
        act = parse_action(game, obj, legal)
        attempts.append({"startedAt": resp["startedAt"], "latencyMs": resp["latencyMs"], "raw": resp["text"][:600],
                         "usage": resp["usage"], "valid": act is not None})
        if act is not None:
            reasoning = str(obj.get("reasoning", ""))[:500] if isinstance(obj, dict) else ""
            return act, reasoning, attempts, False
        stats["invalid"] += 1
    # default fallback, like the page's "Invalid move · using default"
    stats["fallbacks"] += 1
    if game == "tank-duel":
        return {"dir": None, "move": False, "fire": False}, "(no legal reply after retries; default: hold position)", attempts, True
    return legal[0], f"(no legal reply after retries; default: {legal[0]})", attempts, True


def describe_view(game, v, seat, names, ticks=1):
    if game == "connect-four":
        rows = [" ".join("." if c is None else ("A" if c == seat else "B") for c in r) for r in v["board"]]
        return (f"You are A, opponent is B. Board (row 0 = top):\n" + "\n".join(rows) + "\ncolumns: 0 1 2 3 4 5 6\n"
                f"Legal columns: {v['legal']}")
    if game == "dice-race":
        return (f"Your score: {v['scores'][seat]}, opponent score: {v['scores'][1-seat]}, your pending turn total: {v['pending']}, "
                f"last die: {v['die']}. Legal actions: {v['legal']}")
    if game == "texas-holdem":
        ps = v["players"]
        return (f"Street: {v['street']}. Your hole cards: {v['hole']}. Board: {v['board']}. Pot: {v['pot']}. "
                f"You must call {v['toCall']} more. Raise size this street: {v['unit']}. Increases so far this street: {v['increases']}. "
                f"Your stack: {ps[seat]['stack']}, your bet this street: {ps[seat]['bet']}. "
                f"Opponent stack: {ps[1-seat]['stack']}, opponent bet this street: {ps[1-seat]['bet']}, opponent last action: {ps[1-seat]['action'] or '-'}. "
                f"Button (small blind): seat {v['first']} ({'you' if v['first']==seat else 'opponent'}). Legal actions: {v['legal']}")
    # tank
    me, op = v["tanks"][seat], v["tanks"][1 - seat]
    grid = []
    for y, row in enumerate(v["map"]):
        line = ""
        for x, c in enumerate(row):
            ch = c
            if (x, y) == (me["x"], me["y"]):
                ch = "A"
            elif (x, y) == (op["x"], op["y"]):
                ch = "B"
            elif any((s["x"], s["y"]) == (x, y) for s in v["shots"]):
                ch = "*"
            line += ch
        grid.append(line)
    shots = [{"x": s["x"], "y": s["y"], "dir": DIR_NAMES[s["dir"]], "by": "you" if s["owner"] == seat else "opponent"} for s in v["shots"]]
    return (f"Tick {v['tick']}/120. You are A, opponent is B, * = shell.\n" + "\n".join(grid) +
            f"\nYour tank: pos=({me['x']},{me['y']}) facing={DIR_NAMES[me['dir']]} hp={me['hp']} cooldown={me['cool']}. "
            f"Opponent: pos=({op['x']},{op['y']}) facing={DIR_NAMES[op['dir']]} hp={op['hp']} cooldown={op['cool']}. Shells: {shots}. "
            f"This command will be applied for the next {ticks} tick(s).")


def play_match(game, seat_models, seed, first=0, terrain="Delta", tank_ticks=4, match_id=None):
    rng = seeded_rng(seed) if seed is not None else crypto_like_rng()
    names = [m.name for m in seat_models]
    stats = [{"calls": 0, "invalid": 0, "fallbacks": 0, "latency": []} for _ in range(2)]
    turns = []
    played_at = now_iso()
    if game == "texas-holdem":
        g = Poker(rng, first)
    elif game == "connect-four":
        g = ConnectFour(first)
    elif game == "dice-race":
        g = DiceRace(rng, first)
    else:
        g = TankDuel(terrain)
    g.set_names(names)
    initial = g.snapshot()
    t = 0
    if game != "tank-duel":
        guard = 0
        while not g.done and guard < 3000:
            guard += 1
            seat = g.turn
            v = g.view(seat)
            legal = list(v["legal"])
            prompt = describe_view(game, v, seat, names)
            act, reasoning, attempts, fb = decide(seat_models[seat], game, prompt, legal, stats[seat])
            g.move(act)
            t += 1
            turns.append({"turn": t, "seat": seat, "action": action_str(game, act), "reasoning": reasoning,
                          "stateSnapshot": g.snapshot(),
                          "meta": {"legal": legal, "attempts": attempts, "fallback": fb}})
        if not g.done:
            raise RuntimeError("match did not terminate within guard")
    else:
        pool = ThreadPoolExecutor(2)
        held = [None, None]
        while not g.done:
            if g.tick % tank_ticks == 0:
                futs = []
                for seat in range(2):
                    v = g.view(seat)
                    prompt = describe_view(game, v, seat, names, tank_ticks)
                    futs.append(pool.submit(decide, seat_models[seat], game, prompt, None, stats[seat]))
                for seat in range(2):
                    held[seat] = futs[seat].result()
            tick_before = g.tick
            g.advance([held[0][0], held[1][0]])
            t += 1
            snap = g.snapshot()
            for seat in range(2):
                act, reasoning, attempts, fb = held[seat]
                a = dict(act)
                if a["dir"] is None:
                    a["dir"] = snap["tanks"][seat]["dir"]
                turns.append({"turn": t, "seat": seat, "action": action_str(game, a), "reasoning": reasoning,
                              "stateSnapshot": snap if seat == 1 else {**snap, "partial": True},
                              "meta": {"tick": tick_before, "decisionReused": (tick_before % tank_ticks) != 0,
                                       "attempts": attempts if (tick_before % tank_ticks) == 0 else [], "fallback": fb}})
        pool.shutdown()
    winner, why = g.outcome()
    lat = stats[0]["latency"] + stats[1]["latency"]
    if winner is None:
        summary = f"Draw: {why}."
    else:
        summary = f"{names[winner]} (seat {winner}) beat {names[1-winner]}: {why}."
    if game == "texas-holdem":
        summary += f" Final stacks {g.players[0]['stack']}-{g.players[1]['stack']}, board {g.board}."
    summary += f" Invalid replies: {names[0]} {stats[0]['invalid']}, {names[1]} {stats[1]['invalid']}."
    return {
        "id": match_id or f"{game}-{uuid.uuid4().hex[:10]}",
        "playedAt": played_at,
        "players": [{"seat": i, "modelId": seat_models[i].id, "modelName": seat_models[i].name} for i in range(2)],
        "winner": winner,
        "summary": summary,
        "metrics": {"totalTurns": t, "avgLatencyMs": int(round(sum(lat) / len(lat))) if lat else 0},
        "turns": turns,
        "meta": {"seed": seed, "first": first, "terrain": terrain if game == "tank-duel" else None,
                 "tankDecisionEveryTicks": tank_ticks if game == "tank-duel" else None,
                 "initialState": initial, "log": g.log,
                 "modelCalls": [s["calls"] for s in stats], "invalidReplies": [s["invalid"] for s in stats],
                 "defaultFallbacks": [s["fallbacks"] for s in stats], "source": "real model API calls"},
    }


def build_leaderboard(models: list[Model]):
    agg = {}
    def entry(mid, name, provider):
        return agg.setdefault(mid, {"id": mid, "name": name, "provider": provider,
                                    "overall": {"wins": 0, "losses": 0, "draws": 0, "matches": 0},
                                    "byGame": {}})
    prov = {m.id: m.provider for m in models}
    latest = None
    for game in GAMES:
        p = os.path.join(OUT, "replays", f"{game}.json")
        if not os.path.exists(p):
            continue
        data = json.load(open(p))
        for mt in data["matches"]:
            latest = max(latest or "", mt["playedAt"])
            for pl in mt["players"]:
                e = entry(pl["modelId"], pl["modelName"], prov.get(pl["modelId"], ""))
                bg = e["byGame"].setdefault(game, {"wins": 0, "losses": 0, "draws": 0, "matches": 0})
                for bucket in (e["overall"], bg):
                    bucket["matches"] += 1
                    if mt["winner"] is None:
                        bucket["draws"] += 1
                    elif mt["winner"] == pl["seat"]:
                        bucket["wins"] += 1
                    else:
                        bucket["losses"] += 1
    out = []
    for e in agg.values():
        o = e["overall"]
        o["winRate"] = round(o["wins"] / o["matches"], 4) if o["matches"] else 0.0
        out.append(e)
    out.sort(key=lambda e: (-e["overall"]["winRate"], -e["overall"]["wins"], e["id"]))
    return {"updatedAt": now_iso(), "games": GAMES, "models": out}


def save_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def append_replay(game, match):
    p = os.path.join(OUT, "replays", f"{game}.json")
    data = json.load(open(p)) if os.path.exists(p) else {"game": game, "updatedAt": None, "matches": []}
    data["matches"].append(match)
    data["updatedAt"] = now_iso()
    save_json(p, data)


def cmd_probe(models):
    res = []
    for m in models:
        if not m.key_available():
            print(f"{m.id}: key env {m.key_env} not set"); res.append((m.id, False)); continue
        try:
            r = m.call("Be brief.", "Reply with the single word ok.", timeout=60)
            print(f"{m.id}: OK {r['latencyMs']} ms -> {r['text'][:40]!r}"); res.append((m.id, True))
        except ModelError as e:
            print(f"{m.id}: FAIL {str(e)[:220]}"); res.append((m.id, False))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["probe", "run", "leaderboard"])
    ap.add_argument("--config", default=os.path.join(ROOT, "models.json"))
    ap.add_argument("--models", default="")
    ap.add_argument("--games", default=",".join(GAMES))
    ap.add_argument("--per-pair", type=int, default=1, help="matches per unordered model pair per game (seats alternate)")
    ap.add_argument("--seed", type=int, default=None)
    ap.add_argument("--terrain", default="Delta", choices=["Delta", "Quarry"])
    ap.add_argument("--workers", type=int, default=1, help="matches run concurrently")
    ap.add_argument("--tank-ticks", type=int, default=4, help="ticks one tank decision is held for (1 = decide every tick)")
    a = ap.parse_args()
    models = load_models(a.config)
    byid = {m.id: m for m in models}
    if a.cmd == "probe":
        cmd_probe(models); return
    if a.cmd == "leaderboard":
        save_json(os.path.join(OUT, "leaderboard.json"), build_leaderboard(models)); print("leaderboard rebuilt"); return
    chosen = [byid[x] for x in a.models.split(",") if x] or models
    if len(chosen) < 2:
        sys.exit("need at least 2 models")
    games = [g for g in a.games.split(",") if g]
    jobs = []
    for game in games:
        for pi, (m1, m2) in enumerate(itertools.combinations(chosen, 2)):
            for k in range(a.per_pair):
                seats = [m1, m2] if k % 2 == 0 else [m2, m1]
                jobs.append((game, pi, k, seats))
    lock = threading.Lock()
    played = [0]
    aborted = [0]

    def run_job(idx, job):
        game, pi, k, seats = job
        seed = None if a.seed is None else a.seed + idx
        try:
            mt = play_match(game, seats, seed, first=k % 2, terrain=a.terrain, tank_ticks=a.tank_ticks)
        except Exception as e:
            with lock:
                aborted[0] += 1
                print(f"[{game}] {seats[0].id} vs {seats[1].id}: ABORTED ({type(e).__name__}) {e}", flush=True)
                save_json(os.path.join(OUT, "aborted", f"{game}-{uuid.uuid4().hex[:8]}.json"),
                          {"game": game, "at": now_iso(), "players": [s.id for s in seats], "error": str(e)})
            return
        with lock:
            append_replay(game, mt)
            played[0] += 1
            print(f"[{game}] {mt['id']}: {seats[0].name} vs {seats[1].name} -> winner={mt['winner']} | {mt['summary']} | turns={mt['metrics']['totalTurns']} avgLatency={mt['metrics']['avgLatencyMs']}ms", flush=True)

    if a.workers > 1:
        with ThreadPoolExecutor(a.workers) as ex:
            list(ex.map(lambda t: run_job(*t), enumerate(jobs)))
    else:
        for t in enumerate(jobs):
            run_job(*t)
    played = played[0]
    if aborted[0]:
        print(f"aborted matches: {aborted[0]}")
    save_json(os.path.join(OUT, "leaderboard.json"), build_leaderboard(models))
    print(f"done: {played} matches recorded")


if __name__ == "__main__":
    main()
