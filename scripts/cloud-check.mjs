import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
const { values } = parseArgs({ options: { local: { type: "boolean" } } });
const config = readFileSync("wrangler.toml", "utf8");
const expected = config.match(/database_id = "([^"]+)"/)[1];
const checks = [
  [
    "Worker",
    ["deployments", "list", "--name", "telmopartilhas"],
    (data) => Array.isArray(data) && data.length > 0,
  ],
  [
    "R2",
    ["r2", "bucket", "info", "telmo-partilhas-rx-media"],
    (data) => data.name === "telmo-partilhas-rx-media",
  ],
  [
    "D1",
    ["d1", "info", "telmo-partilhas-rx-db"],
    (data) => (data.uuid ?? data.id) === expected,
  ],
];
const report = [];
function record(label, state) {
  report.push(label + " — " + state);
  console.log(report.at(-1));
}
function run(args) {
  const result = spawnSync(
    process.execPath,
    ["node_modules/wrangler/bin/wrangler.js", ...args, "--json"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 45000,
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: "false",
        WRANGLER_HIDE_BANNER: "true",
      },
    },
  );
  if (result.status !== 0) return null;
  try {
    return JSON.parse(result.stdout);
  } catch {
    return null;
  }
}
let db = values.local;
if (!values.local)
  for (const [label, args, check] of checks) {
    const data = run(args);
    const ok = !!data && check(data);
    record(
      label,
      ok ? "OK" : data ? "Confirmar configuração" : "Sem confirmação de acesso",
    );
    if (label === "D1") db = ok;
  }
if (db) {
  const rows = run([
    "d1",
    "execute",
    "DB",
    values.local ? "--local" : "--remote",
    "--command",
    "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('drivers','events','race_sessions','laps','media','settings','users','results','recovery','d1_migrations')",
  ]);
  const names = new Set(rows?.[0]?.results?.map((row) => row.name));
  record(
    "Tabelas essenciais",
    rows
      ? [
          ...[
            "drivers",
            "events",
            "race_sessions",
            "laps",
            "media",
            "settings",
            "users",
            "results",
            "recovery",
          ],
        ].filter((n) => names.has(n)).length + " de 9"
      : "Sem confirmação",
  );
  if (names.has("d1_migrations")) {
    const list = run([
      "d1",
      "execute",
      "DB",
      values.local ? "--local" : "--remote",
      "--command",
      "SELECT name FROM d1_migrations",
    ]);
    for (const name of [
      "0001_initial.sql",
      "0002_platform.sql",
      "0003_recovery.sql",
      "0004_result_history.sql",
    ])
      record(
        name,
        list?.[0]?.results?.some((x) => x.name === name)
          ? "Registada"
          : "Por confirmar",
      );
  } else record("Histórico das migrações", "Por confirmar");
}
if (!values.local)
  writeFileSync("estado-cloudflare.txt", report.join("\r\n") + "\r\n");
