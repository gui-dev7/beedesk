import { copyFileSync, cpSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

const verify = spawnSync(process.execPath, ["scripts/verify.mjs"], { stdio: "inherit" });
if (verify.status !== 0) process.exit(verify.status || 1);

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

for (const path of ["index.html", "src", "public", "package.json", "vercel.json"]) {
  cpSync(path, `dist/${path}`, { recursive: true });
}

const staticRoutes = ["chamados", "dashboard", "kanban", "historico", "colaboradores", "informacoes", "operacao"];
mkdirSync("dist/BeeDesk", { recursive: true });
copyFileSync("index.html", "dist/BeeDesk/index.html");
for (const route of staticRoutes) {
  mkdirSync(`dist/BeeDesk/${route}`, { recursive: true });
  copyFileSync("index.html", `dist/BeeDesk/${route}/index.html`);
}

console.log("Build estático BeeDesk gerado em dist/.");
