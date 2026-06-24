import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const required = [
  "index.html",
  "package.json",
  "scripts/dev-server.mjs",
  "src/main.js",
  "src/styles.css",
  "src/data/mockData.js",
  "src/lib/utils.js",
  "public/brand/bee-mark.svg",
];

const missing = required.filter((file) => !existsSync(file));
if (missing.length) {
  console.error(`Arquivos ausentes: ${missing.join(", ")}`);
  process.exit(1);
}

function collectJs(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return collectJs(path);
    return /\.(mjs|js)$/.test(entry.name) ? [path] : [];
  });
}

for (const file of collectJs("src").concat(collectJs("scripts"))) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    process.exit(result.status || 1);
  }
}

console.log("Verificação estrutural BeeDesk concluída.");
