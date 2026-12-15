import assert from "node:assert";
import {it} from "vitest";
import {geoClipRectangle, geoStream} from "d3-geo";

it("geoClipRectangle counts the closing edge and resets winding for each polygon", () => {
  const outer = [[20, 20], [-10, 20], [-10, -10], [20, -10], [20, 20]];
  const hole = [[-5, -5], [-5, 15], [15, 15], [15, -5], [-5, -5]];
  const points = [];
  const clip = geoClipRectangle(0, 0, 10, 10)({
    polygonStart() {},
    lineStart() {},
    point(x, y) { points.push([x, y]); },
    lineEnd() {},
    polygonEnd() {}
  });
  geoStream({type: "Polygon", coordinates: [outer]}, clip);
  assert.deepStrictEqual(points, [[0, 0], [10, 0], [10, 10], [0, 10]]);
  points.length = 0;
  geoStream({type: "Polygon", coordinates: [outer, hole]}, clip);
  assert.deepStrictEqual(points, []);
});
