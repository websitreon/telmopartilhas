import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../public/js/championship.js";
const row = {
  driver_id: "x",
  event_id: "e1",
  category: "RX",
  season_id: "s1",
  name: "A",
  points: 10,
  wins: 1,
  best: 45000,
};
const rows = [
  row,
  { ...row, driver_id: "y", name: "B" },
  { ...row, category: "Júnior", points: 2, wins: 0, best: null },
  { ...row, season_id: "s2" },
  { ...row, season_id: null },
];
test("Desempates, épocas e categorias", () => {
  assert.deepEqual(
    classify(rows, "s1", "", "RX").map((r) => r.place),
    [1, 1],
  );
  assert.equal(classify(rows, "s1")[0].points, 12);
  assert.equal(classify(rows, "s1")[0].starts, 1);
  assert.equal(classify(rows, "s1", "e1", "Júnior")[0].best, null);
  assert.equal(classify(rows, "")[0].points, 10);
  assert.equal(classify(rows, "s2", "e2").length, 0);
});
