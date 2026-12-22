# Compact Browser & Desktop Perception: Cutting Agent Vision & DOM Tokens by 40%–51%

*Part 4 of 5 · [Series Overview](coding-agent-harness-efficiency-benchmark.md) · 3-Minute Read · Evaluated on WebArena Verified (210) & OSWorld 2.1 (108×2)*

Browser-use and desktop-use agents burn tokens faster than pure coding agents for one simple reason: every single click dumps a massive page tree or high-resolution screenshot into the conversation history. Because every subsequent turn replays that history, raw perception payloads drive quadratic token growth at extreme speed.

Replacing raw DOM dumps with compact interactive snapshots—and letting the agent batch multi-step browser actions into one program—shrinks inspect payloads nearly **10×** (**40.5k → 4.2k** characters on WA60). On **MiniMax M4**, total tokens drop **40%** on **WebArena Verified** while score climbs **+1.9 points**, and drop **51%** on **OSWorld 2.1** while score climbs **+6.4 points**.

## Why Raw UI Perception Blows Up the Context Window

Every observation appended to the message stream is replayed on every remaining turn of the trajectory:

$$\text{Compounding Observation Cost} \approx \text{Payload per Step} \cdot \frac{\text{Turns}(\text{Turns} - 1)}{2}$$

- **Raw DOM + single-step clicks (Before):** Inspecting a page dumps **40.5k characters** of raw markup, and each single click triggers another full model round trip (**31.8–299.1 requests** per task).
- **Compact snapshots + action programs (After):** Returning only interactive elements and compact references shrinks observations to **4.2k characters** (~9.6× smaller), while batching routine click-type-scroll sequences cuts API requests by **45%** on both benchmarks.

## Benchmark Results: WebArena Verified & OSWorld 2.1

Cutting observation noise does not trade away accuracy—it improves accuracy on both suites. When the model no longer has to hunt for one button inside forty thousand characters of boilerplate markup, it makes fewer misclicks and recovers faster from layout changes.

![Compact browser and desktop perception benchmark results on WebArena Verified and OSWorld 2.1](assets/fig-part4-compact-perception.png)
*End-to-end perception benchmarks on MiniMax M4. Left: WebArena Verified (210 hard tasks) cuts tokens 40% and requests 45% while lifting score +1.9 pt. Right: OSWorld 2.1 (108 tasks × 2) cuts tokens 51% and requests 45% while lifting score +6.4 pt.*

| Benchmark Suite (MiniMax M4) | Configuration | Score | Tokens / Task | Requests | Tokens / Success |
| --- | --- | ---: | ---: | ---: | ---: |
| WebArena Verified (210 tasks) | Programs off | 81.0% | 1.974M | 31.8 | 2.44M |
| **WebArena Verified (210 tasks)** | **Compact + Programs on** | **82.9% (+1.9 pt)** | **1.192M (−40%)** | **17.5 (−45%)** | **1.44M (−41%)** |
| OSWorld 2.1 (108 tasks × 2) | Original interfaces | 62.8 | 64.56M | 299.1 | 201.75M |
| **OSWorld 2.1 (108 tasks × 2)** | **Optimized interfaces** | **69.2 (+6.4 pt)** | **31.45M (−51%)** | **165.0 (−45%)** | **101.92M (−49%)** |

> **Cross-model durability:** On the WA60 browser suite, combining compact observations with action programs cuts raw tokens by **3.58×** on **MiniMax M3.1-Flash**, **2.37×** on **DeepSeek-V4.1-Flash-1017**, and **3.31×** on **MiniMax M4**—proving the gain persists across model families and generations.

## Quick Answers

**Why does shrinking the DOM raise task accuracy instead of lowering it?**
Raw HTML and full accessibility trees bury actionable buttons under thousands of decorative nodes. Stripping non-interactive noise focuses attention on real controls, lifting WebArena Verified by +1.9 points and OSWorld 2.1 by +6.4 points.

**Do we need both compact snapshots and batched action programs?**
Yes—they compound. On WA60, compact observations alone cut raw tokens by 1.38×–1.63× across three models, while adding batched action programs pushes total raw-token reduction to 2.37×–3.58×.

---

**Navigation:** [← Part 3: Prefix Freezing & Earlier Compaction](part-3-prefix-freezing-compaction.md) · [Next: Part 5 — Asymmetric Routing & Upgrade Durability →](part-5-model-routing-durability.md)
