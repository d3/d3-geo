import assert from "node:assert";
import {it} from "vitest";
import {geoAlbers, geoAlbersUsa, geoPath} from "d3-geo";
import {assertProjectionEqual} from "./asserts.js";

it("albersUsa(point) and albersUsa.invert(point) returns the expected result", () => {
  const albersUsa = geoAlbersUsa();
  assertProjectionEqual(albersUsa, [-122.4194, 37.7749], [107.4, 214.1], 0.1); // San Francisco, CA
  assertProjectionEqual(albersUsa, [ -74.0059, 40.7128], [794.6, 176.5], 0.1); // New York, NY
  assertProjectionEqual(albersUsa, [ -95.9928, 36.1540], [488.8, 298.0], 0.1); // Tulsa, OK
  assertProjectionEqual(albersUsa, [-149.9003, 61.2181], [171.2, 446.9], 0.1); // Anchorage, AK
  assertProjectionEqual(albersUsa, [-157.8583, 21.3069], [298.5, 451.0], 0.1); // Honolulu, HI
  assert.strictEqual(albersUsa([2.3522, 48.8566]), null); // Paris, France
});

it("albersUsa fills the insets with a polygon that covers them", () => {
  const path = geoPath(geoAlbersUsa());
  const ring = [[2, 48], [3, 48], [3, 49], [2, 49], [2, 48]]; // the sphere but a square near Paris
  assert.strictEqual(path({type: "Polygon", coordinates: [ring]}), path({type: "Sphere"}));
  assert.strictEqual(path({type: "Polygon", coordinates: [ring.reverse()]}), null);
});

it("albersUsa draws a polygon in the lower 48 as albers does", () => {
  const polygon = {type: "Polygon", coordinates: [[[-110, 30], [-110, 45], [-95, 45], [-95, 30], [-110, 30]]]};
  const albersUsa = geoAlbersUsa(), albers = geoAlbers();
  const equal = () => assert.strictEqual(geoPath(albersUsa)(polygon), geoPath(albers)(polygon));
  equal();
  albersUsa.scale(2000), albers.scale(2000), equal();
  albersUsa.translate([100, 200]), albers.translate([100, 200]), equal();
  albersUsa.precision(0), albers.precision(0), equal();
});

it("albersUsa does not interleave the pieces of a line that goes from one region to another", () => {
  const path = geoPath(geoAlbersUsa().precision(0));
  const line = [[-158, 21], [-118, 34]]; // Honolulu to Los Angeles
  assert.strictEqual(path({type: "LineString", coordinates: line}), "M-6.85,283.741L153.619,299.656M295.974,456.672L356.95,430.546");
  assert.strictEqual(path({type: "LineString", coordinates: line.reverse()}), "M153.619,299.656L-6.85,283.741M356.95,430.546L295.974,456.672");
});
