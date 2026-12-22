# Asymmetric Coordinator–Worker Routing & Harness Upgrade Durability

*Part 5 of 5 · [Series Overview](coding-agent-harness-efficiency-benchmark.md) · 3-Minute Read · Evaluated on 111-Task Multi-Agent Suite & 3 Model Tiers*

Once a single-agent harness has trimmed its prompt, deferred unused tool schemas, and compressed observations, two strategic questions remain: how to price multi-agent workloads, and which harness engineering investments will still pay off after the next frontier model arrives.

Because sub-agent workers consume roughly **90%** of multi-agent tokens while the top-level coordinator consumes only **~10%**, keeping a frontier model on the coordinator and routing workers to faster models cuts API spend by **55%–77%** on a 111-task benchmark with minimal quality loss. Meanwhile, cross-model ablations reveal a clear durability law: mechanisms that bound context survive upgrades, while syntax-repair patches fade out.

## 1. Asymmetric Coordinator–Worker Routing

Multi-agent API spend is dominated by worker execution volume, not coordinator planning:

$$\text{Blended Multi-Agent Cost} \approx 0.10 \cdot \text{Coordinator Rate} + 0.90 \cdot \text{Worker Rate}$$

- **Frontier model everywhere (Before):** Running **MiniMax M4 High** on the coordinator and **MiniMax M4 Medium** on workers costs **CNY 12.87 per task** (score **0.700**) because routine grep, read, and edit loops pay frontier rates.
- **Asymmetric routing (After):** Keeping **MiniMax M4** on the ~10% coordinator while routing the ~90% worker volume to faster models cuts spend to **CNY 2.97–5.73 per task** (**−55% to −77%**) while keeping score at **0.681–0.689**.

![Asymmetric coordinator-worker API cost versus score and cross-model upgrade durability](assets/fig-part5-routing-durability.png)
*Left: API cost per task (CNY) vs. quality score across six coordinator–worker pairings on 111 multi-agent tasks. Right: Cross-model transfer across MiniMax M3.1-Flash, DeepSeek-V4.1-Flash-1017, and MiniMax M4.*

| Coordinator | Worker | Rel. Cost | CNY / Task | Score |
| --- | --- | ---: | ---: | ---: |
| MiniMax M4 High | MiniMax M4 Medium | 1.00× | 12.87 | 0.700 |
| **MiniMax M4 High** | **MiniMax M3.1-Flash High** | **0.45× (−55%)** | **5.73** | **0.689** |
| **MiniMax M4 High** | **DeepSeek-V4.1-Flash-1017 High** | **0.28× (−72%)** | **3.63** | **0.688** |
| MiniMax M4 Medium | DeepSeek-V4.1-Flash-1017 High | 0.23× (−77%) | 2.97 | 0.681 |
| DeepSeek-V4.1-Flash-1017 High | DeepSeek-V4.1-Flash-1017 High | 0.18× (−82%) | 2.28 | 0.658 |

## 2. The Upgrade Durability Law

Testing harness mechanisms across **MiniMax M3.1-Flash**, **DeepSeek-V4.1-Flash-1017**, and **MiniMax M4** separates durable infrastructure from temporary model workarounds:

> **Invest in context bounds, not syntax shims:** Across all three models, **MCP Tool Search** cuts weighted tokens **1.85×–2.02×**, **prefix freezing** cuts post-change uncached input **94.7%–95.9%**, and **compact browser perception** cuts WA60 raw tokens **2.37×–3.58×**. By contrast, **argument-type repair** drops call errors from **3.15% → 0.46%** on M3.1-Flash, but adds no statistically significant gain on DeepSeek-V4.1-Flash-1017 (0.45% → 0.51%) or MiniMax M4 (0.41% → 0.31%), because newer models already format tool arguments cleanly.

## Quick Answers

**Why not downgrade the coordinator too for maximum savings?**
Downgrading both roles to DeepSeek-V4.1-Flash-1017 High saves 82% (CNY 2.28), but drops score from 0.700 to 0.658. Keeping MiniMax M4 High on the ~10% coordinator recovers almost all of that quality (0.688) for only CNY 1.35 more per task.

**What is the single rule for deciding whether a harness feature is worth maintaining?**
Ask whether the feature reduces token geometry (smaller prefix, fewer turns, preserved KV cache) or patches model mistakes. Token-geometry wins transfer across every model generation; mistake patches become dead code as models improve.

---

**Navigation:** [← Part 4: Compact Browser & Desktop Perception](part-4-compact-perception.md) · [Back to Series Overview →](coding-agent-harness-efficiency-benchmark.md)
