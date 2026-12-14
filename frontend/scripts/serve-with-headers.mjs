// Serves the production build (frontend/dist) with the headers from vercel.json, the API origin
// pointed at a local test API, so CI and local runs exercise the enforced CSP and framing rules.
//   node scripts/serve-with-headers.mjs dist vercel.json 5175 http://127.0.0.1:58150
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, resolve, sep } from "node:path";
const [dist, vercelJson, port, api] = process.argv.slice(2);
const cfg = JSON.parse(readFileSync(vercelJson, "utf8"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".woff2": "font/woff2", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
const toRe = (src) => new RegExp("^" + src.replace(/\(\.\*\)/g, "(.*)") + "$");
createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  for (const r of cfg.rewrites ?? []) if (toRe(r.source).test(path)) path = r.destination;
  for (const block of cfg.headers ?? []) {
    if (!toRe(block.source).test(path)) continue;
    for (const h of block.headers) res.setHeader(h.key, h.value.replaceAll("https://urbanism-production.up.railway.app", api));
  }
  const rootDir = resolve(dist);
  let file = resolve(join(rootDir, path));
  if (file !== rootDir && !file.startsWith(rootDir + sep)) { res.statusCode = 403; return res.end("forbidden"); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file) && existsSync(file + ".html")) file += ".html";
  if (!existsSync(file)) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("Content-Type", types[extname(file)] ?? "application/octet-stream");
  res.end(readFileSync(file));
}).listen(Number(port), "127.0.0.1", () => console.log("csp server on " + port));
