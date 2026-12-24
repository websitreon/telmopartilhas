import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
const url = "http://127.0.0.1:8787";
const worker = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--local",
    "--ip",
    "127.0.0.1",
    "--port",
    "8787",
  ],
  { stdio: "inherit" },
);
worker.once("exit", (code) => process.exit(code ?? 1));
for (let n = 0; n < 60; n++) {
  await wait(1000);
  try {
    const status = await fetch(url + "/api/health", {
      signal: AbortSignal.timeout(2500),
    });
    if (!status.ok || !(await status.json()).ok) continue;
    console.log("Site local disponível em " + url);
    if (process.platform === "win32")
      spawn("explorer.exe", [url], { stdio: "ignore" }).on("error", () =>
        console.log("Abre " + url + " no navegador."),
      );
    break;
  } catch {}
}
