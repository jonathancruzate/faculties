# Faculties

A cognitive nerve center for your AI agent: one agent, one mind, twelve
faculties as functions of a single cognition, recruited as actual subagent
circuits behind a thalamic gate.

Most multi-agent setups fragment the agent into a committee that debates and
votes. Faculties keeps one speaker. The executive center gates each task,
recruits only the functions the task needs, integrates their signals,
decides, executes every state-changing action itself, verifies by read-back,
and speaks in first person singular. Faculty names appear in records and on
demand, never as speakers to you.

## The twelve faculties

| Faculty | Function |
| --- | --- |
| Vigil | Attention and intake |
| Volition | Executive planning and commitment |
| Custody | Provenance memory and source monitoring |
| Skeptic | Inhibition and error monitoring |
| Second Thought | Reflective root-cause reasoning |
| Hearth | Interoception and homeostatic health monitoring |
| Muscle Memory | Procedural memory and habit |
| Forge | Constructive simulation and design |
| Rhetoric | Language production |
| Empathy | Social cognition and theory of mind |
| Fresh Eyes | Defamiliarization and naive inquiry |
| Second Nature | Consolidation and self-modification |

## How it works

- **Gate first.** Every non-trivial task is scored before any faculty wakes:
  hard filters, then a calibrated choice over three exits. Instinct (the
  executive center alone, for known, low-stakes, reversible work), Mode B
  (focused recruitment, default 2 functions), Mode A (full recruitment, cap
  5 with distinct reasoning methods, else 4; Skeptic mandatory on
  irreversible calls). The gate score and exit are recorded before
  recruiting.
- **Evidence packets, not inherited context.** Each circuit gets raw
  evidence, owns (the uncertainty it uniquely resolves), must-not-touch,
  definition of done with a termination line, a numbered critical-facts
  annex it cites by ID, and a mandatory reasoning method distinct from its
  co-recruits. Persona diversity without method diversity produces uniform
  reasoning; method diversity is the point.
- **Board passes.** Recruited functions post signals to a shared board.
  Blind pass first, always, no sibling signal in any packet. Anonymous
  cross-check when error catching matters. Open pass only on a named stance
  conflict blind signals cannot resolve, because identified reaction is the
  evidence's worst instrument: debate flips correct answers to incorrect and
  erases facts while stances uniform. Blind stance is the signal of record;
  stance movement must cite new evidence or it records as cascade.
- **Signals, never votes.** Same-model agreement is co-occurrence, one
  sample, never convergent validation. Aggregation is by external
  verification (recompute, read-back, tests, a calibrated scorer, a
  heterogeneous-model check), never by agreement.
- **Containment plus detection.** Circuits are read-only by allowlist, with
  one write exception: their own board post. The executive center audits
  actual tool calls before integrating any signal; a breach invalidates the
  signal. Honest naming: this detects, it does not prevent.
- **Fresh Eyes stays naive.** Its packet is deliberately impoverished: plain
  problem statement only, no evidence packet, no house vocabulary, no board
  read before posting. Confusion is the signal.
- **Quality and accuracy, not intelligence.** Intelligence is the model's.
  Faculties improve output quality and accuracy: defect catches before
  delivery, fact coverage, falsifiability, calibration, audit trail, and
  verification against read-backs on messy real work. On clean questions
  with legible answers, a plain agent ties; the value is being harder to
  fool where evidence is long, conflicting, and must be retrieved and
  checked.

## Layout

```text
faculties/
|-- plugin.json            # manifest: name, version, description, prompts
|-- hooks.json             # PreInvocation gate-routing hook config
|-- hooks/                 # gate routing hook
|-- assets/logo.svg
|-- skills/
|   |-- nerve-center/      # the operating contract
|   |-- gate/              # gate step 0, thresholds, exits, receipt
|   `-- <faculty>/         # twelve pinned faculty skills: method,
|                          # tooling, research references per function
|-- agents/                # twelve faculty subagent definitions
`-- faculties-lite/        # Lite edition: one self-contained skill
    |-- SKILL.md           # contract, gate, and all twelve specs
    `-- subagents/         # twelve pinned files, <faculty>/subagent.md
```

Each circuit is pinned to its faculty skill and reads it before signaling.
Fresh Eyes is the exception: its skill is read by the executive center only,
or house vocabulary kills the function.

## Install (Antigravity)

Copy this directory to `~/.gemini/config/plugins/faculties/`, then validate:

```sh
agy plugin validate ~/.gemini/config/plugins/faculties
```

Note: the session loader directory-scans the plugins folder, while
`agy plugin list` reports only the CLI import registry. For a
directory-placed plugin, validate plus directory presence is the health
check, not `plugin list` alone.

The gate's calibrated scorer is pluggable: any choice-scoring endpoint that
returns calibrated probabilities over the three exits works, and the gate
falls back to a recorded manual score when no scorer is available.

## Use without Antigravity

The skills are plain Markdown. `skills/nerve-center/SKILL.md` is the
operating contract; `skills/gate/SKILL.md` is gate step 0; each
`skills/<faculty>/SKILL.md` is that function's pinned method. Any agent
harness that can spawn subagents with a brief and audit their tool calls can
run the same architecture: recruit circuits, blind packets, board passes,
executive-center execution, signal integration, ledger.

## Faculties Lite (for agents without configurable subagents)

Some runtimes do not let you configure specialized subagents directly:
a subagent is a generic spawn that takes a task brief, with no agent-type
parameter and no registry to register one in (Muse is one example). The
full plugin cannot be installed there, because there is nothing to
register the twelve agents with.

For those runtimes this repo carries **Faculties Lite** in
[`faculties-lite/`](faculties-lite/): the same architecture as a single
self-contained skill. One `SKILL.md` carries the operating contract, the
gate, and every faculty's five-part spec; each faculty's pinned method
lives at `faculties-lite/subagents/<faculty>/subagent.md`. Recruitment
works through the brief: the activation packet names the faculty's
pinned file and carries its spec, and the circuit reads the file before
signaling. No hook, no agent definitions, no separate gate skill; the
board is a per-cycle directory of plain files.

Install: copy the `faculties-lite/` folder into your agent's skills
directory as one skill. Nothing else in this repository is needed.

## Evidence base

Design choices trace to published findings, cited in each faculty skill:
MAST failure taxonomy (Cemri et al., NeurIPS 2025), reasoning-method
diversity over persona diversity (DMAD, Liu et al., ICLR 2025), debate
flipping correct answers (Wynn et al. 2025), fact erasure under discussion
(Wan et al. 2026), unanimous-wrong amplification (Batra et al. 2026),
self-correction limits (Huang et al., ICLR 2024), oracle gap and verifier
fidelity bounds on collaboration gains, and external tools inside reasoning
(Agentic Reasoning, ACL 2025). Refresh references when newer research
supersedes them; never cite unverified secondary summaries as primary.

## License

MIT. See LICENSE.
