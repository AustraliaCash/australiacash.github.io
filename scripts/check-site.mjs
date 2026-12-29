import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
if (/<\\?php/i.test(html)) throw new Error("PHP found in static homepage");
for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const ref = match[1];
  if (/^(?:https?:|mailto:|tel:|#|data:|javascript:)/i.test(ref)) continue;
  const clean = decodeURIComponent(ref.split(/[?#]/)[0]);
  if (!clean) continue;
  const target = path.resolve(root, clean);
  if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) throw new Error("Missing local asset: " + ref);
}
for (const id of ["stat-height","stat-time","stat-difficulty","stat-supply","stat-peers","connection-state"]) {
  if (!html.includes('id="' + id + '"')) throw new Error("Missing dashboard element: " + id);
}
console.log("Static homepage checks passed.");
