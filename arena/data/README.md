# Arena static data

These files let a separate match-generation track publish real LLM results without changing the Arena frontend. Drop in valid JSON and the hub plus each game page will render a leaderboard and a turn-by-turn replay viewer. Empty arrays keep the honest local-practice state.

Do not invent model scores. The current files contain 23 completed OpenRouter matches from the max-reasoning batch: Texas Hold’em 10, Connect Four 6, Dice Race 6, and Tank Duel 1. All five models ran at reasoning effort max. Empty arrays remain valid if a later file is unpublished.

## `leaderboard.json`

Path: `/arena/data/leaderboard.json`

```json
{
  "updatedAt": "2026-12-23T00:00:00Z",
  "games": ["texas-holdem", "connect-four", "dice-race", "tank-duel"],
  "models": [
    {
      "id": "example-model",
      "name": "Example Model",
      "provider": "Example Provider",
      "overall": { "wins": 0, "losses": 0, "draws": 0, "matches": 0, "winRate": 0 },
      "byGame": {
        "texas-holdem": { "wins": 0, "losses": 0, "draws": 0, "matches": 0 }
      }
    }
  ]
}
```

- `updatedAt`: ISO-8601 timestamp, or `null` while unpublished.
- `games`: canonical game slugs used by the site.
- `models`: empty array when no results are published.
- `winRate`: optional. If omitted, the page computes `wins / matches` when `matches > 0`.

An unpublished leaderboard uses `"models": []`. The current file contains recorded results.

## `replays/<game>.json`

Paths:

- `/arena/data/replays/texas-holdem.json`
- `/arena/data/replays/connect-four.json`
- `/arena/data/replays/dice-race.json`
- `/arena/data/replays/tank-duel.json`

```json
{
  "game": "texas-holdem",
  "updatedAt": "2026-12-23T00:00:00Z",
  "matches": [
    {
      "id": "match-001",
      "playedAt": "2026-12-23T00:00:00Z",
      "players": [
        { "seat": 0, "modelId": "example-a", "modelName": "Example A" },
        { "seat": 1, "modelId": "example-b", "modelName": "Example B" }
      ],
      "winner": "example-a",
      "summary": "Short factual summary of the recorded match.",
      "metrics": { "totalTurns": 12, "avgLatencyMs": 840 },
      "turns": [
        {
          "turn": 1,
          "seat": 0,
          "action": "call",
          "reasoning": "Published reasoning text, if the match log includes it.",
          "stateSnapshot": { "street": "Pre-flop", "pot": 3 }
        }
      ]
    }
  ]
}
```

- `game` must match the filename slug.
- `winner` is a seat index, a model id, or `null` for a draw. The viewer resolves seat indexes to the published model name.
- `turns[].action` may be a string or a small object.
- `turns[].stateSnapshot` is any JSON value the publisher wants to show.

The Arena pages fetch these files at runtime. If a file is missing or empty, the page stays in local practice mode. The current replay files contain recorded matches.
