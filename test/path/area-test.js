import assert from "node:assert";
import {it} from "vitest";
import {geoEquirectangular, geoPath} from "d3-geo";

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

it("path.area preserves small rings and holes at large projected coordinates", () => {
  const x = 1e7, y = 5e6, s = 1 / 16;
  const outer = [[x, y], [x + 4*s, y], [x + 4*s, y + 4*s], [x, y + 4*s], [x, y]];
  const hole = [[x+s, y+s], [x+s, y+2*s], [x+2*s, y+2*s], [x+2*s, y+s], [x+s, y+s]];
  assert.strictEqual(geoPath().area({type: "Polygon", coordinates: [outer, hole]}), 15 * s * s);
});
