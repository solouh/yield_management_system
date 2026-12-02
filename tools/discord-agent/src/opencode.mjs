import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BOT_DIR = resolve(HERE, '..');
const REPO_ROOT = resolve(BOT_DIR, '..', '..');
const SESSIONS_PATH = join(BOT_DIR, 'sessions.json');

const DEFAULTS = {
  agent: 'discord',
  model: 'opencode-go/deepseek-v4.1-flash',
  cwd: REPO_ROOT,
  timeoutSeconds: 300,
};

function config() {
  return {
    agent: process.env.OPENCODE_AGENT || DEFAULTS.agent,
    model: process.env.OPENCODE_MODEL || DEFAULTS.model,
    cwd: process.env.OPENCODE_CWD || DEFAULTS.cwd,
    timeoutSeconds: Number(process.env.REQUEST_TIMEOUT_SECONDS) || DEFAULTS.timeoutSeconds,
  };
}

const ANSI = /\u001b\[[0-9;]*m/g;
const stripAnsi = (value) => value.replace(ANSI, '');

function safeToken(value, pattern) {
  return typeof value === 'string' && pattern.test(value) ? value : null;
}

function killTree(pid) {
  if (!pid) return;
  try {
    spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  } catch {
    // Best effort only.
  }
}

export async function askOpenCode({ prompt, sessionId = null }) {
  if (!prompt || !prompt.trim()) {
    return { text: null, sessionId, tools: [], cost: 0, error: 'The question was empty.' };
  }

  const settings = config();
  const agent = safeToken(settings.agent, /^[A-Za-z0-9_/-]+$/);
  const model = safeToken(settings.model, /^[A-Za-z0-9_./#-]+$/);
  const session = safeToken(sessionId, /^ses_[A-Za-z0-9]+$/);
  if (!agent) {
    return { text: null, sessionId, tools: [], cost: 0, error: 'OPENCODE_AGENT is invalid.' };
  }
  if (!existsSync(settings.cwd)) {
    return { text: null, sessionId, tools: [], cost: 0, error: `OPENCODE_CWD does not exist: ${settings.cwd}` };
  }

  let command = `opencode run --format json --agent ${agent}`;
  if (model) command += ` --model ${model}`;
  if (session) command += ` --session ${session}`;

  const childEnv = { ...process.env };
  const secretEnv =
    /^(DISCORD_|GITHUB_TOKEN$|GH_TOKEN$|OPENAI_API_KEY$|ANTHROPIC_API_KEY$|DEEPSEEK_API_KEY$|SUPABASE_|FIGMA_|AWS_|AZURE_|GOOGLE_APPLICATION_CREDENTIALS$|DATABASE_URL$)/;
  for (const key of Object.keys(childEnv)) {
    if (secretEnv.test(key) || key === 'ALLOWED_ROLE_IDS') delete childEnv[key];
  }

  return new Promise((resolvePromise) => {
    const child = spawn('cmd.exe', ['/d', '/s', '/c', command], {
      cwd: settings.cwd,
      windowsHide: true,
      env: childEnv,
    });

    let stdoutBuffer = '';
    let stderr = '';
    let lastText = null;
    let returnedSession = session;
    let providerError = null;
    let timedOut = false;
    let settled = false;
    let timer = null;
    const tools = new Set();
    let cost = 0;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise(result);
    };

    const parseLine = (line) => {
      const clean = stripAnsi(line).trim();
      if (!clean.startsWith('{')) return;
      let event;
      try {
        event = JSON.parse(clean);
      } catch {
        return;
      }
      if (typeof event.sessionID === 'string') returnedSession = event.sessionID;
      if (event.type === 'text' && typeof event.part?.text === 'string') {
        lastText = stripAnsi(event.part.text).trim();
      } else if (event.type === 'error') {
        providerError = event.error?.message ?? 'OpenCode returned an error.';
      } else if (event.type === 'tool_use' && typeof event.part?.tool === 'string') {
        tools.add(event.part.tool);
      } else if (event.type === 'step_finish' && typeof event.part?.cost === 'number') {
        cost += event.part.cost;
      }
    };

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk;
      let newline;
      while ((newline = stdoutBuffer.indexOf('\n')) >= 0) {
        const line = stdoutBuffer.slice(0, newline);
        stdoutBuffer = stdoutBuffer.slice(newline + 1);
        parseLine(line);
      }
    });

    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk).slice(-8000);
    });

    child.on('error', (error) => {
      finish({ text: null, sessionId: returnedSession, tools: [...tools], cost, error: error.message });
    });

    child.on('close', (code) => {
      if (stdoutBuffer.trim()) parseLine(stdoutBuffer);
      const cleanStderr = stripAnsi(stderr).trim();
      if (timedOut) {
        finish({
          text: null,
          sessionId: returnedSession,
          tools: [...tools],
          cost,
          error: `OpenCode took longer than ${settings.timeoutSeconds}s. Try a smaller question.`,
        });
        return;
      }
      if (lastText) {
        finish({ text: lastText, sessionId: returnedSession, tools: [...tools], cost, error: null });
        return;
      }
      finish({
        text: null,
        sessionId: returnedSession,
        tools: [...tools],
        cost,
        error: providerError || cleanStderr || `OpenCode exited with code ${code} and returned no answer.`,
      });
    });

    const timeoutMs = Math.max(30, settings.timeoutSeconds) * 1000;
    timer = setTimeout(() => {
      timedOut = true;
      killTree(child.pid);
    }, timeoutMs);

    try {
      child.stdin.end(`[via Discord]\n${prompt.trim()}\n`, 'utf8');
    } catch (error) {
      finish({ text: null, sessionId: returnedSession, tools: [...tools], cost, error: error.message });
    }
  });
}

export function loadSessions() {
  try {
    const parsed = JSON.parse(readFileSync(SESSIONS_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const sessions = loadSessions();

export function getSession(threadId) {
  return sessions[threadId] ?? null;
}

export function setSession(threadId, sessionId) {
  if (!threadId || !sessionId) return;
  sessions[threadId] = sessionId;
  try {
    writeFileSync(SESSIONS_PATH, `${JSON.stringify(sessions, null, 2)}\n`, 'utf8');
  } catch (error) {
    console.error(`Could not save sessions.json: ${error.message}`);
  }
}

export function clearSession(threadId) {
  if (!threadId || !(threadId in sessions)) return;
  delete sessions[threadId];
  try {
    writeFileSync(SESSIONS_PATH, `${JSON.stringify(sessions, null, 2)}\n`, 'utf8');
  } catch (error) {
    console.error(`Could not save sessions.json: ${error.message}`);
  }
}
