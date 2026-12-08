import { test } from "node:test";
import assert from "node:assert/strict";
import { moveCentre } from "./mapView.ts";

test("longitude wraps and latitude stops at the poles", () => {
  assert.deepEqual(moveCentre({ x: 170, y: 0 }, 20, 0, 45), { x: -170, y: 0 });
  assert.deepEqual(moveCentre({ x: -170, y: 0 }, -20, 100, 45), { x: 170, y: 45 });
  // The whole height is visible: no vertical movement.
  assert.deepEqual(moveCentre({ x: 0, y: 0 }, 0, -30, 90), { x: 0, y: 0 });
});
