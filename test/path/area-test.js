import assert from "node:assert";
import {it} from "vitest";
import {geoEquirectangular, geoOrthographic, geoPath} from "d3-geo";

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

it("geoPath.area(…) of a ring that is counterclockwise on the sphere does not depend on the rotation", () => {
  // Clockwise in the longitude–latitude plane, counterclockwise on the sphere:
  // the polygon is the sphere minus a triangle.
  const polygon = {type: "Polygon", coordinates: [[[0, 70], [30, 71], [60, 70], [0, 70]]]};
  for (const rotate of [[-30, 0], [-30, -10], [-30, -20], [-30, -60]]) {
    const projection = geoOrthographic().rotate(rotate);
    assert(testArea(projection, polygon) > 0.99 * testArea(projection, {type: "Sphere"}), `rotate(${rotate})`);
  }
});
