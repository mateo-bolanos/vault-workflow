#!/usr/bin/env node
/**
 * probe.mjs — lightweight "search → slice → verify" CLI
 *
 * Philosophy:
 * - Deterministic, cheap operations (no LLM).
 * - Designed to support Codex Exec skills: find evidence quickly without loading huge context.
 *
 * Node: >=18
 */

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";

const DEFAULT_IGNORES = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "out",
  ".next",
  ".turbo",
  ".cache",
  ".idea",
  ".vscode",
  "coverage",
  "artifacts/_runs",
]);

/** Simple argv parser: supports `--key value`, `--flag`, and `--key=value`. */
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
      args[k] = v === "" ? true : v;
      continue;
    }
    const k = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[k] = next;
      i++;
    } else {
      args[k] = true;
    }
  }
  return args;
}

function printHelp() {
  const help = `
probe — deterministic repo/vault probing tool (search → slice → verify)

Usage:
  node tools/probe/probe.mjs <command> [options]

Commands:
  help                         Show this help
  tree   --root <dir> [--depth N] [--json]
  stats  --root <dir> [--json]
  search --root <dir> --q <query> [--ext "md,ts,tsx"] [--regex] [--ignore-case] [--max N] [--json]
  open   --path <file> --from <line> --to <line> [--numbers] [--json]
  headings --path <mdfile> [--json]
  section  --path <mdfile> --heading "<Heading text>" [--json]
  recent --runs <dir> [--max N] [--json]

Notes:
- Default ignores: ${Array.from(DEFAULT_IGNORES).join(", ")}
- Line numbers are 1-based.
- All paths are relative to the current working directory unless you pass absolute paths.

Examples:
  node tools/probe/probe.mjs tree --root . --depth 4
  node tools/probe/probe.mjs stats --root . --json
  node tools/probe/probe.mjs search --root docs --q "exit criteria" --ext md
  node tools/probe/probe.mjs open --path docs/ORCHESTRATOR.md --from 1 --to 80 --numbers
  node tools/probe/probe.mjs headings --path docs/ORCHESTRATOR.md
  node tools/probe/probe.mjs section --path docs/ORCHESTRATOR.md --heading "Global rules"
`.trim();
  console.log(help);
}

function toInt(value, fallback) {
  const n = Number.parseInt(String(value), 10);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeExtList(extArg) {
  if (!extArg) return null;
  const parts = String(extArg)
    .split(",")
    .map((s) => s.trim().replace(/^\./, ""))
    .filter(Boolean);
  return parts.length ? new Set(parts) : null;
}

function shouldIgnore(relPath, extraIgnores = null) {
  // Normalize to forward slashes for ignore matching.
  const p = relPath.split(path.sep).join("/");
  for (const ig of DEFAULT_IGNORES) {
    if (p === ig || p.startsWith(ig + "/")) return true;
  }
  if (extraIgnores) {
    for (const ig of extraIgnores) {
      if (!ig) continue;
      const norm = ig.split(path.sep).join("/");
      if (p === norm || p.startsWith(norm + "/")) return true;
    }
  }
  return false;
}

async function* walkFiles(rootDir, { exts = null, extraIgnores = null, followSymlinks = false } = {}) {
  const rootAbs = path.resolve(rootDir);

  async function* walkDir(dirAbs) {
    const entries = await fsp.readdir(dirAbs, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dirAbs, ent.name);
      const rel = path.relative(rootAbs, full);
      if (shouldIgnore(rel, extraIgnores)) continue;

      if (ent.isDirectory()) {
        yield* walkDir(full);
        continue;
      }

      if (ent.isSymbolicLink()) {
        if (!followSymlinks) continue;
        try {
          const st = await fsp.stat(full);
          if (st.isDirectory()) {
            yield* walkDir(full);
          } else if (st.isFile()) {
            if (exts) {
              const ext = path.extname(ent.name).replace(/^\./, "");
              if (!exts.has(ext)) continue;
            }
            yield full;
          }
        } catch {
          // ignore broken symlink
        }
        continue;
      }

      if (ent.isFile()) {
        if (exts) {
          const ext = path.extname(ent.name).replace(/^\./, "");
          if (!exts.has(ext)) continue;
        }
        yield full;
      }
    }
  }

  yield* walkDir(rootAbs);
}

