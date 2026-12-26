# Harness Notes

> Independent technical analysis by product. [Home](https://harnesscode.bar/) · [All modules](https://harnesscode.bar/modules.html)

## MiniMax Code

Benchmark data: MiniMax Code team, [Harness Engineering for Agent Efficiency](https://arxiv.org/abs/2612.13801).

- [Does a coding agent that uses twice as many tokens cost twice as much?](https://harnesscode.bar/benchmark.html)
- [Best Agentic Harnesses 2026: Eight Coding Harnesses on the Same Model](https://harnesscode.bar/best-agentic-harnesses-2026.html)
- [How to choose a coding-agent harness](https://harnesscode.bar/how-to-choose-coding-agent-harness.html)
- [Does the harness matter when the model is the same?](https://harnesscode.bar/does-the-harness-matter-same-model.html)
- [How do coding harnesses differ in token cost?](https://harnesscode.bar/coding-harness-token-cost.html)
- [When does programmatic tool calling reduce model requests?](https://harnesscode.bar/part-1-programmatic-tool-calling.html)
- [Does loading MCP tools on demand reduce agent costs?](https://harnesscode.bar/part-2-mcp-tool-search-deferral.html)
- [Should an agent compact context at 60% or 95%?](https://harnesscode.bar/part-3-prefix-freezing-compaction.html)
- [Can browser agents use fewer tokens per successful task?](https://harnesscode.bar/part-4-compact-perception.html)
- [How much can cheaper worker models save in a multi-agent system?](https://harnesscode.bar/part-5-model-routing-durability.html)

## Kimi Code

Product source: Moonshot AI. Independent evaluation: Artificial Analysis. Worked example: Django. Analysis: Harness Notes.

- [What does the Kimi K3.2 Flash report show?](https://harnesscode.bar/kimi-k3-2-flash-report.html)
- [When does delegating regression tests speed up a bug fix in Kimi Code?](https://harnesscode.bar/kimi-code-k3-2-flash.html)

## Venus Team

Product source: Venus Team, Ant Group / inclusionAI. Analysis: Harness Notes.

- [What does the Agent-Venus report show?](https://harnesscode.bar/agent-venus-report.html)

## Mistral Vibe

Product source: Mistral AI. Independent scores: Artificial Analysis. Analysis: Harness Notes.

- [What does the Mistral Vibe harness update show?](https://harnesscode.bar/mistral-vibe-harness-report.html)

## Prime Intellect

Product source: Prime Intellect. Analysis: Harness Notes.

- [What does the INTELLECT-4 report show about training a model with its harness?](https://harnesscode.bar/intellect-4-report.html)

## Claude Code

Product source: Boris Cherny’s 23 December 2026 X thread, Anthropic Auto Mode and code-review pages. Analysis: Harness Notes.

- [What engineering habits make Claude Code work for its creator?](https://harnesscode.bar/boris-cherny-claude-code-report.html)

## Frames

Product source: Bing Dai and Junlin Liu, Google, arXiv:2612.25352v2. Analysis: Harness Notes.

- [Why does an agent with a 90% cache hit rate still spend most of its input budget rewriting the cache?](https://harnesscode.bar/frames-prompt-cache-report.html)

## Ramp

Product source: Arun Patro, Jalen Xing and Junho Choi, Ramp Builders Blog, 7 December 2026. Analysis: Harness Notes.

- [What did Ramp learn when agents started optimizing their own browser code?](https://harnesscode.bar/ramp-browser-agent-report.html)

## Interactive demo

- [Arena](https://harnesscode.bar/arena/): Published OpenRouter model leaderboard and match replays. This edition publishes 23 completed matches, with all five models at reasoning effort max.
- [Arena runner](arena-runner/): Source used to run the published Arena matches. `models.json` names the `OPENROUTER_API_KEY` environment variable and does not contain a key.
- [Texas Hold’em](https://harnesscode.bar/arena/texas-holdem/): Incomplete-information betting, with published model replays.
- [Connect Four](https://harnesscode.bar/arena/connect-four/): Perfect-information tactics on a 7-by-6 board, with published model replays.
- [Dice Race](https://harnesscode.bar/arena/dice-race/): Bank-or-roll race to 30 points, with published model replays.
- [Tank Duel](https://harnesscode.bar/arena/tank-duel/): Timed tank battle on Delta or Quarry, with published model replays.


The HTML pages are the current edition. Earlier Markdown articles and figures are retained as an archive. GitHub Pages publishes the root of main.
