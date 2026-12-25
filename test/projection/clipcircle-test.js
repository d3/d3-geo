import assert from "node:assert";
import {it} from "vitest";
import {geoAzimuthalEqualArea, geoEquirectangular, geoPath, geoStereographic} from "d3-geo";
import {assertPathEqual} from "../asserts.js";

it("projection.clipAngle() keeps the part of a line between two intersections", () => {
  const path = geoPath(geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).precision(0).clipAngle(30));
  assertPathEqual(path({type: "LineString", coordinates: [[-60, 0], [60, 0]]}), "M-30,0L30,0");
  assertPathEqual(path({type: "LineString", coordinates: [[0, -60], [0, 60]]}), "M0,30L0,-30");
});

it("projection.clipAngle() splits a line around the excluded cap", () => {
  const path = geoPath(geoEquirectangular().scale(180 / Math.PI).translate([0, 0]).precision(0).clipAngle(150));
  assertPathEqual(path({type: "LineString", coordinates: [[120, 0], [-120, 0]]}), "M120,0L150,0M-150,0L-120,0");
});

it("clipAngle accepts a line that is tangent to the clip circle", () => {
  const path = geoPath(geoStereographic().rotate([60, -38, 20]).precision(0)); // the equator is 142° from the center
  assert.strictEqual(path({type: "LineString", coordinates: [[117.5, 0], [120, 0], [122.5, 0]]}).includes("NaN"), false);
});

it("clipAngle accepts a line that is tangent to the clip circle, without roll", () => {
  const path = geoPath(geoStereographic().clipAngle(155).rotate([60, -25]).precision(0)); // the equator is 155° from the center
  assert.strictEqual(path({type: "LineString", coordinates: [[117.5, 0], [120, 0], [122.5, 0]]}).includes("NaN"), false);
});

it("projection.clipAngle() deals with degenerate polygons", () => {
  // https://observablehq.com/d/495020ca139c39bd
  const polygon = {
    type: "Polygon",
    coordinates: [ [[-120, -30],[0, -30],[0, -90],[0, -30],[120, -30],[-120, -30]] ]
  };
  const projection = geoAzimuthalEqualArea().translate([0.5, 0.5]).rotate([0, -90, 0]).clipAngle(170);
  assert.strictEqual(geoPath(projection)(polygon).replace(/\.\d+/g,""), 'M0,249L0,238L0,216L21,219L45,219L71,215L98,207L127,193L141,184L155,173L168,161L181,148L192,133L202,117L211,100L218,83L224,65L228,48L230,30L231,13L229,-17L222,-45L212,-70L200,-90L187,-107L179,-127L167,-147L151,-168L130,-188L104,-206L89,-213L73,-220L55,-225L37,-229L19,-232L0,-233L-18,-232L-36,-229L-54,-225L-72,-220L-88,-213L-103,-206L-129,-188L-150,-168L-166,-147L-178,-127L-186,-107L-186,-107L-199,-90L-211,-70L-221,-45L-228,-17L-230,13L-229,30L-227,48L-223,65L-217,83L-210,100L-201,117L-191,133L-180,148L-167,161L-154,173L-140,184L-126,193L-97,207L-70,215L-44,219L-20,219L0,216L0,238L0,249L0,249L-8,248L-16,248L-25,247L-34,246L-42,245L-51,243L-59,241L-68,239L-76,236L-84,234L-92,230L-100,227L-108,223L-116,219L-123,215L-131,211L-138,206L-145,201L-152,196L-159,190L-165,185L-172,179L-178,173L-184,166L-189,160L-195,153L-200,146L-205,139L-210,132L-214,124L-218,117L-222,109L-226,101L-229,93L-233,85L-235,77L-238,69L-240,60L-242,52L-244,43L-245,35L-246,26L-247,17L-247,9L-248,0L-247,-8L-247,-16L-246,-25L-245,-34L-244,-42L-242,-51L-240,-59L-238,-68L-235,-76L-233,-84L-229,-92L-226,-100L-222,-108L-218,-116L-214,-123L-210,-131L-205,-138L-200,-145L-195,-152L-189,-159L-184,-165L-178,-172L-172,-178L-165,-184L-159,-189L-152,-195L-145,-200L-138,-205L-131,-210L-123,-214L-116,-218L-108,-222L-100,-226L-92,-229L-84,-233L-76,-235L-68,-238L-59,-240L-51,-242L-42,-244L-34,-245L-25,-246L-16,-247L-8,-247L0,-248L9,-247L17,-247L26,-246L35,-245L43,-244L52,-242L60,-240L69,-238L77,-235L85,-233L93,-229L101,-226L109,-222L117,-218L124,-214L132,-210L139,-205L146,-200L153,-195L160,-189L166,-184L173,-178L179,-172L185,-165L190,-159L196,-152L201,-145L206,-138L211,-131L215,-123L219,-116L223,-108L227,-100L230,-92L234,-84L236,-76L239,-68L241,-59L243,-51L245,-42L246,-34L247,-25L248,-16L248,-8L249,0L248,9L248,17L247,26L246,35L245,43L243,52L241,60L239,69L236,77L234,85L230,93L227,101L223,109L219,117L215,124L211,132L206,139L201,146L196,153L190,160L185,166L179,173L173,179L166,185L160,190L153,196L146,201L139,206L132,211L124,215L117,219L109,223L101,227L93,230L85,234L77,236L69,239L60,241L52,243L43,245L35,246L26,247L17,248L9,248Z');
});
