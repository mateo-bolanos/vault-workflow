#!/usr/bin/env node
/**
 * repl.mjs — deterministic executor CLI (patch-gated writes)
 *
 * Node: >=18
 */

import fsp from "node:fs/promises";
import { spawnSync } from "node:child_process";

const DEFAULT_ALLOW = [
  "apps/**",
  "docs/**",
  "artifacts/**",
  "tools/**",
  "src/**",
  ".github/**",
  "README.md",
  "package.json",
  ".gitignore",
  "LICENSE",
];

const DEFAULT_DENY = [
  ".git/**",
  "node_modules/**",
  "dist/**",
  "build/**",
  "out/**",
  ".next/**",
  ".turbo/**",
  "coverage/**",
];

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      args._.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    if (eq !== -1) {
      const k = a.slice(2, eq);
      const v = a.slice(eq + 1);
      addArgValue(args, k, v === "" ? true : v);
      continue;
    }
    const k = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      addArgValue(args, k, next);
      i++;
    } else {
      addArgValue(args, k, true);
    }
  }
  return args;
}

function addArgValue(args, key, value) {
  const cur = args[key];
  if (cur === undefined) {
    args[key] = value;
    return;
  }
  if (Array.isArray(cur)) {
    cur.push(value);
    return;
  }
  args[key] = [cur, value];
}

