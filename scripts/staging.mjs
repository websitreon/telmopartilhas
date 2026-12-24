import { readFileSync, writeFileSync } from "node:fs";
const [db, host] = process.argv.slice(2);
if (
  !/^[a-f0-9-]{36}$/.test(db) ||
  !/^[a-z0-9.-]+$/.test(host) ||
  ["telmopartilhas.pt", "www.telmopartilhas.pt"].includes(host)
)
  throw Error("Indica o UUID da D1 de testes e o hostname de testes");
const base = readFileSync("wrangler.toml", "utf8");
if (base.includes(db)) throw Error("A D1 de testes deve ser independente");
writeFileSync(
  "wrangler.stage.toml",
  base
    .replace('name = "telmopartilhas"', 'name = "telmopartilhas-stage"')
    .replace(/database_id = ".*"/, 'database_id = "' + db + '"')
    .replaceAll("telmo-partilhas-rx-", "telmo-partilhas-stage-")
    .replace("[vars]", '[vars]\nSTAGING_HOST = "' + host + '"')
    .replace("13201", "13202"),
);
