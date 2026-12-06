import assert from "node:assert";
import {it} from "vitest";
import {geoCircle} from "d3-geo";
import contains from "../src/polygonContains.js";

function polygonContains(polygon, point) {
  return contains(polygon.map(ringRadians), pointRadians(point));
}

it("geoPolygonContains(empty, point) returns false", () => {
  assert.strictEqual(polygonContains([], [0, 0]), 0);
});

it("geoPolygonContains(simple, point) returns the expected value", () => {
  const polygon = [[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]];
  assert.strictEqual(polygonContains(polygon, [0.1, 2]), 0);
  assert.strictEqual(polygonContains(polygon, [0.1, 0.1]), 1);
});

it("geoPolygonContains(polygon, point) returns the expected value for small, large, shifted and holed polygons", () => {
  const small = [[[10, 10], [10, 20], [20, 20], [20, 10], [10, 10]]];
  const large = small.map((ring) => ring.slice().reverse());
  const shifted = small.map((ring) => ring.map(([x, y]) => [x + 360, y]));
  const holed = [small[0], [[12, 12], [18, 12], [18, 18], [12, 18], [12, 12]]];
  for (const point of [[0, 15], [25, 15], [15, 5], [15, 25], [100, -40], [-170, 0], [5, -89], [-180, 15]]) {
    assert.strictEqual(polygonContains(small, point), 0, `small ${point}`);
    assert.strictEqual(polygonContains(large, point), 1, `large ${point}`);
    assert.strictEqual(polygonContains(shifted, point), 0, `shifted ${point}`);
    assert.strictEqual(polygonContains(holed, point), 0, `holed ${point}`);
  }
  assert.strictEqual(polygonContains(small, [15, 15]), 1);
  assert.strictEqual(polygonContains(large, [15, 15]), 0);
  assert.strictEqual(polygonContains(shifted, [15, 15]), 1);
  assert.strictEqual(polygonContains(holed, [15, 15]), 0);
  assert.strictEqual(polygonContains(holed, [11, 15]), 1);
});

it("geoPolygonContains(polygon, point, radians) takes degrees and closed rings, and returns the same value as for radians and open rings", () => {
  const radians = Math.PI / 180;
  const square = [[10, 10], [10, 20], [20, 20], [20, 10], [10, 10]];
  const triangle = [[0, 0], [5, 10], [10, 0], [0, 0]];
  for (const [ring, inside] of [[square, [15, 15]], [triangle, [5, 5]]]) {
    for (const shift of [-720, -360, 0, 360, 720]) {
      const closed = [ring.map(([x, y]) => [x + shift, y])];
      const open = closed.map((ring) => ring.slice(0, -1).map(([x, y]) => [x * radians, y * radians]));
      for (const turn of [-360, 0, 360]) {
        assert.strictEqual(contains(closed, [inside[0] + turn, inside[1]], radians), 1);
        assert.strictEqual(contains(closed, [100 + turn, -40], radians), 0);
        // On a vertex the value depends on rounding: both must compute the same numbers for the edges that cross.
        for (const [x, y] of ring.slice(1)) {
          assert.strictEqual(contains(closed, [x + turn, y], radians), contains(open, [(x + turn) * radians, y * radians]), `${JSON.stringify(closed)} ${[x + turn, y]}`);
        }
      }
    }
  }
});