async function cmdTree(args) {
  const rootDir = args.root ?? ".";
  const depth = toInt(args.depth ?? 4, 4);
  const asJson = Boolean(args.json);

  const rootAbs = path.resolve(rootDir);

  function formatLine(level, name, isDir) {
    const indent = "  ".repeat(level);
    return `${indent}${isDir ? "📁 " : "📄 "}${name}`;
  }

  const outLines = [];
  const outJson = { root: path.relative(process.cwd(), rootAbs) || ".", depth, entries: [] };

  async function walk(dirAbs, level) {
    if (level > depth) return;
    const entries = await fsp.readdir(dirAbs, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      const full = path.join(dirAbs, ent.name);
      const rel = path.relative(rootAbs, full);
      if (shouldIgnore(rel)) continue;

      const isDir = ent.isDirectory();
      if (asJson) {
        outJson.entries.push({ path: rel.split(path.sep).join("/"), type: isDir ? "dir" : "file" });
      } else {
        outLines.push(formatLine(level, ent.name, isDir));
      }
      if (isDir) await walk(full, level + 1);
    }
  }

  if (!asJson) outLines.push(formatLine(0, path.basename(rootAbs) || rootDir, true));
  await walk(rootAbs, 1);

  if (asJson) {
    console.log(JSON.stringify(outJson, null, 2));
  } else {
    console.log(outLines.join("\n"));
  }
}

async function cmdStats(args) {
  const rootDir = args.root ?? ".";
  const asJson = Boolean(args.json);

  const exts = new Map(); // ext -> {count, bytes}
  let files = 0;
  let bytes = 0;

  for await (const fileAbs of walkFiles(rootDir)) {
    try {
      const st = await fsp.stat(fileAbs);
      if (!st.isFile()) continue;
      files++;
      bytes += st.size;
      const ext = path.extname(fileAbs).replace(/^\./, "").toLowerCase() || "(none)";
      const cur = exts.get(ext) ?? { count: 0, bytes: 0 };
      cur.count += 1;
      cur.bytes += st.size;
      exts.set(ext, cur);
    } catch {
      // ignore unreadable
    }
  }

  const extArr = Array.from(exts.entries())
    .map(([ext, v]) => ({ ext, ...v }))
    .sort((a, b) => b.bytes - a.bytes);

  if (asJson) {
    console.log(JSON.stringify({ root: rootDir, files, bytes, by_ext: extArr }, null, 2));
    return;
  }

  console.log(`Root: ${rootDir}`);
  console.log(`Files: ${files}`);
  console.log(`Bytes: ${bytes}`);
  console.log(`By extension:`);
  for (const e of extArr.slice(0, 30)) {
    console.log(`  ${e.ext.padEnd(8)}  count=${String(e.count).padStart(6)}  bytes=${String(e.bytes).padStart(12)}`);
  }
}

async function isProbablyBinary(fileAbs) {
  // Heuristic: read first 4KB and look for NUL bytes.
  try {
    const fd = await fsp.open(fileAbs, "r");
    const buf = Buffer.alloc(4096);
    const { bytesRead } = await fd.read(buf, 0, buf.length, 0);
    await fd.close();
    for (let i = 0; i < bytesRead; i++) {
      if (buf[i] === 0) return true;
    }
    return false;
  } catch {
    return true;
  }
}

