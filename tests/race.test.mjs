import { test } from "node:test";
import assert from "node:assert/strict";
import { rank } from "../src/race.ts";
const a = {
  category: "RX",
  laps: 2,
  total: 90000,
  best: 44000,
  penalty: 0,
  deduction: 0,
  state: "OK",
  place: 1,
};
const b = { ...a, total: 91000, best: 43000, place: 2 };
test("Voltas, diferenças, empate e penalização", () => {
  const r = rank(
    [b, a, { ...a, laps: 1, total: 44000 }],
    "laps_time",
    [25, 18],
  );
  assert.equal(r[0].points, 25);
  assert.equal(r[1].interval, 1000);
  assert.equal(r[2].gap, "+1 V");
  assert.equal(rank([{ ...a, penalty: 2000 }, b], "laps_time")[0].place, 2);
  assert.equal(rank([a, a], "laps_time")[1].position, 1);
  assert.equal(
    rank([a, { ...b, total: a.total }], "laps_time", [], "grid")[0].place,
    1,
  );
});
test("Melhor volta, classes, DNS, DNF e DSQ", () => {
  const r = rank(
    [
      a,
      b,
      { ...b, category: "Junior" },
      ...["DNS", "DSQ", "DNF"].map((state) => ({ ...a, state, best: 38000 })),
    ],
    "best_lap",
    [10, 6],
  );
  assert.deepEqual(
    r.map((x) => x.points),
    [10, 10, 6, 0, 0, 0],
  );
  assert.equal(r.at(-1).state, "DSQ");
});
