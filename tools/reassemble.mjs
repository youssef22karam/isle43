// Reassembles the whole files from their byte parts.
// The wholes are not committed; the committed sources are the parts (each under 30 KB).
// Run automatically via the predev/prebuild/prepreview npm hooks, or manually: node tools/reassemble.mjs
//
// THE convention (one only): a whole file <file>.<ext> is stored as a directory <file>.<ext>.parts
// holding <stem>.partNN.<ext> chunks in numeric order. Legacy directories named <stem>.parts
// (no extension) are still read, and are superseded by a <file>.<ext>.parts directory for the
// same whole when both exist. After editing a whole, run node tools/split.mjs to write its parts again.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
export const MAX_PART_BYTES = 30000;
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_ROOTS = ['src', 'tools'];
const PART_RE = /\.part(\d+)\./;
// Every parts directory under the scan roots, with the whole it makes and its parts in order.
// Called with no directory, it scans all roots and resolves whole collisions (new convention wins).
export function findTargets(dir = null, out = []) {
  if (dir === null) {
    for (const name of SCAN_ROOTS) {
      const path = join(root, name);
      if (existsSync(path)) findTargets(path, out);
    }
    return dedupe(out);
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(dir, entry.name);
    if (!entry.name.endsWith('.parts')) {
      findTargets(path, out);
      continue;
    }
    const parts = readdirSync(path)
      .filter((name) => PART_RE.test(name))
      .sort((a, b) => parseInt(a.match(PART_RE)[1], 10) - parseInt(b.match(PART_RE)[1], 10) || a.localeCompare(b));
    if (!parts.length) continue;
    const stem = entry.name.slice(0, -'.parts'.length);
    const ext = extname(parts[0]);
    // <file>.<ext>.parts already carries the extension; legacy <stem>.parts needs it appended.
    const wholeName = stem.endsWith(ext) ? stem : stem + ext;
    out.push({ whole: join(dir, wholeName), parts: parts.map((name) => join(path, name)), dir: path });
  }
  return out;
}
function dedupe(targets) {
  const byWhole = new Map();
  for (const target of targets) {
    const prev = byWhole.get(target.whole);
    if (!prev) {
      byWhole.set(target.whole, target);
      continue;
    }
    const current = basename(target.dir) === basename(target.whole) + '.parts' ? target : prev;
    const stale = current === target ? prev : target;
    console.error(`reassemble: ignoring stale parts dir ${relative(root, stale.dir)} (superseded by ${relative(root, current.dir)})`);
    byWhole.set(target.whole, current);
  }
  return [...byWhole.values()];
}
function reassemble() {
  let failed = false;
  for (const target of findTargets()) {
    const chunks = [];
    let ok = true;
    for (const part of target.parts) {
      const size = statSync(part).size;
      if (size > MAX_PART_BYTES) {
        console.error(`reassemble: part exceeds ${MAX_PART_BYTES} bytes (${size}): ${relative(root, part)}`);
        ok = false;
        failed = true;
        continue;
      }
      chunks.push(readFileSync(part));
    }
    if (!ok) continue;
    const whole = Buffer.concat(chunks);
    // Left alone when it already matches, so a watcher is not woken for nothing.
    if (existsSync(target.whole) && readFileSync(target.whole).equals(whole)) continue;
    writeFileSync(target.whole, whole);
    console.log(`reassemble: wrote ${relative(root, target.whole)} (${whole.length} bytes from ${target.parts.length} parts)`);
  }
  if (failed) {
    console.error('reassemble: failed — fix the oversized part(s) above.');
    process.exit(1);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) reassemble();