async function cmdSearch(args) {
  const rootDir = args.root ?? ".";
  const q = args.q;
  if (!q || typeof q !== "string") {
    console.error("search: missing --q <query>");
    process.exitCode = 2;
    return;
  }

  const exts = normalizeExtList(args.ext);
  const max = toInt(args.max ?? 200, 200);
  const useRegex = Boolean(args.regex);
  const ignoreCase = Boolean(args["ignore-case"]);

  const asJson = Boolean(args.json);

  let re = null;
  if (useRegex) {
    re = new RegExp(q, ignoreCase ? "i" : undefined);
  }

  const matches = [];
  let count = 0;

  for await (const fileAbs of walkFiles(rootDir, { exts })) {
    if (count >= max) break;
    if (await isProbablyBinary(fileAbs)) continue;

    const rel = path.relative(process.cwd(), fileAbs).split(path.sep).join("/");
    try {
      const rl = readline.createInterface({
        input: fs.createReadStream(fileAbs, { encoding: "utf8" }),
        crlfDelay: Infinity,
      });
      let lineNo = 0;
      for await (const line of rl) {
        lineNo++;
        let ok = false;
        if (re) ok = re.test(line);
        else {
          if (ignoreCase) ok = line.toLowerCase().includes(q.toLowerCase());
          else ok = line.includes(q);
        }
        if (ok) {
          const item = { path: rel, line: lineNo, text: line };
          matches.push(item);
          count++;
          if (!asJson) {
            console.log(`${item.path}:${item.line}: ${item.text}`);
          }
          if (count >= max) break;
        }
      }
    } catch {
      // ignore unreadable
    }
  }

  if (asJson) {
    console.log(JSON.stringify({ root: rootDir, query: q, count: matches.length, matches }, null, 2));
  }
}

