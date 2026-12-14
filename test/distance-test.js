import assert from "node:assert";
import {it} from "vitest";
import {geoDistance} from "d3-geo";
import {assertInDelta} from "./asserts.js";

it("geoDistance(a, b) computes the great-arc distance in radians between the two points a and b", () => {
  assert.strictEqual(geoDistance([0, 0], [0, 0]), 0);
  assertInDelta(geoDistance([118 + 24 / 60, 33 + 57 / 60], [73 + 47 / 60, 40 + 38 / 60]), 3973 / 6371, 0.5);
});

it("geoDistance(a, b) correctly computes small distances", () => {
  assert(geoDistance([0, 0], [0, 1e-12]) > 0);
});

it("geoDistance(a, b) returns zero for equivalent coordinates", () => {
  assert.strictEqual(geoDistance([-180, 40], [180, 40]), 0);
  assert.strictEqual(geoDistance([190, 40], [-170, 40]), 0);
  assert.strictEqual(geoDistance([0, 0], [720, 0]), 0);
  assert.strictEqual(geoDistance([0, 90], [135, 90]), 0);
  assert.strictEqual(geoDistance([-80, -90], [24, -90]), 0);
  assert.strictEqual(geoDistance([0, 90], [0, -90]), Math.PI);
});

it("geoDistance(a, b) returns NaN for invalid coordinates", () => {
  assert(Number.isNaN(geoDistance([0, 90], [NaN, 90])));
  assert(Number.isNaN(geoDistance([-180, Infinity], [180, Infinity])));
});

it("geoDistance(a, b) is accurate near the poles", () => {
  const phi = 89.9999999;
  assertInDelta(geoDistance([0, phi], [180, phi]), 2 * (90 - phi) * Math.PI / 180, 1e-20);
});
