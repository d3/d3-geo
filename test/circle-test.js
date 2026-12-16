import assert from "node:assert";
import {it} from "vitest";
import {range} from "d3-array";
import {geoCircle} from "d3-geo";
import {assertInDelta} from "./asserts.js";

it("circle generates a Polygon", () => {
  const o = geoCircle()();
  assert.strictEqual(o.type, "Polygon");
  assertInDelta(o.coordinates, [[[-78.69007,-90],[-90,-88],[-90,-86],[-90,-84],[-90,-82],[-90,-80],[-90,-78],[-90,-76],[-90,-74],[-90,-72],[-90,-70],[-90,-68],[-90,-66],[-90,-64],[-90,-62],[-90,-60],[-90,-58],[-90,-56],[-90,-54],[-90,-52],[-90,-50],[-90,-48],[-90,-46],[-90,-44],[-90,-42],[-90,-40],[-90,-38],[-90,-36],[-90,-34],[-90,-32],[-90,-30],[-90,-28],[-90,-26],[-90,-24],[-90,-22],[-90,-20],[-90,-18],[-90,-16],[-90,-14],[-90,-12],[-90,-10],[-90,-8],[-90,-6],[-90,-4],[-90,-2],[-90,0],[-90,2],[-90,4],[-90,6],[-90,8],[-90,10],[-90,12],[-90,14],[-90,16],[-90,18],[-90,20],[-90,22],[-90,24],[-90,26],[-90,28],[-90,30],[-90,32],[-90,34],[-90,36],[-90,38],[-90,40],[-90,42],[-90,44],[-90,46],[-90,48],[-90,50],[-90,52],[-90,54],[-90,56],[-90,58],[-90,60],[-90,62],[-90,64],[-90,66],[-90,68],[-90,70],[-90,72],[-90,74],[-90,76],[-90,78],[-90,80],[-90,82],[-90,84],[-90,86],[-90,88],[-89.900735,90],[90,88],[90,86],[90,84],[90,82],[90,80],[90,78],[90,76],[90,74],[90,72],[90,70],[90,68],[90,66],[90,64],[90,62],[90,60],[90,58],[90,56],[90,54],[90,52],[90,50],[90,48],[90,46],[90,44],[90,42],[90,40],[90,38],[90,36],[90,34],[90,32],[90,30],[90,28],[90,26],[90,24],[90,22],[90,20],[90,18],[90,16],[90,14],[90,12],[90,10],[90,8],[90,6],[90,4],[90,2],[90,0],[90,-2],[90,-4],[90,-6],[90,-8],[90,-10],[90,-12],[90,-14],[90,-16],[90,-18],[90,-20],[90,-22],[90,-24],[90,-26],[90,-28],[90,-30],[90,-32],[90,-34],[90,-36],[90,-38],[90,-40],[90,-42],[90,-44],[90,-46],[90,-48],[90,-50],[90,-52],[90,-54],[90,-56],[90,-58],[90,-60],[90,-62],[90,-64],[90,-66],[90,-68],[90,-70],[90,-72],[90,-74],[90,-76],[90,-78],[90,-80],[90,-82],[90,-84],[90,-86],[90,-88],[-78.69007,-90]]], 1e-5);
});

it("circle.center([0, 90])", () => {
  const o = geoCircle().center([0, 90])();
  assert.strictEqual(o.type, "Polygon");
  assertInDelta(o.coordinates, [range(360, -1, -2).map(function(x) { return [x >= 180 ? x - 360 : x, 0]; })], 1e-6);
});

it("circle.center([45, 45])", () => {
  const o = geoCircle().center([45, 45]).radius(0)();
  assert.strictEqual(o.type, "Polygon");
  assertInDelta(o.coordinates[0][0], [45, 45], 1e-6);
});

it("circle: the closing point is a copy of the first point", () => {
  const [ring] = geoCircle().center([-74.006, 40.7128]).radius(8.993216059187306)().coordinates;
  assert.deepStrictEqual(ring[0], ring[ring.length - 1]);
  assert.notStrictEqual(ring[0], ring[ring.length - 1]);
});

it("circle keeps every sample before the closing point", () => {
  const circle = geoCircle().center([0, 90]);
  const [ring] = circle.precision(70)().coordinates;
  assertInDelta(ring, [[0, 0], [-70, 0], [-140, 0], [150, 0], [80, 0], [10, 0], [0, 0]], 1e-6);
  assert.deepStrictEqual(ring[ring.length - 1], ring[0]);
});

it("circle replaces a sample beyond the closing point", () => {
  const [ring] = geoCircle().center([0, 90]).precision(100)().coordinates;
  assertInDelta(ring, [[0, 0], [-100, 0], [160, 0], [60, 0], [0, 0]], 1e-6);
});

it("circle.precision(0) produces an empty ring", () => {
  assert.deepStrictEqual(geoCircle().precision(0)(), {type: "Polygon", coordinates: [[]]});
});