// The edges of a ring are great arcs, which bend towards the nearest pole: the
// arc from [60, 70] to [0, 70] reaches 72.5°N at 30°E. With its third vertex
// between that arc and the straight line of the longitude–latitude plane (70°N),
// a triangle is clockwise in the plane and counterclockwise on the sphere. The
// orientation on the sphere decides: the polygon is the sphere minus the triangle.
it("geoPolygonContains(triangle, point) follows the orientation on the sphere, not in the plane", () => {
  const north = [[[0, 70], [30, 73], [60, 70], [0, 70]]]; // north of the arc: clockwise in both
  assert.strictEqual(polygonContains(north, [30, 72.8]), 1);
  assert.strictEqual(polygonContains(north, [30, 71.5]), 0);
  assert.strictEqual(polygonContains(north, [0, 0]), 0);
  const between = [[[0, 70], [30, 71], [60, 70], [0, 70]]]; // clockwise in the plane only
  assert.strictEqual(polygonContains(between, [30, 71.5]), 0);
  assert.strictEqual(polygonContains(between, [30, 70.5]), 1);
  assert.strictEqual(polygonContains(between, [0, 0]), 1);
  const south = [[[0, 70], [30, 69], [60, 70], [0, 70]]]; // south of the line: counterclockwise in both
  assert.strictEqual(polygonContains(south, [30, 71.5]), 0);
  assert.strictEqual(polygonContains(south, [30, 69.5]), 0);
  assert.strictEqual(polygonContains(south, [0, 0]), 1);
});

it("geoPolygonContains(sliver, point) follows the orientation on the sphere, not in the plane", () => {
  // The arc from [1, 45] to [0, 45] reaches 45.00109°N at 0.5°E.
  const sliver = [[[0, 45], [0.5, 45.0005], [1, 45], [0, 45]]];
  assert.strictEqual(polygonContains(sliver, [0.5, 45.0008]), 0);
  assert.strictEqual(polygonContains(sliver, [0.5, 45.0002]), 1);
  assert.strictEqual(polygonContains(sliver, [0, 0]), 1);
  // The arc from [0, -70] to [60, -70] reaches 72.5°S at 30°E.
  const southern = [[[0, -70], [60, -70], [30, -71], [0, -70]]];
  assert.strictEqual(polygonContains(southern, [30, -71.5]), 0);
  assert.strictEqual(polygonContains(southern, [30, -70.5]), 1);
  assert.strictEqual(polygonContains(southern, [0, 0]), 1);
  // Reversed, the sliver is counterclockwise in the plane and clockwise on the sphere.
  const reversed = sliver.map((ring) => ring.slice().reverse());
  assert.strictEqual(polygonContains(reversed, [0.5, 45.0008]), 1);
  assert.strictEqual(polygonContains(reversed, [0.5, 45.0002]), 0);
  assert.strictEqual(polygonContains(reversed, [0, 0]), 0);
});

it("geoPolygonContains(smallCircle, point) returns the expected value", () => {
  const polygon = geoCircle().radius(60)().coordinates;
  assert.strictEqual(polygonContains(polygon, [-180, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [1, 1]), 1);
});

it("geoPolygonContains wraps longitudes", () => {
  const polygon = geoCircle().center([300, 0])().coordinates;
  assert.strictEqual(polygonContains(polygon, [300, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [-60, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [-420, 0]), 1);
});

it("geoPolygonContains(southPole, point) returns the expected value", () => {
  const polygon = [[[-60, -80], [60, -80], [180, -80], [-60, -80]]];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, -85]), 1);
  assert.strictEqual(polygonContains(polygon, [0, -90]), 1);
});

it("geoPolygonContains(northPole, point) returns the expected value", () => {
  const polygon = [[[60, 80], [-60, 80], [-180, 80], [60, 80]]];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 85]), 1);
  assert.strictEqual(polygonContains(polygon, [0, 90]), 1);
  assert.strictEqual(polygonContains(polygon, [-100, 90]), 1);
  assert.strictEqual(polygonContains(polygon, [0, -90]), 0);
});

it("geoPolygonContains(touchingPole, Pole) returns true (issue #105)", () => {
  const polygon = [[[0, -30], [120, -30], [0, -90], [0, -30]]];
  assert.strictEqual(polygonContains(polygon, [0, -90]), 0);
  assert.strictEqual(polygonContains(polygon, [-60, -90]), 0);
  assert.strictEqual(polygonContains(polygon, [60, -90]), 0);
  const polygon2 = [[[0, 30], [-120, 30], [0, 90], [0, 30]]];
  assert.strictEqual(polygonContains(polygon2, [0, 90]), 0);
  assert.strictEqual(polygonContains(polygon2, [-60, 90]), 0);
  assert.strictEqual(polygonContains(polygon2, [60, 90]), 0);
});

