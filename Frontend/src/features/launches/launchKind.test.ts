import test from "node:test";
import assert from "node:assert/strict";
import { launchKind } from "./launchKind.ts";

test("launch labels match whole words only", () => {
  const rocket = launchKind("Starlink").icon;
  // "mission" contains "iss"; it used to be labelled as a station flight.
  assert.equal(launchKind("Rideshare Mission").icon, rocket);
  assert.notEqual(launchKind("SpX Crew-12").icon, rocket);
  assert.notEqual(launchKind("Artemis II").icon, rocket);
});
