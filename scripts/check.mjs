import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, existsSync } from "node:fs";
for (const dir of ["public/js", "src", "scripts"]) {
  for (const file of readdirSync(dir).filter(
    (x) => x.endsWith(".js") || x.endsWith(".mjs"),
  ))
    execFileSync(process.execPath, ["--check", dir + "/" + file]);
}
for (const file of readdirSync("public", { recursive: true }).filter((x) =>
  x.endsWith(".html"),
)) {
  const html = readFileSync("public/" + file, "utf8");
  for (const [, path] of html.matchAll(/(?:src|href)="(\/[^"#?]*)/g)) {
    if (!existsSync("public" + path) && !existsSync("public" + path + ".html"))
      throw new Error(file + " → " + path);
  }
}
