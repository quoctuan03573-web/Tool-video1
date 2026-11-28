#!/usr/bin/env node
/**
 * Non-invasive pipeline diagnostics wrapper for /gen-video performance auditing.
 *
 * Activated ONLY when GEN_VIDEO_DIAGNOSTICS=1.
 * Does NOT modify video content, Visual Plan, model selection, animations,
 * or CapCut export behavior. Never logs prompt contents or secrets, and never
 * sends data to external services.
 *
 * Usage:
 *   GEN_VIDEO_DIAGNOSTICS=1 node scripts/gen-video-diagnostics.mjs \
 *     --slug <slug> --template <templateId> --stage <stageId> \
 *     --type <ai|local|qa|export> [--run <runId>] \
 *     [--in <relpath1,relpath2>] [--out <relpath1,relpath2>] \
 *     -- <command> [args...]
 */
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fileSizeSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return 0;
    const st = fs.statSync(filePath);
    if (st.isFile()) return st.size;
    if (st.isDirectory()) {
      let total = 0;
      for (const entry of fs.readdirSync(filePath, {withFileTypes: true})) {
        total += fileSizeSafe(path.join(filePath, entry.name));
      }
      return total;
    }
  } catch {
    return 0;
  }
  return 0;
}

function countFilesSafe(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return 0;
    let count = 0;
    for (const entry of fs.readdirSync(dirPath, {withFileTypes: true})) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) count += countFilesSafe(full);
      else count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

export function runWithDiagnostics(options, command, commandArgs = []) {
  const enabled = process.env.GEN_VIDEO_DIAGNOSTICS === '1';
  const base = path.join(root, 'videos', options.slug);
  const filesBefore = enabled ? countFilesSafe(base) : 0;
  const startIso = new Date().toISOString();
  const t0 = performance.now();

  const res = spawnSync(command, commandArgs, {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
  });

  const t1 = performance.now();
  const endIso = new Date().toISOString();
  const exitCode = res.status ?? (res.error ? 1 : 0);

  if (enabled) {
    const filesAfter = countFilesSafe(base);
    const inPaths = (options.inPaths ?? []).filter(Boolean);
    const outPaths = (options.outPaths ?? []).filter(Boolean);
    const inputPayloadBytes = inPaths.reduce((acc, rel) => acc + fileSizeSafe(path.resolve(base, rel)), 0);
    const outputPayloadBytes = outPaths.reduce((acc, rel) => acc + fileSizeSafe(path.resolve(base, rel)), 0);

    const record = {
      schemaVersion: 1,
      runId: options.runId ?? 'run-1',
      stageId: options.stageId,
      templateId: options.templateId,
      slug: options.slug,
      processingType: options.processingType ?? 'local',
      startTime: startIso,
      endTime: endIso,
      durationMs: Math.round(t1 - t0),
      durationSec: Number(((t1 - t0) / 1000).toFixed(3)),
      exitCode,
      aiCalls: null,
      inputTokens: null,
      outputTokens: null,
      cachedTokens: null,
      reasoningTokens: null,
      tokenMeasurementStatus: 'not_available',
      retryCount: options.retryCount ?? 0,
      repairCount: options.repairCount ?? 0,
      errorCount: exitCode === 0 ? 0 : 1,
      generatedFileCount: Math.max(0, filesAfter - filesBefore),
      inputPayloadBytes,
      outputPayloadBytes,
    };

    const diagDir = path.join(base, '.work', 'diagnostics');
    fs.mkdirSync(diagDir, {recursive: true});
    const outFile = path.join(diagDir, 'pipeline-metrics.jsonl');
    fs.appendFileSync(outFile, JSON.stringify(record) + '\n', 'utf8');
  }

  return exitCode;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const sep = argv.indexOf('--');
  if (sep < 0 || sep === argv.length - 1) {
    throw Error(
      'Usage: node scripts/gen-video-diagnostics.mjs --slug <slug> --template <id> --stage <id> --type <local|qa|export|ai> -- <cmd> [args...]',
    );
  }
  const flagTokens = argv.slice(0, sep);
  const cmdTokens = argv.slice(sep + 1);
  const opts = {inPaths: [], outPaths: []};
  for (let i = 0; i < flagTokens.length; i++) {
    const f = flagTokens[i];
    const v = flagTokens[i + 1];
    if (f === '--slug') { opts.slug = v; i++; }
    else if (f === '--template') { opts.templateId = v; i++; }
    else if (f === '--stage') { opts.stageId = v; i++; }
    else if (f === '--type') { opts.processingType = v; i++; }
    else if (f === '--run') { opts.runId = v; i++; }
    else if (f === '--in') { opts.inPaths = v.split(','); i++; }
    else if (f === '--out') { opts.outPaths = v.split(','); i++; }
    else if (f === '--retries') { opts.retryCount = Number(v) || 0; i++; }
    else if (f === '--repairs') { opts.repairCount = Number(v) || 0; i++; }
  }
  if (!opts.slug || !opts.templateId || !opts.stageId) {
    throw Error('Missing required --slug, --template, or --stage');
  }
  const code = runWithDiagnostics(opts, cmdTokens[0], cmdTokens.slice(1));
  process.exit(code);
}

