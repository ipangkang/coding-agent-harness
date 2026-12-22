# Coding Agent Harness Efficiency Benchmark: Why the Same Model Costs 2.3× More Tokens

*Series Overview · 8 Coding Harnesses · 1 Shared MiniMax M4 Checkpoint · 230 Multi-Domain Tasks · Reference harness: [github.com/MiniMax-AI/minimax-code](https://github.com/MiniMax-AI/minimax-code) (MIT)*

> **Series Navigation:** **Overview** · [Part 1: Programmatic Tool Calling](part-1-programmatic-tool-calling.md) · [Part 2: MCP Tool Search Deferral](part-2-mcp-tool-search-deferral.md) · [Part 3: Prefix Freezing & Compaction](part-3-prefix-freezing-compaction.md) · [Part 4: Compact Perception](part-4-compact-perception.md) · [Part 5: Asymmetric Routing & Upgrade Durability](part-5-model-routing-durability.md)

Most coding-agent benchmarks hold the scaffold fixed and swap the model. In real engineering, you never run a bare checkpoint—you run a harness that decides what enters the prompt, how tool outputs get stored, and how many round trips a task takes.

To measure that wrapper tax directly, eight mainstream coding agent harnesses—**MiniMax Code**, **Claude Code**, **OpenAI Codex CLI**, **OpenCode**, **oh-my-pi**, **DeepSeek Harness**, **Pi**, and **Hermes**—were run on the exact same **MiniMax M4** checkpoint across **230 hard, multi-domain tasks**. Paired with controlled ablations on five context-management mechanisms and a 111-task coordinator–worker routing study, the numbers show where agent token bills actually come from.

## TL;DR

- **Same model, 2.33× token gap at parity quality:** On 230 hard tasks with MiniMax M4, the top six harnesses score within **1.31 percentage points** (56.87%–58.18%). Yet raw tokens per task jump from **20.68M** on MiniMax Code to **48.23M** on Claude Code—a **57.1%** reduction.
- **Prompt caching does not erase the bill:** Every harness already hits **94.5%–97.7%** cache reads. Even at Claude Code's 97.7% hit rate, cache-weighted cost still differs by **2.23×** (5.01M vs. 11.16M weighted tokens per task, −55.1%).
- **Stripping too much costs accuracy:** Pi uses 16.1% fewer raw tokens than MiniMax Code (17.35M/task), but drops **3.40 points** (54.19% vs. 57.59%). No harness beats MiniMax Code's score on fewer tokens.
- **Five mechanisms drive the savings:** [MCP Tool Search deferral](part-2-mcp-tool-search-deferral.md) (−43.8% weighted cost), [Programmatic Tool Calling](part-1-programmatic-tool-calling.md) (−23% to −44% tokens), [prefix freezing & earlier compaction](part-3-prefix-freezing-compaction.md) (−95.9% post-change uncached input; −28% main-request cost), and [compact browser/desktop perception](part-4-compact-perception.md) (−40% to −51% tokens).
- **Context-bounding survives model upgrades; error shims do not:** [Routing 90% worker tokens to faster models](part-5-model-routing-durability.md) cuts API spend by **55%–77%**, while context-bounding wins transfer cleanly across MiniMax M3.1-Flash, DeepSeek-V4.1-Flash-1017, and MiniMax M4.

## How Much Does a Coding Agent Harness Affect Token Cost?

The model writes roughly the same amount of code inside every harness. The real cost gap comes from how much context each harness forces the model to re-read on every turn.

Take **MiniMax Code** across all 230 tasks: it processes **4.755B** total tokens, yet **4.582B** of those are cached prefix reads (96.4%), **152.73M** are uncached input, and only **20.75M**—less than **0.5%**—are actual generated output tokens. Across the top six harnesses on the same **MiniMax M4** checkpoint, accuracy sits inside a tight **1.31-point** band (56.87%–58.18%), while raw token usage varies by **2.33×**: **20.68M** tokens per task on MiniMax Code versus **48.23M** on **Claude Code** (−57.1%).

The 0.59-point score difference between Claude Code (58.18%) and MiniMax Code (57.59%) sits well within run-to-run noise. Every harness ran in its native default configuration against the same MiniMax M4 endpoint with a 1M context window (Pi declares 1.5M) and concurrency 250.

![Raw tokens per task across eight coding agent harnesses on MiniMax M4](assets/anim-eight-harnesses.gif)
*Raw tokens per task across all eight harnesses running the same MiniMax M4 checkpoint over 230 multi-domain tasks. The top six harnesses cluster tightly in quality (56.87%–58.18%) despite a 2.33× spread in raw token usage.*

| Harness (Pinned CLI Version) | Score | Total Raw | Raw / Task | Cache-Weighted / Task |
| --- | ---: | ---: | ---: | ---: |
| Claude Code (`claude-code 2.1.280`) | 58.18% | 11.092B | 48.23M | 11.16M |
| oh-my-pi (`omp 18.2.7`) | 57.64% | 5.478B | 23.82M | 6.14M |
| **MiniMax Code (`minimax-code 0.8.0`)** | **57.59%** | **4.755B** | **20.68M** | **5.01M** |
| OpenCode (`opencode 1.18.32`) | 56.96% | 5.911B | 25.70M | 6.04M |
| OpenAI Codex CLI (`codex 0.153.4`) | 56.90% | 4.901B | 21.31M | 5.03M |
| DeepSeek Harness (`deepseek-harness 0.2.0-rc.2`) | 56.87% | 5.522B | 24.01M | 6.03M |
| Pi (`pi 0.80.7`) | 54.19% | 3.991B | 17.35M | 4.21M |
| Hermes (`hermes 0.18.2`) | 53.89% | 5.433B | 23.62M | 5.62M |

Plotting score against cache-weighted cost makes the trade-off obvious. **OpenAI Codex CLI** tracks close to MiniMax Code in weighted cost (5.03M vs. 5.01M) at 0.69 points lower score (56.90%). **Pi** pushes spend down to 17.35M raw and 4.21M weighted tokens per task (16.1% fewer raw tokens than MiniMax Code), but gives up 3.40 points in accuracy (54.19%). **Hermes** lands behind the frontier on both axes at 53.89% and 5.62M weighted tokens.

![Quality-cost Pareto frontier across eight coding agent harnesses](assets/fig-pareto-frontier.png)
*Quality–cost Pareto frontier on the 230-task MiniMax M4 benchmark. MiniMax Code (57.59% at 5.01M weighted tokens/task) and Claude Code (58.18% at 11.16M) anchor the high-accuracy frontier, while Pi (54.19% at 4.21M) occupies the low-cost corner.*

## Why Prompt Caching Does Not Eliminate Harness Token Overhead

A common assumption is that prompt caching makes harness bloat cheap enough to ignore. The ledger proves otherwise: every harness already sits between **94.5%** (oh-my-pi) and **97.7%** (Claude Code) gateway cache hits, yet the cost gap barely shrinks—from **2.33×** in raw tokens to **2.23×** in cache-weighted tokens.

$$\text{Weighted Cost} = u + 0.2\,c + 4.0\,o$$

- $u$: uncached input tokens billed at **1.0×** base price.
- $c$: cached prefix reads billed at a **0.2×** cache-read price.
- $o$: generated output tokens billed at **4.0×** output price.

> **Real single-task math:** Even at Claude Code's **97.7%** cache hit rate, replaying **48.23M** raw tokens per task still multiplies by $0.2\times$ into ~9.4M weighted tokens of cache reads alone—landing at **11.16M** weighted tokens/task once uncached input and $4.0\times$ output are added. MiniMax Code replays **20.68M** raw tokens (**96.4%** cached) and finishes at **5.01M** weighted tokens/task—**55.1% less** (a 2.23× gap).

Caching discounts each re-read by 80%, not 100%. Because an agent replays its entire conversation prefix on every API call, extra turns and noisy tool outputs compound quadratically over a long session:

$$\sum_{j=1}^{N} L_j \approx N(S + \bar{D} + \bar{u}) + g\frac{N(N-1)}{2}$$

- **Fixed prefix tax** — $N(S + \bar{D} + \bar{u})$: The system prompt ($S$), active tool schemas ($\bar{D}$), and initial task prompt ($\bar{u}$) get re-sent on every API call. Bloated prompts pay a **linear tax** on every turn $N$.
- **Compounding history tax** — $g\frac{N(N-1)}{2}$: Every file dump, shell log, or DOM tree appended per turn ($g$) gets replayed on every remaining turn. Large observations and extra round trips snowball **quadratically**.

![Cache-weighted token cost per task across eight coding agent harnesses](assets/anim-cache-weighted.gif)
*Cache-weighted cost per task across all eight harnesses on MiniMax M4. Even with 94.5%–97.7% cache hit rates, the 2.23× gap between MiniMax Code (5.01M) and Claude Code (11.16M) persists.*

## Five Harness Mechanisms That Cut Agent Token Usage

Controlled ablations isolate five specific mechanisms that shrink the fixed prefix, lower per-turn context growth, cut round-trip count, and prevent cache resets. Each mechanism has its own focused 3-minute deep dive in this series:

![Token reduction and quality delta across five harness engineering mechanisms](assets/fig-mechanisms-impact.png)
*Controlled ablation results across five harness mechanisms: MCP Tool Search deferral, Programmatic Tool Calling (PTC), compaction-window prefix freezing, earlier compaction with retrieval, and compact browser/desktop perception.*

- **[Part 1 — Programmatic Tool Calling (PTC)](part-1-programmatic-tool-calling.md):** Batches multi-step tool calls inside a sandboxed script, cutting tokens by **23%** on coding tasks (8.08M → 6.24M, +2.0 pt) and **44%** on GDPval (14.92M → 8.36M, with a −1.7 pt timeout trade-off).
- **[Part 2 — MCP Tool Search Deferral](part-2-mcp-tool-search-deferral.md):** Replaces 46,168 tokens of static MCP tool schemas with a compact catalog under 2,000 tokens, cutting cache-weighted cost by **43.8%** and raising pass rate by **+4.5 points** (88.5% → 93.0%).
- **[Part 3 — Prefix Freezing & Earlier Context Compaction](part-3-prefix-freezing-compaction.md):** Eliminates mid-session KV-cache wipes (**−95.9%** post-change uncached input) and compacts at **60%** instead of 95% with on-demand retrieval (**−28%** main-request cost).
- **[Part 4 — Compact Browser & Desktop Perception](part-4-compact-perception.md):** Shrinks raw DOM inspect payloads nearly 10× (40.5k → 4.2k chars), cutting tokens by **40%** on WebArena Verified (+1.9 pt) and **51%** on OSWorld 2.1 (+6.4 pt).
- **[Part 5 — Asymmetric Routing & Upgrade Durability](part-5-model-routing-durability.md):** Routes 90% worker tokens to faster models to cut API spend by **55%–77%** (CNY 12.87 → CNY 5.73 / CNY 3.63 / CNY 2.97), and shows why context-bounding mechanisms survive model upgrades while syntax shims fade out.

## Methodological Boundaries

- **Single checkpoint and native defaults:** All eight harnesses ran on one shared MiniMax M4 checkpoint using their native default settings. Harnesses tuned tightly around other model families may behave differently on their native checkpoints.
- **Single version snapshot and auxiliary routing:** Numbers reflect the pinned CLI versions listed in the first table from a single evaluation snapshot, and primary token ledgers exclude non-M4 auxiliary helper calls where a harness routes secondary tasks elsewhere.
- **PTC timeout sensitivity:** On GDPval, Programmatic Tool Calling saves 44% tokens but drops 1.7 points due to 4 zero-score timeouts versus 2 without PTC—so production deployments need explicit script timeouts and retry fallbacks.

*Statistical note: 95% confidence intervals for key paired deltas are [−3.65, +2.46] points for MiniMax Code vs. Claude Code score (−0.59 pt), [−64.3%, −25.8%] for MCP Tool Search weighted-cost reduction (−43.8%), and [−4.6, +0.7] points for PTC score delta on GDPval (−1.7 pt).*

## Frequently Asked Questions

### Why can two coding agents running the same LLM differ by 2.3× in token usage?

Every turn in a coding agent replays the full system prompt, active tool schemas, and accumulated conversation history, so total input grows roughly with the square of the turn count. Across 230 multi-domain tasks on the same MiniMax M4 checkpoint, Claude Code uses 48.23M raw tokens per task while MiniMax Code uses 20.68M—a 2.33× gap driven by prompt footprint, tool-schema bloat, verbose observations, and extra round trips rather than model weights.

### Does prompt caching eliminate the cost difference between coding agent harnesses?

No. Across all eight harnesses on MiniMax M4, gateway cache-read rates already sit between 94.5% and 97.7%. Even with Claude Code hitting 97.7% cache reads, pricing cached reads at 0.2× and output at 4.0× still leaves a 2.23× cost gap versus MiniMax Code: 11.16M vs. 5.01M cache-weighted tokens per task (−55.1%).

### Which coding agent harness optimizations remain useful when upgrading to a newer model?

Mechanisms that bound context size transfer cleanly across MiniMax M3.1-Flash, DeepSeek-V4.1-Flash-1017, and MiniMax M4: MCP Tool Search cuts tokens by 1.85×–2.02×, compact browser perception cuts WA60 raw tokens by 2.37×–3.58×, and compaction-window prefix freezing cuts post-change uncached input by 94.7%–95.9%. By contrast, syntax-repair shims such as argument-type repair fade out as stronger models already hit the 0.41%–0.45% error floor on their own.

### How much can asymmetric coordinator–worker model routing save without losing task quality?

Because sub-agent workers account for roughly 90% of token volume while the coordinator accounts for about 10%, keeping MiniMax M4 High on the coordinator and routing workers to a faster model cuts API spend sharply on a 111-task benchmark. Pairing with MiniMax M3.1-Flash High cuts spend by 55% (CNY 12.87 to CNY 5.73 per task; score 0.700 to 0.689), and pairing with DeepSeek-V4.1-Flash-1017 High cuts spend by 72% (CNY 3.63 per task; score 0.688)—or 77% (CNY 2.97 per task; score 0.681) using MiniMax M4 Medium on the coordinator.

---

**Next:** [Part 1 — Programmatic Tool Calling (PTC) →](part-1-programmatic-tool-calling.md)
