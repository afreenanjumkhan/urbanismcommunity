// HTML sink ratchet (spec 007 T030, R4). Finds values interpolated into innerHTML, outerHTML
// and insertAdjacentHTML strings that are not wrapped in an escaping helper. Findings that
// existed when the ratchet was introduced live in html-sinks-baseline.json; anything new fails.
//   node scripts/check-html-sinks.mjs            check
//   node scripts/check-html-sinks.mjs --update   rewrite the baseline (after review only)
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const files = [
  ...readdirSync(join(root, "prototype")).filter((f) => f.endsWith(".js")).map((f) => join(root, "prototype", f)),
  ...readdirSync(join(root, "frontend/src")).filter((f) => f.endsWith(".ts")).map((f) => join(root, "frontend/src", f)),
];
const baselinePath = join(root, "frontend/scripts/html-sinks-baseline.json");
// A value is safe when it is escaped, URL-encoded, a number, or plain static markup.
const safe = /^(escape|esc|safeURL|encodeURIComponent|Number|String\(\s*\d|Math\.|\d|['"`][^'"`$]*['"`]$)/;
const sink = /(\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML\s*\()/g;

// The text of the statement that feeds a sink: up to the first ; or newline at bracket depth 0.
function statementAt(src, from) {
  let depth = 0, quote = "", i = from;
  for (; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") { i++; continue; }
      if (c === quote) quote = "";
      continue;
    }
    if (c === "'" || c === '"' || c === "`") { quote = c; continue; }
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) { if (depth === 0) break; depth--; }
    else if ((c === ";" || c === "\n") && depth === 0) break;
  }
  return src.slice(from, i);
}

function interpolations(expr) {
  const out = [];
  for (const m of expr.matchAll(/\$\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g)) out.push(m[1].trim());
  for (const m of expr.matchAll(/['"]\s*\+\s*([^'"+`]+?)\s*\+\s*['"]/g)) out.push(m[1].trim());
  return out.filter((v) => v && !safe.test(v));
}

const findings = [];
for (const file of files) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(sink)) {
    for (const value of interpolations(statementAt(src, m.index + m[0].length))) {
      findings.push(`${relative(root, file).replace(/\\/g, "/")} :: ${value.replace(/\s+/g, " ").slice(0, 120)}`);
    }
  }
}
const unique = [...new Set(findings)].sort();
if (process.argv.includes("--update")) {
  writeFileSync(baselinePath, JSON.stringify(unique, null, 1) + "\n");
  console.log(`baseline written: ${unique.length} reviewed findings`);
  process.exit(0);
}
let baseline = [];
try { baseline = JSON.parse(readFileSync(baselinePath, "utf8")); } catch { /* none yet */ }
const known = new Set(baseline);
const fresh = unique.filter((f) => !known.has(f));
const fixed = baseline.filter((f) => !unique.includes(f)).length;
if (fresh.length) {
  console.error(`New unescaped values in HTML sinks (wrap them in escape()/safeURL() or build nodes with textContent):`);
  for (const f of fresh) console.error("  " + f);
  process.exit(1);
}
console.log(`html sinks ok: ${unique.length} baseline findings remain${fixed ? `, ${fixed} fixed since the baseline (run --update to ratchet down)` : ""}`);
