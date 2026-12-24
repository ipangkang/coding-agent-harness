import json, os, sys
from datetime import datetime
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "output")
GAMES = ["texas-holdem", "connect-four", "dice-race", "tank-duel"]
def iso(s):
    datetime.fromisoformat(s.replace("Z", "+00:00"))
def isint(x): return isinstance(x, int) and not isinstance(x, bool)
errs = []
lb = json.load(open(os.path.join(OUT, "leaderboard.json")))
try: iso(lb["updatedAt"])
except Exception: errs.append("leaderboard.updatedAt not ISO")
if lb["games"] != GAMES: errs.append("leaderboard.games mismatch")
for m in lb["models"]:
    for k in ("id", "name", "provider", "overall", "byGame"): 
        if k not in m: errs.append(f"model missing {k}")
    o = m["overall"]
    if not all(isint(o.get(k)) for k in ("wins", "losses", "draws", "matches")): errs.append("overall ints")
    if not isinstance(o.get("winRate"), (int, float)): errs.append("winRate")
    if o["wins"] + o["losses"] + o["draws"] != o["matches"]: errs.append("overall sum")
    for g, b in m["byGame"].items():
        if g not in GAMES or not all(isint(b.get(k)) for k in ("wins", "losses", "draws", "matches")): errs.append("byGame")
recount = {}
total = 0
for g in GAMES:
    p = os.path.join(OUT, "replays", f"{g}.json")
    if not os.path.exists(p): continue
    d = json.load(open(p))
    if d["game"] != g: errs.append(f"{g}: game field")
    try: iso(d["updatedAt"])
    except Exception: errs.append(f"{g}: updatedAt")
    for mt in d["matches"]:
        total += 1
        for k in ("id", "playedAt", "players", "winner", "summary", "metrics", "turns"):
            if k not in mt: errs.append(f"{mt.get('id')}: missing {k}")
        if mt["winner"] not in (0, 1, None): errs.append("winner")
        if [pl["seat"] for pl in mt["players"]] != [0, 1]: errs.append("seats")
        if not (isint(mt["metrics"]["totalTurns"]) and isint(mt["metrics"]["avgLatencyMs"])): errs.append("metrics")
        for tn in mt["turns"]:
            if tn["seat"] not in (0, 1) or not isinstance(tn["action"], str) or not isinstance(tn["reasoning"], str) or not isinstance(tn["stateSnapshot"], dict):
                errs.append(f"turn shape {mt['id']}"); break
            if not any(a["attempts"] for a in [tn.get("meta", {})]) and not tn.get("meta", {}).get("decisionReused"):
                errs.append(f"turn without real model call {mt['id']}")
        for pl in mt["players"]:
            r = recount.setdefault(pl["modelId"], [0, 0, 0])
            r[2 if mt["winner"] is None else (0 if mt["winner"] == pl["seat"] else 1)] += 1
for m in lb["models"]:
    o = m["overall"]; r = recount.get(m["id"], [0, 0, 0])
    if [o["wins"], o["losses"], o["draws"]] != r: errs.append(f"leaderboard mismatch for {m['id']}")
print(f"matches checked: {total}; errors: {len(errs)}")
for e in errs[:30]: print(" -", e)
sys.exit(1 if errs else 0)
