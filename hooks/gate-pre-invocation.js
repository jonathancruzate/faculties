'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

function outputJson(obj) {
  process.stdout.write(JSON.stringify(obj));
}

function readStdin() {
  return fs.readFileSync(0, 'utf8');
}

const HEAD_READ_BYTES = 64 * 1024;
const TAIL_CHUNK_BYTES = 256 * 1024;
const MAX_TAIL_SCAN_BYTES = 2 * 1024 * 1024;
const STATE_PRUNE_INTERVAL_MS = 60 * 60 * 1000;
const STATE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function readSlice(fd, offset, length) {
  const buf = Buffer.alloc(length);
  const bytesRead = fs.readSync(fd, buf, 0, length, offset);
  return buf.toString('utf8', 0, bytesRead);
}

function inspectTranscript(transcriptPath) {
  if (typeof transcriptPath !== 'string' || !transcriptPath) {
    return { isSubagentOrWorker: false, latestUserStepIdx: null };
  }
  let fd;
  let fileSize;
  try {
    const stat = fs.statSync(transcriptPath);
    fileSize = stat.size;
    if (!fileSize) {
      return { isSubagentOrWorker: false, latestUserStepIdx: null };
    }
    fd = fs.openSync(transcriptPath, 'r');
  } catch {
    return { isSubagentOrWorker: false, latestUserStepIdx: null };
  }

  try {
    // 1. Inspect the first non-empty JSONL line from the head slice only.
    const headChunk = readSlice(fd, 0, Math.min(fileSize, HEAD_READ_BYTES));
    const headLines = headChunk.split(/\r?\n/);
    for (const line of headLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let step;
      try {
        step = JSON.parse(trimmed);
      } catch {
        break;
      }
      if (step && typeof step === 'object') {
        if (step.source === 'SYSTEM' && step.type === 'SYSTEM_MESSAGE') {
          return { isSubagentOrWorker: true, latestUserStepIdx: null };
        }
      }
      break;
    }

    // 2. Scan backward from EOF in bounded chunks to find the latest USER_EXPLICIT step_index.
    let latestUserStepIdx = null;
    let scanned = 0;
    let endOffset = fileSize;
    while (endOffset > 0 && scanned < MAX_TAIL_SCAN_BYTES) {
      const chunkLen = Math.min(endOffset, TAIL_CHUNK_BYTES);
      const startOffset = endOffset - chunkLen;
      const chunk = readSlice(fd, startOffset, chunkLen);
      const lines = chunk.split(/\r?\n/);
      // If we didn't start at offset 0, the first line may be partial; skip it.
      const firstIdx = startOffset > 0 ? 1 : 0;
      for (let i = lines.length - 1; i >= firstIdx; i--) {
        const trimmed = lines[i].trim();
        if (!trimmed || !trimmed.includes('"USER_EXPLICIT"')) continue;
        let step;
        try {
          step = JSON.parse(trimmed);
        } catch {
          continue;
        }
        if (
          step &&
          typeof step === 'object' &&
          step.type === 'USER_INPUT' &&
          step.source === 'USER_EXPLICIT' &&
          typeof step.step_index === 'number'
        ) {
          latestUserStepIdx = step.step_index;
          return { isSubagentOrWorker: false, latestUserStepIdx };
        }
      }
      scanned += chunkLen;
      endOffset = startOffset;
    }

    return { isSubagentOrWorker: false, latestUserStepIdx };
  } catch {
    return { isSubagentOrWorker: false, latestUserStepIdx: null };
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      // Ignore close error.
    }
  }
}

