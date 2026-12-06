import assert from "node:assert";
import {it} from "vitest";
import {geoEquirectangular, geoOrthographic, geoPath} from "d3-geo";
import {assertInDelta} from "../asserts.js";

const equirectangular = geoEquirectangular()
    .scale(900 / Math.PI)
    .precision(0);

function testArea(projection, object) {
  return geoPath()
      .projection(projection)
      .area(object);
}

it("geoPath.area(…) of a polygon with no holes", () => {
  assert.strictEqual(testArea(equirectangular, {
    type: "Polygon",
    coordinates: [[[100, 0], [100, 1], [101, 1], [101, 0], [100, 0]]]
  }), 25);
});

it("geoPath.area(…) of a polygon with holes", () => {
  assert.strictEqual(testArea(equirectangular, {
    type: "Polygon",
    coordinates: [[[100, 0], [100, 1], [101, 1], [101, 0], [100, 0]], [[100.2, 0.2], [100.8, 0.2], [100.8, 0.8], [100.2, 0.8], [100.2, 0.2]]]
  }), 16);
});

it("geoPath.area(…) of a sphere", () => {
  assert.strictEqual(testArea(equirectangular, {
    type: "Sphere",
  }), 1620000);
});

it("geoPath.area(…) of a polygon and of its reverse add up to the area of the sphere", () => {
  // The arc from [60, 70] to [0, 70] reaches 72.5°N at 30°E, north of [30, 71]:
  // the ring is clockwise in the longitude–latitude plane and counterclockwise
  // on the sphere. The polygon is the sphere minus a triangle; reversed, it is
  // the triangle.
  const ring = [[0, 70], [30, 71], [60, 70], [0, 70]];
  const polygon = {type: "Polygon", coordinates: [ring]};
  const triangle = {type: "Polygon", coordinates: [ring.slice().reverse()]};
  for (const rotate of [[-30, 0], [-30, -10], [-30, -20], [-30, -60]]) {
    const projection = geoOrthographic().rotate(rotate);
    const sphere = testArea(projection, {type: "Sphere"});
    assert(testArea(projection, triangle) < sphere / 100, `rotate(${rotate})`);
    assertInDelta(testArea(projection, polygon) + testArea(projection, triangle), sphere, 1e-6);
  }
});
