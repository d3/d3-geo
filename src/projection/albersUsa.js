import identity from "../identity.js";
import {epsilon, halfPi, pi, radians} from "../math.js";
import polygonContains from "../polygonContains.js";
import albers from "./albers.js";
import conicEqualArea from "./conicEqualArea.js";
import {fitExtent, fitSize, fitWidth, fitHeight} from "./fit.js";

// The projections must have mutually exclusive clip regions on the sphere,
// as this will avoid emitting interleaving lines and polygons.
//
// Each line or polygon is buffered, then sent only to the projections that can
// draw it. If its points span 20° of longitude or less, its edges stay close to
// their bounding box (within 0.6° near the bounds below), and a polygon covers
// a part of that box, unless it contains the South pole (the clip’s own test)
// and covers the rest of the sphere. The box is compared with bounds that are
// 2° or more of latitude or longitude away from the clip regions. Inside the
// lower 48 (27.5°N to 47.5°N, 122.5°W to 70°W), the shape needs no clipping,
// and goes to the unclipped lower 48 only. Otherwise, the lower 48 cannot draw
// it if it is south of 19°N, north of 55°N, or between 55°W and 222°E (138°W;
// also written from 415°W to 138°W); Alaska, south of 46°N or between 112°W
// and 153°E; Hawaii, north of 25°N or between 152°W and 197°E (163°W). The
// pieces of a line that reaches several regions come out region by region, the
// lower 48 first.
function multiplex(lower48, alaska, hawaii, unclipped) {
  var lines = [], line, polygon, x0, y0, x1, y1;

  function replay(stream) {
    if (polygon) stream.polygonStart();
    for (const l of lines) {
      stream.lineStart();
      for (const p of l) stream.point(p[0], p[1]);
      stream.lineEnd();
    }
    if (polygon) stream.polygonEnd();
  }

  function flush() {
    // Whether the shape stays near its box; false if a coordinate is NaN.
    var bounded = x1 - x0 <= 20 && y0 <= y1
        && !(polygon && polygonContains(lines.map(l => l.map(p => [p[0] * radians, p[1] * radians])), [-pi, -halfPi]));
    if (bounded && y0 > 27.5 && y1 < 47.5 && x0 > -122.5 && x1 < -70) replay(unclipped);
    else {
      if (!(bounded && (y1 < 19 || y0 > 55 || x0 > -415 && x1 < -138 || x0 > -55 && x1 < 222))) replay(lower48);
      if (!(bounded && (y1 < 46 || x0 > -112 && x1 < 153))) replay(alaska);
      if (!(bounded && (y0 > 25 || x0 > -152 && x1 < 197))) replay(hawaii);
    }
    lines = [], line = polygon = null, x0 = y0 = Infinity, x1 = y1 = -Infinity;
  }

  flush(); // starts with an empty buffer

  return {
    point: function(x, y) {
      if (line) line.push([x, y]), x0 = Math.min(x0, x), y0 = Math.min(y0, y), x1 = Math.max(x1, x), y1 = Math.max(y1, y);
      else lower48.point(x, y), alaska.point(x, y), hawaii.point(x, y);
    },
    sphere: function() { lower48.sphere(), alaska.sphere(), hawaii.sphere(); },
    lineStart: function() { lines.push(line = []); },
    lineEnd: function() { if (!polygon) flush(); },
    polygonStart: function() { polygon = true; },
    polygonEnd: flush
  };
}

// A composite projection for the United States, configured by default for
// 960×500. The projection also works quite well at 960×600 if you change the
// scale to 1285 and adjust the translate accordingly. The set of standard
// parallels for each region comes from USGS, which is published here:
// http://egsc.usgs.gov/isb/pubs/MapProjections/projections.html#albers
export default function() {
  var cache,
      cacheStream,
      lower48 = albers(), lower48Point,
      unclipped = albers().preclip(identity), // the lower 48, without clipping
      alaska = conicEqualArea().rotate([154, 0]).center([-2, 58.5]).parallels([55, 65]), alaskaPoint, // EPSG:3338
      hawaii = conicEqualArea().rotate([157, 0]).center([-3, 19.9]).parallels([8, 18]), hawaiiPoint, // ESRI:102007
      point, pointStream = {point: function(x, y) { point = [x, y]; }};

  function albersUsa(coordinates) {
    var x = coordinates[0], y = coordinates[1];
    return point = null,
        (lower48Point.point(x, y), point)
        || (alaskaPoint.point(x, y), point)
        || (hawaiiPoint.point(x, y), point);
  }

  albersUsa.invert = function(coordinates) {
    var k = lower48.scale(),
        t = lower48.translate(),
        x = (coordinates[0] - t[0]) / k,
        y = (coordinates[1] - t[1]) / k;
    return (y >= 0.120 && y < 0.234 && x >= -0.425 && x < -0.214 ? alaska
        : y >= 0.166 && y < 0.234 && x >= -0.214 && x < -0.115 ? hawaii
        : lower48).invert(coordinates);
  };

  albersUsa.stream = function(stream) {
    return cache && cacheStream === stream ? cache : cache = multiplex(lower48.stream(cacheStream = stream), alaska.stream(stream), hawaii.stream(stream), unclipped.precision(lower48.precision()).scale(lower48.scale()).translate(lower48.translate()).stream(stream));
  };

  albersUsa.precision = function(_) {
    if (!arguments.length) return lower48.precision();
    lower48.precision(_), alaska.precision(_), hawaii.precision(_);
    return reset();
  };

  albersUsa.scale = function(_) {
    if (!arguments.length) return lower48.scale();
    lower48.scale(_), alaska.scale(_ * 0.35), hawaii.scale(_);
    return albersUsa.translate(lower48.translate());
  };

  albersUsa.translate = function(_) {
    if (!arguments.length) return lower48.translate();
    var k = lower48.scale(), x = +_[0], y = +_[1];

    lower48Point = lower48
        .translate(_)
        .clipExtent([[x - 0.455 * k, y - 0.238 * k], [x + 0.455 * k, y + 0.238 * k]])
        .stream(pointStream);

    alaskaPoint = alaska
        .translate([x - 0.307 * k, y + 0.201 * k])
        .clipExtent([[x - 0.425 * k + epsilon, y + 0.120 * k + epsilon], [x - 0.214 * k - epsilon, y + 0.234 * k - epsilon]])
        .stream(pointStream);

    hawaiiPoint = hawaii
        .translate([x - 0.205 * k, y + 0.212 * k])
        .clipExtent([[x - 0.214 * k + epsilon, y + 0.166 * k + epsilon], [x - 0.115 * k - epsilon, y + 0.234 * k - epsilon]])
        .stream(pointStream);

    return reset();
  };

  albersUsa.fitExtent = function(extent, object) {
    return fitExtent(albersUsa, extent, object);
  };

  albersUsa.fitSize = function(size, object) {
    return fitSize(albersUsa, size, object);
  };

  albersUsa.fitWidth = function(width, object) {
    return fitWidth(albersUsa, width, object);
  };

  albersUsa.fitHeight = function(height, object) {
    return fitHeight(albersUsa, height, object);
  };

  function reset() {
    cache = cacheStream = null;
    return albersUsa;
  }

  return albersUsa.scale(1070);
}