it("geoPolygonContains(polarCap, pole) returns the expected value when an edge runs along the pole", () => {
  // The start point of antimeridian clipping, on a cap closed through the pole.
  const cap = [[-180, -90], [-180, -80], [-90, -80], [0, -80], [90, -80], [180, -80], [180, -90], [-180, -90]];
  assert.strictEqual(polygonContains([cap], [-180, -90]), 1);
  assert.strictEqual(polygonContains([cap.slice().reverse()], [-180, -90]), 0);
});

it("geoPolygonContains(southHemispherePoly) returns the expected value", () => {
  const polygon = [[[0, 0], [10, -40], [-10, -40], [0, 0]]];
  assert.strictEqual(polygonContains(polygon, [0,-40.2]), 1);
  assert.strictEqual(polygonContains(polygon, [0,-40.5]), 0);
});

it("geoPolygonContains(largeNearOrigin, point) returns the expected value", () => {
  const polygon = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]];
  assert.strictEqual(polygonContains(polygon, [0.1, 0.1]), 0);
  assert.strictEqual(polygonContains(polygon, [2, 0.1]), 1);
});

it("geoPolygonContains(largeNearSouthPole, point) returns the expected value", () => {
  const polygon = [[[-60, 80], [60, 80], [180, 80], [-60, 80]]];
  assert.strictEqual(polygonContains(polygon, [0, 85]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
});

it("geoPolygonContains(largeNearNorthPole, point) returns the expected value", () => {
  const polygon = [[[60, -80], [-60, -80], [-180, -80], [60, -80]]];
  assert.strictEqual(polygonContains(polygon, [0, -85]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
});

it("geoPolygonContains(largeCircle, point) returns the expected value", () => {
  const polygon = geoCircle().radius(120)().coordinates;
  assert.strictEqual(polygonContains(polygon, [-180, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [-90, 0]), 1);
});

it("geoPolygonContains(largeNarrowStripHole, point) returns the expected value", () => {
  const polygon = [[[-170, -1], [0, -1], [170, -1], [170, 1], [0, 1], [-170, 1], [-170, -1]]];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 20]), 1);
});

it("geoPolygonContains(largeNarrowEquatorialHole, point) returns the expected value", () => {
  const circle = geoCircle().center([0, -90]),
      ring0 = circle.radius(90 - 0.01)().coordinates[0],
      ring1 = circle.radius(90 + 0.01)().coordinates[0].reverse(),
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, -90]), 1);
});

it("geoPolygonContains(largeNarrowEquatorialStrip, point) returns the expected value", () => {
  const circle = geoCircle().center([0, -90]),
      ring0 = circle.radius(90 + 0.01)().coordinates[0],
      ring1 = circle.radius(90 - 0.01)().coordinates[0].reverse(),
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, -90]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
});

it("geoPolygonContains(ringNearOrigin, point) returns the expected value", () => {
  const ring0 = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]],
      ring1 = [[0.4, 0.4], [0.6, 0.4], [0.6, 0.6], [0.4, 0.6], [0.4, 0.4]],
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0.5, 0.5]), 0);
  assert.strictEqual(polygonContains(polygon, [0.1, 0.5]), 1);
});

it("geoPolygonContains(ringEquatorial, point) returns the expected value", () => {
  const ring0 = [[0, -10], [-120, -10], [120, -10], [0, -10]],
      ring1 = [[0, 10], [120, 10], [-120, 10], [0, 10]],
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, 20]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
});

it("geoPolygonContains(ringExcludingBothPoles, point) returns the expected value", () => {
  const ring0 = [[10, 10], [-10, 10], [-10, -10], [10, -10], [10, 10]].reverse(),
      ring1 = [[170, 10], [170, -10], [-170, -10], [-170, 10], [170, 10]].reverse(),
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, 90]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
});

