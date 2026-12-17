import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate, obstruction } from "../src/data.js";
const rows = validate(JSON.parse(readFileSync("fixtures/plan.json")));
const revised = validate(JSON.parse(readFileSync("fixtures/revision.json")));
test("Same height, revised footprint, sightline restored", () => {
  assert.equal(obstruction(rows.filter((r) => r.status === "Built")), null);
  assert.equal(obstruction(rows).id, "AP-20");
  assert.equal(obstruction(revised), null);
  const copy = structuredClone(rows);
  copy[19].east_m += 24;
  assert.deepEqual(copy, revised);
});
test("Drop, duplicate, bad value, coordinate sign loss", () => {
  for (const bad of [
    rows.slice(1),
    [rows[1], ...rows.slice(1)],
    rows.map((r) => ({ ...r, height_m: null })),
    rows.map((r) => ({ ...r, east_m: Math.abs(r.east_m) })),
  ])
    assert.throws(() => validate(bad));
});
test("Low and beyond the target boxes cannot block it", () => {
  for (const adjust of [{ height_m: 20 }, { north_m: 1100, east_m: 96 }])
    assert.equal(obstruction([{ ...rows[19], ...adjust }]), null);
});