async function cmdOpen(args) {
  const p = args.path;
  if (!p || typeof p !== "string") {
    console.error("open: missing --path <file>");
    process.exitCode = 2;
    return;
  }
  const from = toInt(args.from ?? 1, 1);
  const to = toInt(args.to ?? from + 120, from + 120);
  const numbers = Boolean(args.numbers);
  const asJson = Boolean(args.json);

  // Note: open simply slices by line range; no heading parsing here.

  const fileAbs = path.resolve(p);
  const rel = path.relative(process.cwd(), fileAbs).split(path.sep).join("/");

  const lines = [];
  try {
    const rl = readline.createInterface({
      input: fs.createReadStream(fileAbs, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    let lineNo = 0;
    for await (const line of rl) {
      lineNo++;
      if (lineNo < from) continue;
      if (lineNo > to) break;
      lines.push({ line: lineNo, text: line });
    }
  } catch (e) {
    console.error(`open: failed to read ${p}: ${e?.message ?? e}`);
    process.exitCode = 2;
    return;
  }

  if (asJson) {
    console.log(JSON.stringify({ path: rel, from, to, lines }, null, 2));
    return;
  }

  for (const l of lines) {
    if (numbers) {
      console.log(`${String(l.line).padStart(6)} | ${l.text}`);
    } else {
      console.log(l.text);
    }
  }
}

async function cmdHeadings(args) {
  const p = args.path;
  if (!p || typeof p !== "string") {
    console.error("headings: missing --path <mdfile>");
    process.exitCode = 2;
    return;
  }
  const asJson = Boolean(args.json);

  // Note: headings lists all markdown headings; use `section` to extract by heading.

  const fileAbs = path.resolve(p);
  const rel = path.relative(process.cwd(), fileAbs).split(path.sep).join("/");

  const headings = [];
  try {
    const rl = readline.createInterface({
      input: fs.createReadStream(fileAbs, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    let lineNo = 0;
    for await (const line of rl) {
      lineNo++;
      const m = /^(#{1,6})\s+(.*)$/.exec(line);
      if (!m) continue;
      const level = m[1].length;
      const text = m[2].trim();
      headings.push({ level, text, line: lineNo });
    }
  } catch (e) {
    console.error(`headings: failed to read ${p}: ${e?.message ?? e}`);
    process.exitCode = 2;
    return;
  }

  if (asJson) {
    console.log(JSON.stringify({ path: rel, headings }, null, 2));
    return;
  }

  for (const h of headings) {
    console.log(`${String(h.line).padStart(6)} | ${"#".repeat(h.level)} ${h.text}`);
  }
}

async function cmdSection(args) {
  const p = args.path;
  const headingQuery = args.heading;
  if (!p || typeof p !== "string") {
    console.error("section: missing --path <mdfile>");
    process.exitCode = 2;
    return;
  }
  if (!headingQuery || typeof headingQuery !== "string") {
    console.error('section: missing --heading "<Heading text>"');
    process.exitCode = 2;
    return;
  }
  const asJson = Boolean(args.json);

  const headingNeedle = headingQuery.replace(/^#+\s*/, "").trim();

  const fileAbs = path.resolve(p);
  const rel = path.relative(process.cwd(), fileAbs).split(path.sep).join("/");

  // Load file lines (markdown sections need context).
  let allLines;
  try {
    const raw = await fsp.readFile(fileAbs, "utf8");
    allLines = raw.split(/\r?\n/);
  } catch (e) {
    console.error(`section: failed to read ${p}: ${e?.message ?? e}`);
    process.exitCode = 2;
    return;
  }

  const headings = [];
  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i];
    const m = /^(#{1,6})\s+(.*)$/.exec(line);
    if (!m) continue;
    headings.push({ idx: i, line: i + 1, level: m[1].length, text: m[2].trim() });
  }

  // Find first heading whose text includes headingQuery (case-insensitive).
  const target = headings.find((h) => h.text.toLowerCase().includes(headingNeedle.toLowerCase()));
  if (!target) {
    console.error(`section: heading not found: ${headingQuery}`);
    process.exitCode = 3;
    return;
  }

  // Section ends at next heading with level <= target.level (or EOF).
  const next = headings.find((h) => h.idx > target.idx && h.level <= target.level);
  const endIdxExclusive = next ? next.idx : allLines.length;

  const from = target.line;
  const to = endIdxExclusive; // 1-based inclusive: endIdxExclusive is next heading line-1, but we output lines including content. We'll compute properly.
  const sliceLines = [];
  for (let i = target.idx; i < endIdxExclusive; i++) {
    sliceLines.push({ line: i + 1, text: allLines[i] });
  }

  if (asJson) {
    console.log(JSON.stringify({ path: rel, heading: target.text, level: target.level, from, to: sliceLines.at(-1)?.line ?? from, lines: sliceLines }, null, 2));
    return;
  }

  for (const l of sliceLines) {
    console.log(`${String(l.line).padStart(6)} | ${l.text}`);
  }
}

async function cmdRecent(args) {
  const runsDir = args.runs ?? "artifacts/_runs";
  const max = toInt(args.max ?? 10, 10);
  const asJson = Boolean(args.json);

  const dirAbs = path.resolve(runsDir);
  let entries = [];
  try {
    const ents = await fsp.readdir(dirAbs, { withFileTypes: true });
    entries = ents.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch (e) {
    console.error(`recent: failed to read runs dir ${runsDir}: ${e?.message ?? e}`);
    process.exitCode = 2;
    return;
  }

  // Sort descending (newest first) assuming timestamp prefix.
  entries.sort((a, b) => b.localeCompare(a));
  const top = entries.slice(0, max);

  if (asJson) {
    console.log(JSON.stringify({ runs: top.map((name) => ({ name, path: path.join(runsDir, name) })) }, null, 2));
    return;
  }

  console.log(`Runs (${runsDir}) — newest first:`);
  for (const name of top) {
    console.log(`- ${name}`);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] ?? "help";
  const args = parseArgs(argv.slice(1));

  switch (cmd) {
    case "help":
    case "--help":
    case "-h":
      printHelp();
      return;
    case "tree":
      await cmdTree(args);
      return;
    case "stats":
      await cmdStats(args);
      return;
    case "search":
      await cmdSearch(args);
      return;
    case "open":
      await cmdOpen(args);
      return;
    case "headings":
      await cmdHeadings(args);
      return;
    case "section":
      await cmdSection(args);
      return;
    case "recent":
      await cmdRecent(args);
      return;
    default:
      console.error(`Unknown command: ${cmd}`);
      printHelp();
      process.exitCode = 2;
  }
}

await main();