it("geoPolygonContains(ringContainingBothPoles, point) returns the expected value", () => {
  const ring0 = [[10, 10], [-10, 10], [-10, -10], [10, -10], [10, 10]],
      ring1 = [[170, 10], [170, -10], [-170, -10], [-170, 10], [170, 10]],
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 20]), 1);
});

it("geoPolygonContains(ringContainingSouthPole, point) returns the expected value", () => {
  const ring0 = [[10, 10], [-10, 10], [-10, -10], [10, -10], [10, 10]],
      ring1 = [[0, 80], [120, 80], [-120, 80], [0, 80]],
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, 90]), 0);
  assert.strictEqual(polygonContains(polygon, [0, -90]), 1);
});

it("geoPolygonContains(ringContainingNorthPole, point) returns the expected value", () => {
  const ring0 = [[10, 10], [-10, 10], [-10, -10], [10, -10], [10, 10]].reverse(),
      ring1 = [[0, 80], [120, 80], [-120, 80], [0, 80]].reverse(),
      polygon = [ring0, ring1];
  assert.strictEqual(polygonContains(polygon, [0, -90]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 90]), 1);
});

it("geoPolygonContains(selfIntersectingNearOrigin, point) returns the expected value", () => {
  const polygon = [[[0, 0], [1, 0], [1, 3], [3, 3], [3, 1], [0, 1], [0, 0]]];
  assert.strictEqual(polygonContains(polygon, [15, 0.5]), 0);
  assert.strictEqual(polygonContains(polygon, [12, 2]), 0);
  assert.strictEqual(polygonContains(polygon, [0.5, 0.5]), 1);
  assert.strictEqual(polygonContains(polygon, [2, 2]), 1);
});

it("geoPolygonContains(selfIntersecting, point) returns the expected value for loops of different sizes", () => {
  // A small clockwise loop, west of a large counterclockwise loop.
  const bowtie = [[[0, -1], [0, 1], [30, -15], [30, 15], [0, -1]]];
  assert.strictEqual(polygonContains(bowtie, [0.5, 0]), 0);
  assert.strictEqual(polygonContains(bowtie, [20, 0]), 0);
  assert.strictEqual(polygonContains(bowtie, [-100, 0]), 1);
  assert.strictEqual(polygonContains(bowtie, [20, 40]), 1);
  // Simple in the plane; on the sphere, the arc from [60, 70] to [0, 70]
  // reaches 72.5°N and crosses the first and the last of the arcs along 71°N.
  const thin = [[[0, 70], [0, 71], [20, 71], [40, 71], [60, 71], [60, 70], [0, 70]]];
  assert.strictEqual(polygonContains(thin, [1, 70.6]), 0);
  assert.strictEqual(polygonContains(thin, [30, 71.8]), 0);
  assert.strictEqual(polygonContains(thin, [30, 70]), 1);
  assert.strictEqual(polygonContains(thin, [0, 0]), 1);
  // Two counterclockwise lobes that touch at their westernmost vertex.
  const lobes = [[[0, 0], [10, 2], [10, 8], [0, 0], [10, -8], [10, -2], [0, 0]]];
  assert.strictEqual(polygonContains(lobes, [8, 4]), 0);
  assert.strictEqual(polygonContains(lobes, [8, -4]), 0);
  assert.strictEqual(polygonContains(lobes, [7, 0]), 1);
  assert.strictEqual(polygonContains(lobes, [-100, 0]), 1);
  // Reversed, the three rings contain the other points.
  for (const polygon of [bowtie, thin, lobes]) {
    const reversed = polygon.map((ring) => ring.slice().reverse());
    assert.strictEqual(polygonContains(reversed, [-100, 0]), 0);
    assert.strictEqual(polygonContains(reversed, [20, 40]), 0);
  }
  assert.strictEqual(polygonContains(bowtie.map((ring) => ring.slice().reverse()), [20, 0]), 1);
  assert.strictEqual(polygonContains(thin.map((ring) => ring.slice().reverse()), [30, 71.8]), 1);
  assert.strictEqual(polygonContains(lobes.map((ring) => ring.slice().reverse()), [8, 4]), 1);
});