function toInt(value, fallback) {
  const n = Number.parseInt(String(value), 10);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRelPath(p) {
  return String(p).replaceAll("\\", "/").replace(/^\.\//, "");
}

function stripGitPrefix(p) {
  if (!p) return p;
  if (p === "/dev/null") return p;
  const norm = normalizeRelPath(p);
  const m = /^([^/]+)\/(.*)$/.exec(norm);
  if (!m) return norm;
  const prefix = m[1];
  if (prefix === "a" || prefix === "b" || prefix === "i" || prefix === "w" || prefix === "1" || prefix === "2") return m[2];
  return norm;
}

function compileGlob(pattern) {
  const raw = normalizeRelPath(pattern).trim();
  if (!raw) return null;
  let p = raw;
  if (p.endsWith("/")) p += "**";

  let re = "^";
  for (let i = 0; i < p.length; i++) {
    const ch = p[i];
    if (ch === "*") {
      if (p[i + 1] === "*") {
        re += ".*";
        i++;
      } else {
        re += "[^/]*";
      }
      continue;
    }
    if (ch === "?") {
      re += "[^/]";
      continue;
    }
    re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  re += "$";
  return new RegExp(re);
}

function flattenCsv(value) {
  if (!value) return [];
  const arr = Array.isArray(value) ? value : [value];
  return arr.flatMap((v) =>
    String(v)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

function collectValues(value) {
  if (!value) return [];
  const arr = Array.isArray(value) ? value : [value];
  return arr.map((v) => String(v).trim()).filter(Boolean);
}

function buildPolicy(args) {
  const allow = [...DEFAULT_ALLOW, ...flattenCsv(args.allow)];
  const deny = [...DEFAULT_DENY, ...flattenCsv(args.deny)];

  const allowRegex = allow.map(compileGlob).filter(Boolean);
  const denyRegex = deny.map(compileGlob).filter(Boolean);

  return {
    allow,
    deny,
    allowRegex,
    denyRegex,
    maxFiles: toInt(args["max-files"] ?? 10, 10),
    force: Boolean(args.force),
  };
}

function matchesAny(regexes, p) {
  return regexes.some((re) => re.test(p));
}


function isUnsafeRepoPath(relPath) {
  const p = normalizeRelPath(relPath);
  if (p.startsWith("/") || p.startsWith("\\") || /^[A-Za-z]:\//.test(p)) return true;
  const parts = p.split("/");
  return parts.includes("..");
}

function isAllowedPath(policy, relPath) {
  const p = normalizeRelPath(relPath);
  if (isUnsafeRepoPath(p)) return { ok: false, reason: "invalid path (must stay within repo root)" };
  if (matchesAny(policy.denyRegex, p)) return { ok: false, reason: `denied by pattern` };
  if (policy.allowRegex.length > 0 && !matchesAny(policy.allowRegex, p)) {
    return { ok: false, reason: `not in allowlist` };
  }
  return { ok: true, reason: null };
}

function parseDiffGitPaths(line) {
  const rest = line.slice("diff --git ".length).trim();
  const tokens = [];
  let i = 0;
  while (i < rest.length && tokens.length < 2) {
    while (i < rest.length && rest[i] === " ") i++;
    if (i >= rest.length) break;
    if (rest[i] === '"') {
      i++;
      let s = "";
      while (i < rest.length) {
        if (rest[i] === '"' && rest[i - 1] !== "\\") break;
        s += rest[i];
        i++;
      }
      while (i < rest.length && rest[i] !== " ") i++;
      tokens.push(s);
      continue;
    }
    let j = i;
    while (j < rest.length && rest[j] !== " ") j++;
    tokens.push(rest.slice(i, j));
    i = j;
  }
  if (tokens.length !== 2) return null;
  return { a: tokens[0], b: tokens[1] };
}

function parseHeaderPath(line, prefix) {
  const rest = line.slice(prefix.length).trim();
  if (!rest) return null;
  if (rest.startsWith('"')) {
    const m = /^"([^"]+)"/.exec(rest);
    return m ? m[1] : null;
  }
  const m = /^(\S+)/.exec(rest);
  return m ? m[1] : null;
}

function parsePatch(patchText) {
  const lines = patchText.split(/\r?\n/);
  const changes = [];
  let cur = null;

  function pushCur() {
    if (!cur) return;
    const aRaw = cur.aPath;
    const bRaw = cur.bPath;
    const oldHdr = cur.oldHeader;
    const newHdr = cur.newHeader;

    const renameFrom = cur.renameFrom ? stripGitPrefix(cur.renameFrom) : null;
    const renameTo = cur.renameTo ? stripGitPrefix(cur.renameTo) : null;

    let status = "modified";
    let pathRel = stripGitPrefix(bRaw ?? newHdr ?? aRaw ?? oldHdr);
    let from = null;
    let to = null;

    if (renameFrom || renameTo) {
      status = "renamed";
      from = renameFrom ?? stripGitPrefix(aRaw ?? oldHdr);
      to = renameTo ?? stripGitPrefix(bRaw ?? newHdr);
      pathRel = to;
    } else if (cur.newFileMode || oldHdr === "/dev/null") {
      status = "created";
      pathRel = stripGitPrefix(bRaw ?? newHdr);
    } else if (cur.deletedFileMode || newHdr === "/dev/null") {
      status = "deleted";
      pathRel = stripGitPrefix(aRaw ?? oldHdr);
    }

    const item = { path: pathRel, status, hunks: cur.hunks };
    if (from) item.from = from;
    if (to) item.to = to;
    changes.push(item);
    cur = null;
  }

  for (const line of lines) {
    if (line.startsWith("diff --git ")) {
      pushCur();
      const parsed = parseDiffGitPaths(line);
      cur = {
        aPath: parsed?.a ?? null,
        bPath: parsed?.b ?? null,
        hunks: 0,
        newFileMode: false,
        deletedFileMode: false,
        renameFrom: null,
        renameTo: null,
        oldHeader: null,
        newHeader: null,
      };
      continue;
    }
    if (!cur) continue;

    if (line.startsWith("new file mode ")) cur.newFileMode = true;
    else if (line.startsWith("deleted file mode ")) cur.deletedFileMode = true;
    else if (line.startsWith("rename from ")) cur.renameFrom = line.slice("rename from ".length).trim();
    else if (line.startsWith("rename to ")) cur.renameTo = line.slice("rename to ".length).trim();
    else if (line.startsWith("--- ")) cur.oldHeader = parseHeaderPath(line, "--- ");
    else if (line.startsWith("+++ ")) cur.newHeader = parseHeaderPath(line, "+++ ");
    else if (line.startsWith("@@")) cur.hunks += 1;
  }
  pushCur();
  return changes;
}

function validatePolicy(policy, changes) {
  const blocked = [];
  const warnings = [];

  if (changes.length === 0) {
    blocked.push({ reason: "no file diffs found (expected `diff --git` blocks)" });
    return { blocked, warnings };
  }

  if (changes.length > policy.maxFiles && !policy.force) {
    blocked.push({
      reason: `patch touches ${changes.length} files (max ${policy.maxFiles}); re-run with --force or raise --max-files`,
    });
  }

  for (const c of changes) {
    const paths = [];
    if (c.status === "renamed") {
      if (c.from) paths.push({ p: c.from, role: "rename-from" });
      if (c.to) paths.push({ p: c.to, role: "rename-to" });
      if (!policy.force) {
        blocked.push({ path: c.path, reason: "rename requires --force" });
      }
    } else if (c.status === "deleted") {
      paths.push({ p: c.path, role: "deleted" });
      if (!policy.force) {
        blocked.push({ path: c.path, reason: "delete requires --force" });
      }
    } else {
      paths.push({ p: c.path, role: c.status });
    }

    for (const { p, role } of paths) {
      if (!p || p === "/dev/null") continue;
      const res = isAllowedPath(policy, p);
      if (!res.ok) blocked.push({ path: p, reason: `${role}: ${res.reason}` });
    }
  }

  if (policy.force && changes.length > policy.maxFiles) {
    warnings.push(`--force overrides max-files (${policy.maxFiles})`);
  }

  return { blocked, warnings };
}

function hasGit() {
  const r = spawnSync("git", ["--version"], { stdio: "ignore" });
  return r.status === 0;
}

async function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

async function readPatchInput(args) {
  const src = args.patch;
  if (!src || src === "-") {
    if (process.stdin.isTTY) {
      throw new Error("missing --patch <file|-> (or pipe patch to stdin)");
    }
    return await readStdin();
  }
  return await fsp.readFile(String(src), "utf8");
}


function lastValue(v) {
  if (Array.isArray(v)) return v.at(-1);
  return v;
}

async function readTextInput(args) {
  const direct = lastValue(args.text);
  if (typeof direct === "string") return direct;
  if (direct === true) throw new Error("missing value for --text <string>");

  const src = lastValue(args.in ?? args.input);
  if (!src || src === "-") {
    if (process.stdin.isTTY) {
      throw new Error("missing --in <file|-> (or pipe content to stdin)");
    }
    return await readStdin();
  }
  return await fsp.readFile(String(src), "utf8");
}

function runGitApplyCheck(patchText) {
  return spawnSync("git", ["apply", "--check"], {
    input: patchText,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
}

function runGitApply(patchText) {
  return spawnSync("git", ["apply"], {
    input: patchText,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
}

function resultBase(command, gitAvailable) {
  return {
    ok: false,
    command,
    touched: [],
    blocked: [],
    warnings: [],
    gitAvailable,
  };
}

async function cmdPatchCheck(args) {
  const gitAvailable = hasGit();
  const out = resultBase("patch check", gitAvailable);

  let patchText;
  try {
    patchText = await readPatchInput(args);
  } catch (e) {
    out.error = String(e?.message ?? e);
    return out;
  }

  const changes = parsePatch(patchText);
  out.touched = changes;

  const policy = buildPolicy(args);
  const { blocked, warnings } = validatePolicy(policy, changes);
  out.blocked = blocked;
  out.warnings = warnings;

  if (blocked.length > 0) return out;

  if (!gitAvailable) {
    out.error = "git not found; install git or run inside a git-enabled environment";
    return out;
  }

  const r = runGitApplyCheck(patchText);
  if (r.status !== 0) {
    out.error = (r.stderr || r.stdout || "").trim() || `git apply --check failed (exit ${r.status})`;
    return out;
  }

  out.ok = true;
  return out;
}

async function cmdPatchApply(args) {
  const gitAvailable = hasGit();
  const out = resultBase("patch apply", gitAvailable);

  let patchText;
  try {
    patchText = await readPatchInput(args);
  } catch (e) {
    out.error = String(e?.message ?? e);
    return out;
  }

  const changes = parsePatch(patchText);
  out.touched = changes;

  const policy = buildPolicy(args);
  const { blocked, warnings } = validatePolicy(policy, changes);
  out.blocked = blocked;
  out.warnings = warnings;

  if (blocked.length > 0) return out;

  if (!gitAvailable) {
    out.error = "git not found; install git or run inside a git-enabled environment";
    return out;
  }

  const check = runGitApplyCheck(patchText);
  if (check.status !== 0) {
    out.error = (check.stderr || check.stdout || "").trim() || `git apply --check failed (exit ${check.status})`;
    return out;
  }

  const apply = runGitApply(patchText);
  if (apply.status !== 0) {
    out.error = (apply.stderr || apply.stdout || "").trim() || `git apply failed (exit ${apply.status})`;
    return out;
  }

  out.ok = true;
  return out;
}

function splitLines(text) {
  const normalized = String(text).replaceAll("\r\n", "\n");
  const hasFinalNewline = normalized.endsWith("\n");
  const rawLines = normalized.split("\n");
  const lines = hasFinalNewline ? rawLines.slice(0, -1) : rawLines;
  return { lines, hasFinalNewline };
}

function myersEdits(aLines, bLines) {
  const N = aLines.length;
  const M = bLines.length;
  const max = N + M;
  const offset = max;
  const v = new Array(2 * max + 1).fill(0);
  const trace = [];

  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      const kIdx = k + offset;
      let x;
      if (k === -d || (k !== d && v[kIdx - 1] < v[kIdx + 1])) x = v[kIdx + 1];
      else x = v[kIdx - 1] + 1;
      let y = x - k;
      while (x < N && y < M && aLines[x] === bLines[y]) {
        x++;
        y++;
      }
      v[kIdx] = x;
      if (x >= N && y >= M) return backtrackMyers(trace, aLines, bLines, offset);
    }
  }
  return backtrackMyers(trace, aLines, bLines, offset);
}

function backtrackMyers(trace, aLines, bLines, offset) {
  let x = aLines.length;
  let y = bLines.length;
  const out = [];

  for (let d = trace.length - 1; d > 0; d--) {
    const v = trace[d];
    const k = x - y;
    const kIdx = k + offset;
    let prevK;
    if (k === -d || (k !== d && v[kIdx - 1] < v[kIdx + 1])) prevK = k + 1;
    else prevK = k - 1;
    const prevX = v[prevK + offset];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      out.push({ type: " ", text: aLines[x - 1] });
      x--;
      y--;
    }
    if (x === prevX) {
      out.push({ type: "+", text: bLines[prevY] });
    } else {
      out.push({ type: "-", text: aLines[prevX] });
    }
    x = prevX;
    y = prevY;
  }

  while (x > 0 && y > 0) {
    out.push({ type: " ", text: aLines[x - 1] });
    x--;
    y--;
  }
  while (x > 0) {
    out.push({ type: "-", text: aLines[x - 1] });
    x--;
  }
  while (y > 0) {
    out.push({ type: "+", text: bLines[y - 1] });
    y--;
  }

  out.reverse();
  return out;
}

function buildUnifiedDiff({ filePath, oldText, newText }) {
  const p = normalizeRelPath(filePath);
  const old = splitLines(oldText);
  const neu = splitLines(newText);

  const edits = myersEdits(old.lines, neu.lines);
  if (!edits.some((e) => e.type !== " ")) return null;

  const oldLineAt = new Array(edits.length);
  const newLineAt = new Array(edits.length);
  let o = 1;
  let n = 1;
  for (let i = 0; i < edits.length; i++) {
    oldLineAt[i] = o;
    newLineAt[i] = n;
    const t = edits[i].type;
    if (t === " " || t === "-") o++;
    if (t === " " || t === "+") n++;
  }

  const context = 3;
  const changeIdx = [];
  for (let i = 0; i < edits.length; i++) {
    if (edits[i].type !== " ") changeIdx.push(i);
  }

  const intervals = changeIdx
    .map((i) => [Math.max(0, i - context), Math.min(edits.length, i + context + 1)])
    .sort((a, b) => a[0] - b[0]);

  const hunks = [];
  for (const [s, e] of intervals) {
    const last = hunks.at(-1);
    if (!last) hunks.push([s, e]);
    else if (s <= last[1]) last[1] = Math.max(last[1], e);
    else hunks.push([s, e]);
  }

  const lines = [];
  lines.push(`diff --git a/${p} b/${p}`);
  lines.push(`--- a/${p}`);
  lines.push(`+++ b/${p}`);

  for (const [s, e] of hunks) {
    const oldStart = oldLineAt[s];
    const newStart = newLineAt[s];
    let oldLen = 0;
    let newLen = 0;
    for (let i = s; i < e; i++) {
      const t = edits[i].type;
      if (t !== "+") oldLen++;
      if (t !== "-") newLen++;
    }
    lines.push(`@@ -${oldStart},${oldLen} +${newStart},${newLen} @@`);

    let oldLineNo = oldStart;
    let newLineNo = newStart;
    for (let i = s; i < e; i++) {
      const rec = edits[i];
      const t = rec.type;
      const txt = rec.text ?? "";
      let consumedOld = null;
      let consumedNew = null;

      if (t === " " || t === "-") {
        consumedOld = oldLineNo;
        oldLineNo++;
      }
      if (t === " " || t === "+") {
        consumedNew = newLineNo;
        newLineNo++;
      }

      lines.push(`${t}${txt}`);

      const oldIsLast = !old.hasFinalNewline && (t === " " || t === "-") && consumedOld === old.lines.length;
      const newIsLast = !neu.hasFinalNewline && (t === " " || t === "+") && consumedNew === neu.lines.length;
      if (oldIsLast || newIsLast) lines.push("\\ No newline at end of file");
    }
  }

  return lines.join("\n") + "\n";
}


function buildNewFilePatch({ filePath, newText }) {
  const p = normalizeRelPath(filePath);
  const neu = splitLines(newText);

  const lines = [];
  lines.push(`diff --git a/${p} b/${p}`);
  lines.push(`new file mode 100644`);
  lines.push(`--- /dev/null`);
  lines.push(`+++ b/${p}`);

  // Empty file: headers only are enough for git to create it.
  if (neu.lines.length === 0) {
    if (!neu.hasFinalNewline) return lines.join("\n") + "\n";
    // A single final newline implies one empty line.
  }

  const newLen = neu.lines.length;
  lines.push(`@@ -0,0 +1,${newLen} @@`);
  for (let i = 0; i < neu.lines.length; i++) {
    const txt = neu.lines[i] ?? "";
    lines.push(`+${txt}`);
    const isLast = i === neu.lines.length - 1;
    if (isLast && !neu.hasFinalNewline) lines.push("\\ No newline at end of file");
  }

  return lines.join("\n") + "\n";
}

async function cmdSuggestReplace(args) {
  const out = resultBase("suggest replace", hasGit());
  const p = args.path;
  const find = args.find;
  const replace = args.replace ?? "";
  const all = Boolean(args.all);

  if (!p || typeof p !== "string") {
    out.error = "missing --path <file>";
    return out;
  }
  if (typeof find !== "string" || find.length === 0) {
    out.error = "missing --find <string>";
    return out;
  }

  let raw;
  try {
    raw = await fsp.readFile(String(p), "utf8");
  } catch (e) {
    out.error = `failed to read ${p}: ${String(e?.message ?? e)}`;
    return out;
  }

  const next = all ? raw.split(find).join(replace) : raw.replace(find, replace);
  if (next === raw) {
    out.error = "no changes (pattern not found?)";
    return out;
  }

  const patch = buildUnifiedDiff({ filePath: p, oldText: raw, newText: next });
  if (!patch) {
    out.error = "no diff generated";
    return out;
  }

  out.ok = true;
  out.touched = [{ path: normalizeRelPath(p), status: "modified", hunks: (patch.match(/^@@/gm) ?? []).length }];
  out.patch = patch;
  return out;
}

function setDeep(obj, keyPath, value) {
  const parts = String(keyPath).split(".").filter(Boolean);
  if (parts.length === 0) throw new Error("empty key path");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (cur[k] === undefined || cur[k] === null || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k];
  }
  cur[parts.at(-1)] = value;
}

async function cmdSuggestJsonSet(args) {
  const out = resultBase("suggest json-set", hasGit());
  const p = args.path;
  const sets = collectValues(args.set);

  if (!p || typeof p !== "string") {
    out.error = "missing --path <file>";
    return out;
  }
  if (sets.length === 0) {
    out.error = "missing --set <k>=<json> (repeatable)";
    return out;
  }

  let raw;
  try {
    raw = await fsp.readFile(String(p), "utf8");
  } catch (e) {
    out.error = `failed to read ${p}: ${String(e?.message ?? e)}`;
    return out;
  }

  let obj;
  try {
    obj = JSON.parse(raw);
  } catch (e) {
    out.error = `failed to parse JSON in ${p}: ${String(e?.message ?? e)}`;
    return out;
  }

  for (const s of sets) {
    const idx = s.indexOf("=");
    if (idx === -1) {
      out.error = `invalid --set (expected k=<json>): ${s}`;
      return out;
    }
    const k = s.slice(0, idx).trim();
    const vRaw = s.slice(idx + 1).trim();
    let v;
    try {
      v = JSON.parse(vRaw);
    } catch (e) {
      out.error = `invalid JSON for ${k}: ${String(e?.message ?? e)}`;
      return out;
    }
    try {
      setDeep(obj, k, v);
    } catch (e) {
      out.error = String(e?.message ?? e);
      return out;
    }
  }

  const old = splitLines(raw);
  const formatted = JSON.stringify(obj, null, 2);
  const newText = old.hasFinalNewline ? `${formatted}\n` : formatted;

  if (newText === raw.replaceAll("\r\n", "\n")) {
    out.error = "no changes";
    return out;
  }

  const patch = buildUnifiedDiff({ filePath: p, oldText: raw, newText });
  if (!patch) {
    out.error = "no diff generated";
    return out;
  }

  out.ok = true;
  out.touched = [{ path: normalizeRelPath(p), status: "modified", hunks: (patch.match(/^@@/gm) ?? []).length }];
  out.patch = patch;
  return out;
}


async function cmdSuggestWrite(args) {
  const out = resultBase("suggest write", hasGit());
  const p = args.path;

  if (!p || typeof p !== "string") {
    out.error = "missing --path <file>";
    return out;
  }

  let newText;
  try {
    newText = await readTextInput(args);
  } catch (e) {
    out.error = String(e?.message ?? e);
    return out;
  }

  let raw = "";
  let exists = true;
  try {
    raw = await fsp.readFile(String(p), "utf8");
  } catch (e) {
    if (e && typeof e === "object" && e.code === "ENOENT") {
      exists = false;
      raw = "";
    } else {
      out.error = `failed to read ${p}: ${String(e?.message ?? e)}`;
      return out;
    }
  }

  const oldNorm = raw.replaceAll("\r\n", "\n");
  const newNorm = String(newText).replaceAll("\r\n", "\n");
  if (exists && oldNorm === newNorm) {
    out.error = "no changes";
    return out;
  }

  const patch = exists
    ? buildUnifiedDiff({ filePath: p, oldText: raw, newText: newText })
    : buildNewFilePatch({ filePath: p, newText: newText });

  if (!patch) {
    out.error = "no diff generated";
    return out;
  }

  out.ok = true;
  out.touched = [{ path: normalizeRelPath(p), status: exists ? "modified" : "added", hunks: (patch.match(/^@@/gm) ?? []).length }];
  out.patch = patch;
  return out;
}


function printHelp() {
  const help = `
repl — deterministic executor CLI (patch-gated writes)

Usage:
  node tools/repl/repl.mjs <command> [subcommand] [options]

Commands:
  help
  patch check  --patch <file|-> [--allow <p>] [--deny <p>] [--max-files N] [--force] [--json]
  patch apply  --patch <file|-> [--allow <p>] [--deny <p>] [--max-files N] [--force] [--json]
  suggest replace --path <file> --find <str> --replace <str> [--all] [--json]
  suggest json-set --path <file> --set <k>=<json>... [--json]
  suggest write    --path <file> [--in <file|->] [--text <str>] [--json]

Defaults:
  allow: ${DEFAULT_ALLOW.join(", ")}
  deny:  ${DEFAULT_DENY.join(", ")}

Notes:
  - All commands are read-only except \`patch apply\`.
  - Use \`--allow\` / \`--deny\` (repeatable) to tune policy. Deny always wins.
`.trim();
  console.log(help);
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] ?? "help";

  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    printHelp();
    return;
  }

  if (cmd === "patch") {
    const sub = argv[1] ?? "help";
    const args = parseArgs(argv.slice(2));
    const asJson = Boolean(args.json);
    let res;
    if (sub === "check") res = await cmdPatchCheck(args);
    else if (sub === "apply") res = await cmdPatchApply(args);
    else {
      printHelp();
      process.exitCode = 2;
      return;
    }

    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      if (res.ok) {
        console.log(`${res.command}: OK (${res.touched.length} file(s))`);
        if (res.warnings?.length) {
          for (const w of res.warnings) console.error(`- warning: ${w}`);
        }
      } else {
        console.error(`${res.command}: FAILED`);
        if (res.blocked?.length) {
          for (const b of res.blocked) console.error(`- blocked: ${b.path ? `${b.path}: ` : ""}${b.reason}`);
        }
        if (res.error) console.error(res.error);
        process.exitCode = 2;
      }
    }
    if (!res.ok) process.exitCode = process.exitCode ?? 2;
    return;
  }

  if (cmd === "suggest") {
    const sub = argv[1] ?? "help";
    const args = parseArgs(argv.slice(2));
    const asJson = Boolean(args.json);
    let res;
    if (sub === "replace") res = await cmdSuggestReplace(args);
    else if (sub === "json-set") res = await cmdSuggestJsonSet(args);
    else if (sub === "write") res = await cmdSuggestWrite(args);
    else {
      printHelp();
      process.exitCode = 2;
      return;
    }

    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      if (!res.ok) {
        console.error(`${res.command}: FAILED`);
        if (res.error) console.error(res.error);
        process.exitCode = 2;
        return;
      }
      process.stdout.write(res.patch ?? "");
    }
    if (!res.ok) process.exitCode = process.exitCode ?? 2;
    return;
  }

  printHelp();
  process.exitCode = 2;
}

await main();
