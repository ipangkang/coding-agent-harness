# Prefix Freezing & Earlier Context Compaction: Stopping Silent KV-Cache Wipes

*Part 3 of 5 · [Series Overview](coding-agent-harness-efficiency-benchmark.md) · 3-Minute Read · Evaluated on MiniMax M4 & Adapted 1M-Tier BEAM*

Two subtle context-lifecycle mistakes quietly double coding-agent bills. The first is mutating a system prompt or tool list mid-session, which invalidates the entire KV cache. The second is waiting until the context window is 95% full before compacting, forcing dozens of turns to carry an oversized history.

Locking the prefix inside each compaction window cuts post-change uncached input by **95.9%** on **MiniMax M4**. Pairing that discipline with earlier compaction at **60%**—backed by on-demand history retrieval—cuts main-request cost by another **28%** while raising accuracy.

## 1. Prefix Freezing: Never Mutate the Top Mid-Window

Over a **150k-token** session history, editing a single byte near the top invalidates cached prefix reads and forces full 1.0× input pricing instead of the 0.2× cache-read rate:

$$\text{Cache-Miss Penalty} = (1.0 - 0.2) \cdot 150\text{k} = 120\text{k weighted tokens}$$

- **In-place prefix edit (Before):** Any mid-session tool or instruction change drops byte-identical prefix continuity to **0%**, triggering a ~120k weighted token spike.
- **Compaction-window freezing (After):** The system prompt and tool definitions stay locked until compaction. Mid-session updates append as a **140–296 token** delta note at the tail of the message stream, keeping continuity at **100%**.

Across all three tested models, prefix freezing eliminates the spike almost completely: post-change uncached input drops **95.9%** on **MiniMax M4**, **95.9%** on **DeepSeek-V4.1-Flash-1017**, and **94.7%** on **MiniMax M3.1-Flash**.

## 2. Earlier Compaction at 60%—Only With Retrieval

A 1M context window tempts teams to postpone compaction until **95%** capacity. That forces every intermediate turn to pay for replaying a massive prefix. Moving the compaction trigger down to **60%** of the window keeps the working prefix short—cutting main-request cost by **28%** (1.03× → 0.74×, or **−23%** including background summarization) on an adapted 1M-tier BEAM benchmark (8 long conversations, 144 questions, **MiniMax M3.1-Flash**), while lifting accuracy from **0.62 to 0.65**.

![Prefix freezing and earlier compaction with retrieval results](assets/fig-part3-prefix-compaction.png)
*Left: Freezing the prefix replaces a ~120k weighted KV-cache wipe with a 140–296 token tail note. Right: Compacting at 60% saves 28% main-request cost and lifts accuracy to 0.65, whereas turning off retrieval drops accuracy to 0.47.*

| Compaction Policy (Adapted 1M-Tier BEAM) | Main-Request Cost | Accuracy | Takeaway |
| --- | ---: | ---: | --- |
| Compact at 95% of context window (Default) | 1.03× | 0.62 | Replays bloated history too long |
| **Compact at 60% + On-Demand Retrieval** | **0.74× (−28%)** | **0.65** | −23% incl. background summary |
| Compact at 60% without Retrieval | — | 0.47 | Severe detail loss (−0.18 drop) |

> **Non-negotiable boundary:** Earlier compaction is only safe when paired with on-demand retrieval over compacted history. Summaries compress working tokens, while retrieval restores exact file paths, errors, or identifiers whenever the model needs them.

## Quick Answers

**When should structural prompt updates actually happen?**
Queue them as tiny 140–296 token tail notifications during the active window, then fold them into the frozen system prefix at the next compaction boundary when the KV cache resets anyway.

**Does compacting earlier hurt long-horizon recall?**
Only if you discard history permanently. With on-demand retrieval enabled, compacting at 60% actually improves BEAM accuracy from 0.62 to 0.65 while cutting main-request cost by 28%.

---

**Navigation:** [← Part 2: MCP Tool Search Deferral](part-2-mcp-tool-search-deferral.md) · [Next: Part 4 — Compact Browser & Desktop Perception →](part-4-compact-perception.md)