function pruneOldStateFiles(stateDir) {
  try {
    const marker = path.join(stateDir, '.last-prune');
    const now = Date.now();
    try {
      const mstat = fs.statSync(marker);
      if (now - mstat.mtimeMs < STATE_PRUNE_INTERVAL_MS) return;
    } catch {
      // Marker missing; proceed to prune.
    }
    const entries = fs.readdirSync(stateDir);
    for (const name of entries) {
      if (!name.endsWith('.json')) continue;
      const full = path.join(stateDir, name);
      try {
        const st = fs.statSync(full);
        if (now - st.mtimeMs > STATE_MAX_AGE_MS) {
          fs.unlinkSync(full);
        }
      } catch {
        // Ignore per-file errors.
      }
    }
    fs.writeFileSync(marker, `${now}\n`, 'utf8');
  } catch {
    // Non-fatal; never block hook execution on pruning.
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function buildGateDirective() {
  const pluginRoot =
    process.env.PLUGIN_ROOT && process.env.PLUGIN_ROOT.trim()
      ? process.env.PLUGIN_ROOT.trim()
      : path.resolve(__dirname, '..');
  const gateSkillPath = path.join(pluginRoot, 'skills', 'gate', 'SKILL.md');

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage:
            `[Faculties Gate — Mandatory Prompt Routing]\n` +
            `Route this user prompt through the \`gate\` skill (\`${gateSkillPath}\`) before responding or taking action. If you have not loaded \`gate\` in this conversation, read it now.\n` +
            `1. Apply hard filters first (settled standing rule, direct order, reserved decision, or out-of-distribution NOVELTY).\n` +
            `2. Select one exit: INSTINCT (only if all four hold: known pattern, low stakes, reversible, inside standing specs - answer directly with no swarm), ACTIVATE (dispatch to named faculty subagents directly via invoke_subagent and track via native swarm & Swarm Board when warranted), or ESCALATE (Mode A full deliberation, or Mode B rapid triage if time-sensitive <30 min, using coordinator-direct invoke_subagent dispatch and the Swarm Board).\n` +
            `3. Unity Principle: speak to the user in one singular first-person voice; never narrate internal Gate machinery or present a committee transcript unless asked (emit \`open_board\` verbatim when creating a swarm or when requested).\n` +
            `(Skip if operating inside a faculty subagent or swarm worker.)`,
        },
      },
    ],
  };
}

function main() {
  const rawStdin = readStdin();
  if (!rawStdin || !rawStdin.trim()) {
    outputJson({});
    return;
  }

  const input = JSON.parse(rawStdin);
  if (!input || typeof input !== 'object') {
    outputJson({});
    return;
  }

  const lastUserInput =
    typeof input.lastUserInput === 'string' ? input.lastUserInput : '';
  if (!lastUserInput.trim()) {
    outputJson({});
    return;
  }

  const { isSubagentOrWorker, latestUserStepIdx } = inspectTranscript(
    input.transcriptPath
  );
  if (isSubagentOrWorker) {
    outputJson({});
    return;
  }

  const promptHash = crypto
    .createHash('sha256')
    .update(lastUserInput)
    .digest('hex')
    .slice(0, 16);

  const initialNumSteps =
    typeof input.initialNumSteps === 'number' ? input.initialNumSteps : null;
  const invocationNum = Number(input.invocationNum);
  const conversationId =
    typeof input.conversationId === 'string' ? input.conversationId.trim() : '';

  if (!conversationId) {
    outputJson(invocationNum === 0 ? buildGateDirective() : {});
    return;
  }

  const baseDataDir =
    process.env.PLUGIN_DATA && process.env.PLUGIN_DATA.trim()
      ? process.env.PLUGIN_DATA.trim()
      : path.join(os.tmpdir(), 'faculties-gate-hook');
  const stateDir = path.join(baseDataDir, 'gate-hook-state');
  const safeConvId = conversationId.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const stateFile = path.join(stateDir, `${safeConvId}.json`);

  let state = null;
  try {
    if (fs.existsSync(stateFile)) {
      const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        state = parsed;
      }
    }
  } catch {
    state = null;
  }

  if (state && state.lastPromptHash === promptHash) {
    // 1. Subsequent tool-loop invocation in the same turn.
    if (
      initialNumSteps !== null &&
      state.lastInitialNumSteps === initialNumSteps
    ) {
      if (state.lastUserStepIdx === null && latestUserStepIdx !== null) {
        try {
          writeJsonAtomic(stateFile, {
            ...state,
            lastUserStepIdx: latestUserStepIdx,
          });
        } catch {
          // Non-fatal; ignore state backfill errors.
        }
      }
      outputJson({});
      return;
    }

    // 2. Reactive wakeup on the same user prompt.
    if (
      latestUserStepIdx !== null &&
      state.lastUserStepIdx === latestUserStepIdx
    ) {
      outputJson({});
      return;
    }

    // 3. Step 0 flushed after initial invocationNum === 0 injection.
    if (state.lastUserStepIdx === null && latestUserStepIdx === 0) {
      try {
        writeJsonAtomic(stateFile, {
          ...state,
          lastUserStepIdx: 0,
        });
      } catch {
        // Non-fatal; ignore state backfill errors.
      }
      outputJson({});
      return;
    }
  }

  const nextState = {
    lastUserStepIdx: latestUserStepIdx,
    lastInitialNumSteps: initialNumSteps,
    lastPromptHash: promptHash,
  };

  try {
    writeJsonAtomic(stateFile, nextState);
    pruneOldStateFiles(stateDir);
    outputJson(buildGateDirective());
  } catch {
    outputJson(invocationNum === 0 ? buildGateDirective() : {});
  }
}

try {
  main();
} catch {
  try {
    outputJson({});
  } catch {
    // Nothing else we can safely do.
  }
}
