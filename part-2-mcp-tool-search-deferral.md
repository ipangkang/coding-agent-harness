# MCP Tool Search Deferral: Cutting 46k-Token Static Tool Prefixes by 43.8%

*Part 2 of 5 · [Series Overview](coding-agent-harness-efficiency-benchmark.md) · 3-Minute Read · Evaluated on 32 MCP Servers (162 Tools)*

Connect 32 Model Context Protocol (MCP) servers—162 tools in total—to a coding agent, and inlining every JSON schema burns **46,168 tokens** on every single API turn before the model reads one line of your repository.

**MCP Tool Search Deferral** removes that upfront tax. Once active tool schemas cross **27.5k tokens** or **64 tools**, the harness replaces raw schemas with a compact catalog under **2,000 tokens** and loads full schemas on demand. On **MiniMax M4**, paying 3.5 extra lookup requests cuts average input by **46.4%**, cuts cache-weighted cost by **43.8%**, and lifts pass rate by **+4.5 points**.

## How Threshold-Triggered Deferral Works

- **Eager schema inlining (Before):** All 162 full JSON schemas sit in the prompt on Turn 1 and get replayed on every turn, even though over 95% of those tools are never called.
- **Deferred search + catalog (After):** Automatically activates above **27.5k tokens** or **64 tools**. The prompt keeps only a ≤ 2,000-token index of tool names and summaries, and the agent queries a search tool to hydrate only the 2–5 schemas it needs.

Every static schema pays a linear prefix tax across all $N$ turns:

$$\text{Fixed Prefix Tax} = N \cdot \bar{D}$$

Cutting $\bar{D}$ from **46,168 tokens** down to **≤ 2,000 tokens** plus a handful of hydrated tools easily pays for the **+3.5 extra lookup requests** per task (13.3 → 16.8).

## Measured Impact on 32 MCP Servers (162 Tools)

![MCP Tool Search Deferral prefix slimming and MiniMax M4 ablation](assets/fig-part2-mcp-tool-search.png)
*Left: Per-turn static schema prefix drops by more than 95%. Right: End-to-end impact on MiniMax M4 across 32 MCP servers (162 tools), showing lower cost and higher pass rate.*

| Metric (MiniMax M4 · 162 MCP Tools) | Inline All Schemas | Deferred Search + Catalog | Delta |
| --- | ---: | ---: | ---: |
| Static schema prefix per turn | 46,168 tokens | ≤ 2,000 tokens | −95.7% |
| **Average input tokens per task** | **1,016k** | **545k** | **−46.4%** |
| **Cache-weighted cost** | Baseline | Deferred | **−43.8%** |
| API requests per task | 13.3 | 16.8 | +3.5 lookups |
| Task pass rate | 88.5% | 93.0% | +4.5 pt |

The token reduction transfers cleanly across model generations: Tool Search cuts total tokens by **2.02×** on **MiniMax M3.1-Flash**, **1.85×** on **DeepSeek-V4.1-Flash-1017**, and **1.87×** on **MiniMax M4**.

## Why You Cannot Skip the Compact Catalog

> **Cross-lingual failure mode:** Hiding tools completely without a lightweight catalog breaks search discovery. When developers prompt in Chinese while MCP tool identifiers are written in English, blind search without a catalog sees **Recall@5 collapse to 11.1% (0.111)**. Spending under 2,000 tokens on a compact catalog gives the model enough vocabulary to query accurately in any language.

## Quick Answers

**When should a harness turn on MCP Tool Search Deferral?**
Keep tools inline for small setups where lookup latency outweighs schema size, and trigger deferral automatically once active schemas exceed 27.5k tokens or 64 tools.

**Why does deferring schemas also improve pass rate (+4.5 points)?**
Removing 150+ irrelevant tool definitions cuts distraction in the prompt, so the model spends its attention on the few schemas actually relevant to the user's task. This efficiency gain also transfers cleanly across model tiers, saving 1.85×–2.02× weighted tokens across MiniMax M3.1-Flash, DeepSeek-V4.1-Flash-1017, and MiniMax M4.

---

**Navigation:** [← Part 1: Programmatic Tool Calling (PTC)](part-1-programmatic-tool-calling.md) · [Next: Part 3 — Prefix Freezing & Earlier Compaction →](part-3-prefix-freezing-compaction.md)
