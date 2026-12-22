import {epsilon, halfPi, pi, radians} from "../math.js";
import polygonContains from "../polygonContains.js";
import albers from "./albers.js";
import conicEqualArea from "./conicEqualArea.js";
import {fitExtent, fitSize, fitWidth, fitHeight} from "./fit.js";

// The longitudes and latitudes [x0, y0, x1, y1] that contain the clip region
// of each projection, with a margin of 2°. Alaska extends west of −180°.
var regions = [[-138, 19, -55, 55], [-207, 46, -112, 74], [-163, 16, -152, 25]];

// The projections must have mutually exclusive clip regions on the sphere,
// as this will avoid emitting interleaving lines and polygons.
//
// Each line or polygon is buffered, then sent only to the projections whose
// region it can reach. If its points span 20° of longitude or less, its edges
// stay within 1° of their bounding box, and don’t cross a region outside the
// box. A polygon then contains all of that region if it contains the South
// pole, as tested by the clip, or none of it.
function multiplex(streams) {
  var lines = [], line, polygon;

  function flush() {
    var x0 = Infinity, y0 = x0, x1 = -x0, y1 = x1, visible = streams;
    for (const l of lines) {
      for (const [x, y] of l) {
        x0 = Math.min(x0, x), y0 = Math.min(y0, y);
        x1 = Math.max(x1, x), y1 = Math.max(y1, y);
      }
    }
    // The bounds are NaN if a coordinate is NaN.
    if (x0 >= -180 && x1 <= 180 && x1 - x0 <= 20 && y0 <= y1
        && !(polygon && polygonContains(lines.map(l => l.map(([x, y]) => [x * radians, y * radians])), [-pi, -halfPi]))) {
      visible = streams.filter((_, i) => {
        var [rx0, ry0, rx1, ry1] = regions[i];
        return y0 <= ry1 && y1 >= ry0 && (x0 <= rx1 && x1 >= rx0 || x1 - 360 >= rx0);
      });
    }
    if (polygon) for (const stream of visible) stream.polygonStart();
    for (const l of lines) {
      for (const stream of visible) stream.lineStart();
      for (const [x, y] of l) for (const stream of visible) stream.point(x, y);
      for (const stream of visible) stream.lineEnd();
    }
    if (polygon) for (const stream of visible) stream.polygonEnd();
    lines = [];
  }

  return {
    point: function(x, y) {
      if (line) line.push([x, y]);
      else for (const stream of streams) stream.point(x, y);
    },
    sphere: function() { for (const stream of streams) stream.sphere(); },
    lineStart: function() { lines.push(line = []); },
    lineEnd: function() { line = null; if (!polygon) flush(); },
    polygonStart: function() { polygon = true; },
    polygonEnd: function() { flush(); polygon = false; }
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
    return cache && cacheStream === stream ? cache : cache = multiplex([lower48.stream(cacheStream = stream), alaska.stream(stream), hawaii.stream(stream)]);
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
