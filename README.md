# Coding Agent Harness Efficiency Series

**Live Site (GitHub Pages):** [https://ipangkang.github.io/coding-agent-harness/](https://ipangkang.github.io/coding-agent-harness/)

A six-part engineering benchmark series analyzing why the exact same LLM checkpoint can cost **2.33×** more raw tokens (and **2.23×** more cache-weighted cost) depending on the coding agent harness—plus five focused 3-minute deep dives into the architecture mechanisms that cut token spend without losing accuracy.

Every article is provided as both a standalone, static HTML page (with native MathML formulas, light/dark themes, and `TechArticle` + `FAQPage` structured data) and a clean GitHub-readable Markdown file. All links and assets use pure relative paths, so the repository deploys directly to GitHub Pages.

## Series Index

| Part | Topic | Read Online (HTML) | Markdown |
| --- | --- | --- | --- |
| **Overview** | 8 Coding Harnesses, 1 Shared MiniMax M4 Checkpoint, 230 Hard Tasks | [Read Online](https://ipangkang.github.io/coding-agent-harness/) | [coding-agent-harness-efficiency-benchmark.md](coding-agent-harness-efficiency-benchmark.md) |
| **Part 1** | Programmatic Tool Calling (PTC): Batched Execution & Timeout Budgets | [Read Online](https://ipangkang.github.io/coding-agent-harness/part-1-programmatic-tool-calling.html) | [part-1-programmatic-tool-calling.md](part-1-programmatic-tool-calling.md) |
| **Part 2** | MCP Tool Search Deferral: Cutting 46k-Token Static Tool Prefixes | [Read Online](https://ipangkang.github.io/coding-agent-harness/part-2-mcp-tool-search-deferral.html) | [part-2-mcp-tool-search-deferral.md](part-2-mcp-tool-search-deferral.md) |
| **Part 3** | Prefix Freezing & Earlier Context Compaction With Retrieval | [Read Online](https://ipangkang.github.io/coding-agent-harness/part-3-prefix-freezing-compaction.html) | [part-3-prefix-freezing-compaction.md](part-3-prefix-freezing-compaction.md) |
| **Part 4** | Compact Browser & Desktop Perception: Shrinking DOM & UI Payloads | [Read Online](https://ipangkang.github.io/coding-agent-harness/part-4-compact-perception.html) | [part-4-compact-perception.md](part-4-compact-perception.md) |
| **Part 5** | Asymmetric Coordinator–Worker Routing & Model Upgrade Durability | [Read Online](https://ipangkang.github.io/coding-agent-harness/part-5-model-routing-durability.html) | [part-5-model-routing-durability.md](part-5-model-routing-durability.md) |

Reference open-source harness: [github.com/MiniMax-AI/minimax-code](https://github.com/MiniMax-AI/minimax-code) (MIT).
