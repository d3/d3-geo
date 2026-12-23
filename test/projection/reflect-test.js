import assert from "node:assert";
import {it} from "vitest";
import {geoEquirectangular, geoGnomonic, geoMercator, geoPath} from "d3-geo";
import {assertInDelta} from "../asserts.js";
import {assertProjectionEqual} from "./asserts.js";

it("projection.reflectX(…) defaults to false", () => {
  const projection = geoGnomonic().scale(1).translate([0, 0]);
  assert.strictEqual(projection.reflectX(), false);
  assert.strictEqual(projection.reflectY(), false);
  assertProjectionEqual(projection, [0, 0], [0, 0]);
  assertProjectionEqual(projection, [10, 0], [0.17632698070846498, 0]);
  assertProjectionEqual(projection, [0, 10], [0, -0.17632698070846498]);
});

it("projection.reflectX(…) mirrors x after projecting", () => {
  const projection = geoGnomonic().scale(1).translate([0, 0]).reflectX(true);
  assert.strictEqual(projection.reflectX(), true);
  assertProjectionEqual(projection, [0, 0], [0, 0]);
  assertProjectionEqual(projection, [10, 0], [-0.17632698070846498, 0]);
  assertProjectionEqual(projection, [0, 10], [0, -0.17632698070846498]);
  projection.reflectX(false).reflectY(true);
  assert.strictEqual(projection.reflectX(), false);
  assert.strictEqual(projection.reflectY(), true);
  assertProjectionEqual(projection, [0, 0], [0, 0]);
  assertProjectionEqual(projection, [10, 0], [0.17632698070846498, 0]);
  assertProjectionEqual(projection, [0, 10], [0, 0.17632698070846498]);
});

it("projection.reflectX(…) works with projection.angle()", () => {
  const projection = geoMercator().scale(1).translate([10, 20]).reflectX(true).angle(45);
  assert.strictEqual(projection.reflectX(), true);
  assertInDelta(projection.angle(), 45);
  assertProjectionEqual(projection, [0, 0], [10, 20]);
  assertProjectionEqual(projection, [10, 0], [9.87658658, 20.12341341]);
  assertProjectionEqual(projection, [0, 10], [9.87595521, 19.87595521]);
});

const extent = [[0, 0], [960, 500]];
const square = {type: "Polygon", coordinates: [
  [[-10, 10], [10, 10], [10, -10], [-10, -10], [-10, 10]]
]};
const squareWithHole = {type: "Polygon", coordinates: [
  square.coordinates[0],
  [[-5, 5], [-5, -5], [5, -5], [5, 5], [-5, 5]]
]};

it.each([
  [true, false, "M507,277L453,277L453,223L507,223Z"],
  [false, true, "M453,223L507,223L507,277L453,277Z"],
  [true, true, "M507,277L453,277L453,223L507,223Z"]
])("projection.reflectX(%s).reflectY(%s) preserves polygon winding with a clip extent", (x, y, expected) => {
  const projection = geoMercator().clipExtent(extent);
  const path = geoPath(projection).digits(0);
  const area = path.area(square);
  projection.reflectX(x).reflectY(y);
  assertInDelta(path.area(square), area);
  assert.strictEqual(path(square), expected);
});

it("projection.reflectX(true) reverses each ring independently without clipping", () => {
  const projection = geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).reflectX(true);
  const path = geoPath(projection);
  assert.strictEqual(path(squareWithHole), "M10,10L-10,10L-10,-10L10,-10ZM-5,-5L-5,5L5,5L5,-5Z");
  assertInDelta(path.area(squareWithHole), 300);
});

it("projection.reflectX(true) subtracts a hole when the exterior encloses the clip extent", () => {
  const projection = geoMercator().clipExtent([[460, 230], [500, 270]]);
  const path = geoPath(projection).digits(0);
  const area = path.area(squareWithHole);
  projection.reflectX(true);
  assertInDelta(path.area(squareWithHole), area);
  assert.strictEqual(path(squareWithHole), "M460,230L500,230L500,270L460,270ZM467,237L467,263L493,263L493,237Z");
});

it("projection.reflectX(true) preserves the winding of a partially clipped polygon", () => {
  const projection = geoMercator().reflectX(true).clipExtent([[0, 0], [480, 250]]);
  const path = geoPath(projection).digits(0);
  assertInDelta(path.area(square), geoPath(geoMercator()).area(square) / 4);
  assert.strictEqual(path(square), "M453,250L453,223L480,223L480,250Z");
});

it("projection.reflectX(true) preserves line order after a polygon", () => {
  const projection = geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).precision(0).reflectX(true);
  const path = geoPath(projection);
  assert.strictEqual(path(square), "M10,10L-10,10L-10,-10L10,-10Z");
  assert.strictEqual(path({type: "LineString", coordinates: [[1, 2], [3, 4], [5, 6]]}), "M-1,-2L-3,-4L-5,-6");
});

it("projection.reflectX(true) clips the sphere to the full extent", () => {
  const path = geoPath(geoMercator().reflectX(true).clipExtent(extent));
  const sphere = {type: "Sphere"};
  assertInDelta(path.area(sphere), 960 * 500);
  assert.strictEqual(path(sphere), "M0,0L960,0L960,500L0,500Z");
});

it("projection.reflectX(true) handles empty and degenerate rings", () => {
  const path = geoPath(geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).reflectX(true));
  assert.strictEqual(path({type: "Polygon", coordinates: [[]]}), null);
  assert.strictEqual(path({type: "Polygon", coordinates: [[[1, 2], [1, 2]]]}), "M-1,-2Z");
});
