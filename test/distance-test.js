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

it("geoDistance returns zero for equivalent pole and antimeridian coordinates", () => {
  assert.strictEqual(geoDistance([-180, 40], [180, 40]), 0);
  assert.strictEqual(geoDistance([180, 40], [-180, 40]), 0);
  assert.strictEqual(geoDistance([0, 90], [135, 90]), 0);
  assert.strictEqual(geoDistance([-80, -90], [24, -90]), 0);
  assert(geoDistance([0, 90], [0, -90]) > 3);
  assert(Number.isNaN(geoDistance([0, 90], [NaN, 90])));
  assert(Number.isNaN(geoDistance([-180, Infinity], [180, Infinity])));
  assert(geoDistance([-180, 40], [179.99999999999997, 40]) > 0);
});
