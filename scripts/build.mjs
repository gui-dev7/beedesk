import { cpSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

const verify = spawnSync(process.execPath, ["scripts/verify.mjs"], { stdio: "inherit" });
if (verify.status !== 0) process.exit(verify.status || 1);

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

for (const path of ["index.html", "src", "public", "package.json", "vercel.json"]) {
  cpSync(path, `dist/${path}`, { recursive: true });
}

console.log("Build estático BeeDesk gerado em dist/.");
