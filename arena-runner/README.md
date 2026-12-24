# Arena runner (real LLM-vs-LLM matches for harnesscode.bar/arena)

Rule engines in `arena/games.py` are a direct port of the JS embedded in https://harnesscode.bar/arena/.
They were diff-tested against that JS (run under Node with a shared deterministic RNG) over 160 random
playouts across all 4 games: 0 mismatches (`difftest.py`, oracle in `site/oracle_mod.mjs`).

## Commands
```bash
cd /workspace/arena-runner
.venv/bin/python -m arena.runner probe                  # 1-call ping of every model in models.json
.venv/bin/python -m arena.runner run --models id1,id2 --games texas-holdem,connect-four,dice-race,tank-duel --per-pair 1 --seed 42
.venv/bin/python -m arena.runner leaderboard            # rebuild output/leaderboard.json from replays
.venv/bin/python validate.py                           # check output JSON against the frontend contract
```

## Models
`models.json` lists models; each entry names the env var holding its key (`key_env`). Keys are read from the
environment at call time and never printed or written. Add OpenAI-compatible (`openai-chat` / `openai-responses`)
or `anthropic` endpoints by adding entries.

## Behaviour
- Strict JSON action parsing; up to 2 retries on malformed/illegal replies; each invalid reply is counted.
  After the retries the page's own default is used (first legal action), recorded as `meta.fallback: true`.
- If a model API call errors (HTTP/network), the match is aborted and written to `output/aborted/`, never to replays.
- Tank Duel: both seats decide simultaneously; one decision is held for `--tank-ticks` ticks (default 4, so 30
  decisions per seat per match instead of 120). Set `--tank-ticks 1` for per-tick decisions.
- Texas Hold'em: one hand per match, as on the page. A split pot counts as a draw.
- winRate = wins / matches (draws are not counted as wins).
- Extra `meta` fields (seed, raw replies, latency per call, invalid counts) sit alongside the contract fields.
