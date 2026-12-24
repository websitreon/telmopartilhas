import assert from "node:assert/strict";
import { season, categories, documents } from "../public/js/season26.js";
assert.equal(season.length, 8);
const finals = season.flatMap((e) => e.finals);
assert.equal(finals.length, 61);
assert.equal(finals.flatMap((f) => f.rows).length, 393);
const maps = finals.flatMap((f) => Object.values(f.docs).flat());
assert.equal(maps.length, 1078);
for (const id of maps) assert.match(documents[id], /^[A-Za-z0-9_/]+\.pdf$/i);
for (const e of season) {
  assert.equal(new Set(e.finals.map((f) => f.cat)).size, e.finals.length);
  for (const f of e.finals) {
    assert.ok(categories[f.cat] && f.docs.Final);
    assert.ok(f.rows.some((r) => r[1] === f.fast));
    assert.match(f.lap, /^\d\d:\d\d\.\d{3} \(\d+\)$/);
    for (const [i, [num, name, t]] of f.rows.entries()) {
      assert.match(num, /^\d{3}$/);
      assert.ok(name.length > 2);
      assert.match(
        t,
        i === 0 ? /^\d\d:\d\d\.\d{3}$/ : /^(?:(?:\d\d:)?\d+\.\d{3})?$/,
      );
    }
  }
}
console.log("Resultados 2026 verificados");
