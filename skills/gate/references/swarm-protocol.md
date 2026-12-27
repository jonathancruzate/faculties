# Swarm Board & Coordinator-Direct Dispatch Protocol

Reference manual for `gate` when running `ACTIVATE`, `Mode B` rapid triage, or `ESCALATE` (`Mode A`) over Antigravity's native swarm and Swarm Board (`swarm`, `post_message`, `read_board`, `swarm_wait`).

## 1. Coordinator-Direct Subagent Dispatch

Native swarm workers spawned with `swarm{action: "add"}` do NOT have `invoke_subagent`, `manage_subagents`, or `send_message` in their tool declarations. Only the main agent (the coordinator) holds subagent delegation tools.

1. **Dispatch from the coordinator:** Invoke each convened faculty directly from the main agent:
   ```text
   invoke_subagent{
     TypeName: "<faculty>",
     Role: "<Faculty Name> (<Mode>)",
     Prompt: "<include Mode, Persistence path or 'ephemeral', Frame/done-criteria, Routing line, cited #seq posts, and the exact faculty question/task>",
     Workspace: "inherit",
     Model: "inherit"
   }
   ```
   (Set `Model` explicitly only when `Routing:` specifies an alternate tier or after a verified quota exhaustion.)
2. **Parallelism & workspaces rule:**
   - **Read-only faculties** (`vigil`, `volition`, `skeptic`, `second-thought`, `empathy`) always run in parallel with `Workspace: "inherit"`.
   - **Mutating writers** (`forge`, `custody`, `hearth`, `muscle-memory`, `rhetoric`, `second-nature`) may use `workspace: "share"` ONLY when the current conversation has an active workspace/repo attached. If no active workspace is attached, `workspace: "share"` fails (`The user does not have any active workspace`), so keep `Workspace: "inherit"` and serialize mutating writers in dependency order.
   - If you also spawn a native swarm worker (`swarm{action: "add"}`) to edit isolated files in parallel, give it scoped direct file/test tasks (never instruct a worker to call `invoke_subagent`), and keep `workspace: "share"` strictly gated on an attached workspace.
3. **Validate return contracts:**
   - **Mode A / Mode B:** Require `Stance` (`Yes` / `No` / `Yes-with-conditions`), 2-3 sentence `Assessment`, `Single biggest blind spot`, and calibrated `Confidence`.
   - **ACTIVATE Dispatch:** Require all domain deliverables and calibrated `Confidence`.
   - If `Confidence` or any required field is missing, reply to the same subagent via `send_message` to demand completion rather than spawning a duplicate.

## 2. Swarm Board Lifecycle

Use Antigravity's native Swarm Board (`swarm`, `post_message`, `read_board`, `swarm_wait`) as the audit trail for multi-faculty `Mode A` / `Mode B` deliberations and multi-step `ACTIVATE` pipelines:

1. **Name & partition:** Call `swarm{action: "title", title: "<Mode A | Mode B | Dispatch>: <short goal>"}`. Keep the roster lean. When `swarm` offers `channel` and a cycle spans roughly 8+ seats or 2+ independent areas, create area channels so `main` carries only cross-area decisions, asks, and final results.
2. **Optional infrastructure seats:** If `swarm_narrator` is in your skill list, add `narrator` (`"You are this swarm's narrator. Never call post_message; your <swarm_worker> posting rules don't apply to you. First load the swarm_narrator skill and follow it."`). If `swarm_monitor` is in your skill list, add `monitor` (`"You are this swarm's stall monitor. Load the swarm_monitor skill and follow it. Post only to break a stall."`). Never assign faculty work to `narrator` or `monitor`, never include them in tallies, and never kill them unless asked.
3. **One-turn board creation rule:** `post_message`, `read_board`, and `swarm_wait` arrive one turn after creating the swarm. Emit the `open_board` value from the latest `add` result on its own line verbatim when creating a swarm or when the user asks what the swarm is doing.
4. **Posting & citing by `#seq`:** Post each returned faculty assessment/result verbatim to the board via `post_message`, tagging `subagent_id: <conversationId>` and referencing earlier board posts by `#seq` (`#4`, `#5`) rather than copy-pasting. `@<name>` wakes only the next actor; avoid unnecessary `@` CCs.
5. **Rebuttals & peer handoffs:** In split Mode A signals or `ACTIVATE` pipelines (`forge` <-> `skeptic` <-> `custody`), forward new `#seq` references via `send_message` to the existing faculty subagent, post its rebuttal/audit on the board, and integrate cleanly.
6. **Stalls & quota failures:** Never `kill` and re-`add` a seat for quota; use `swarm{action: "model", name: "<seat>", model: ...}` if a native swarm seat stalls on quota. Never reply to `monitor` on the board; re-route the next step cleanly.
7. **Unrecoverable voice failure:** If a faculty subagent fails or returns nothing usable after one retry, the main agent fills the domain check inline, flags the substitution in the decision record, and excludes the substituted voice from integration.
8. **Closing cleanly:** Land/merge any `workspace: "share"` changes into the target working copy before cleanup, post `[done] <one-line verdict and landing summary>` with no `@` mentions so `monitor` goes dormant, and never use `kill` as a pause (`waiting` seats cost nothing).

## 3. Pre-Dispatch Brief & Routing Checklist

Every delegated prompt or swarm brief must include:
- **Persistence:** Durable output path (or explicit `"ephemeral"`), chosen by the coordinator.
- **Owning faculty:** One canonical faculty from the 11 (`vigil`, `volition`, `custody`, `skeptic`, `second-thought`, `hearth`, `muscle-memory`, `forge`, `rhetoric`, `empathy`, `second-nature`).
- **Routing line (hard pre-dispatch check):**
  `Routing: <tier/pick> (runner-up: <pick>); <one-line reason>`
  - Every pick names a concrete lane and model plus the runner-up passed over ("Default" is never a valid reason).
  - Bulk classification, summarization, first drafts, rewrites, and second opinions belong on fast/review external lanes by default; reserve top-tier models for judgment the verdict turns on, sensitive/irreversible side effects, or verification of lower-tier output.
  - Self-check before sending: Routing line present? Pick and runner-up named? Reason in one line? Bulk work justified or routed outward? Any "no" blocks dispatch until fixed.

## 4. Rule-Shaped Scorer Calibration Note

Calibration experiment (2026-11-29): the Decisions API scorer (`gemini-decision-1`) is phrasing-sensitive on rule-shaped items. The two most-enforced standing rules scored `0.066` and `0.016` at baseline, and adding an enforcement-history signal fixed only one of three floor-scored rules while degrading 23 of 52 rule scores. Consequently, enforcement-history signals are NOT a standard gate input, and rule-shaped items always route to manual handling with direct reading of their enforcement record. Task-routing items resolved 7 of 7 by threshold once track-record context was included.
