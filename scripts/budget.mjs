import { readdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const ASSETS_DIR = join("dist", "assets");
const LIMITS_KB = { js: 15, css: 5 };

function gzipSize(path) {
  return gzipSync(readFileSync(path)).length;
}

function main() {
  let files;
  try {
    files = readdirSync(ASSETS_DIR);
  } catch {
    console.error(`budget: ${ASSETS_DIR} not found — run the build first`);
    process.exit(1);
  }

  const totals = { js: 0, css: 0 };

  for (const file of files) {
    const path = join(ASSETS_DIR, file);
    if (!statSync(path).isFile()) continue;
    const ext = file.endsWith(".js") ? "js" : file.endsWith(".css") ? "css" : null;
    if (!ext) continue;
    totals[ext] += gzipSize(path);
  }

  let failed = false;
  for (const [ext, limitKb] of Object.entries(LIMITS_KB)) {
    const kb = totals[ext] / 1024;
    const status = kb > limitKb ? "FAIL" : "ok";
    if (kb > limitKb) failed = true;
    console.log(`budget: ${ext.padEnd(3)} ${kb.toFixed(2)} KB gzipped (limit ${limitKb} KB) [${status}]`);
  }

  if (failed) {
    console.error("budget: exceeded — see docs/05-build-plan.md / CLAUDE.md performance budget");
    process.exit(1);
  }
}

main();