it("geoPolygonContains(selfIntersectingNearSouthPole, point) returns the expected value", () => {
  const polygon = [[[-10, -80], [120, -80], [-120, -80], [10, -85], [10, -75], [-10, -75], [-10, -80]]];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, -76]), 1);
  assert.strictEqual(polygonContains(polygon, [0, -89]), 1);
});

it("geoPolygonContains(selfIntersectingNearNorthPole, point) returns the expected value", () => {
  const polygon = [[[-10, 80], [-10, 75], [10, 75], [10, 85], [-120, 80], [120, 80], [-10, 80]]];
  assert.strictEqual(polygonContains(polygon, [0, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 76]), 1);
  assert.strictEqual(polygonContains(polygon, [0, 89]), 1);
});

it("geoPolygonContains(hemisphereTouchingTheSouthPole, point) returns the expected value", () => {
  const polygon = geoCircle().radius(90)().coordinates;
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
});

it("geoPolygonContains(triangleTouchingTheSouthPole, point) returns the expected value", () => {
  const polygon = [[[180, -90], [-45, 0], [45, 0], [180, -90]]];
  assert.strictEqual(polygonContains(polygon, [-46, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 1]), 0);
  assert.strictEqual(polygonContains(polygon, [-90, -80]), 0);
  assert.strictEqual(polygonContains(polygon, [-44, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [0, -30]), 1);
  assert.strictEqual(polygonContains(polygon, [30, -80]), 1);
});

it("geoPolygonContains(triangleTouchingTheSouthPole2, point) returns the expected value", () => {
  const polygon = [[[-45, 0], [45, 0], [180, -90], [-45, 0]]];
  assert.strictEqual(polygonContains(polygon, [-46, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 1]), 0);
  assert.strictEqual(polygonContains(polygon, [-90, -80]), 0);
  assert.strictEqual(polygonContains(polygon, [-44, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [0, -30]), 1);
  assert.strictEqual(polygonContains(polygon, [30, -80]), 1);
});

it("geoPolygonContains(triangleTouchingTheSouthPole3, point) returns the expected value", () => {
  const polygon = [[[180, -90], [-135, 0], [135, 0], [180, -90]]];
  assert.strictEqual(polygonContains(polygon, [180, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [150, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [180, -30]), 0);
  assert.strictEqual(polygonContains(polygon, [150, -80]), 0);
  assert.strictEqual(polygonContains(polygon, [0, 0]), 1);
  assert.strictEqual(polygonContains(polygon, [180, 1]), 1);
  assert.strictEqual(polygonContains(polygon, [-90, -80]), 1);
});

it("geoPolygonContains(triangleTouchingTheNorthPole, point) returns the expected value", () => {
  const polygon = [[[180, 90], [45, 0], [-45, 0], [180, 90]]];
  assert.strictEqual(polygonContains(polygon, [-90, 0]), 0);
  assert.strictEqual(polygonContains(polygon, [0, -1]), 0);
  assert.strictEqual(polygonContains(polygon, [0, -80]), 0);
  assert.strictEqual(polygonContains(polygon, [-90, 1]), 0);
  assert.strictEqual(polygonContains(polygon, [-90, 80]), 0);
  assert.strictEqual(polygonContains(polygon, [-44, 10]), 1);
  assert.strictEqual(polygonContains(polygon, [0, 10]), 1);
  assert.strictEqual(polygonContains(polygon, [30, 80]), 1);
});

function ringRadians(ring) {
  return ring = ring.map(pointRadians), ring.pop(), ring;
}

function pointRadians(point) {
  return [point[0] * Math.PI / 180, point[1] * Math.PI / 180];
}
