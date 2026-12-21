import {epsilon, halfPi, pi, radians} from "../math.js";
import polygonContains from "../polygonContains.js";
import albers from "./albers.js";
import conicEqualArea from "./conicEqualArea.js";
import {fitExtent, fitSize, fitWidth, fitHeight} from "./fit.js";

// The longitudes and latitudes (in degrees) that are visible in the clip region
// of each projection, with a margin of 2° or more.
var bounds = [
  [-138, 19, -55, 55], // lower 48
  [-207, 46, -112, 74], // Alaska
  [-163, 16, -152, 25] // Hawaii
];

// Returns the streams that can see the given lines, or the given polygon. If
// the lines fit in a small box that is away from a region, they don’t cross it,
// and a polygon contains either all of that region or none of it. As the region
// is then connected to the South pole, testing the latter tells which.
function visibleStreams(streams, lines, isPolygon) {
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const line of lines) {
    for (const [x, y] of line) {
      if (!(x >= -180 && x <= 180)) return streams;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }

  // Across 20° of longitude, a great arc strays less than 0.5° from the box.
  if (!(x1 - x0 <= 20)) return streams;
  var visible = streams.filter((_, i) => {
    var [bx0, by0, bx1, by1] = bounds[i];
    return y0 <= by1 && y1 >= by0 && (x0 <= bx1 && x1 >= bx0 || x1 - 360 >= bx0);
  });
  return visible.length < streams.length && isPolygon
      && polygonContains(lines.map(line => line.map(([x, y]) => [x * radians, y * radians])), [-pi, -halfPi])
      ? streams : visible;
}

// The projections must have mutually exclusive clip regions on the sphere,
// as this will avoid emitting interleaving lines and polygons.
function multiplex(streams) {
  var lines = [], line = null, polygon = false;

  function point(x, y) {
    if (line) line.push([x, y]);
    else for (const stream of streams) stream.point(x, y);
  }

  function flush() {
    var visible = visibleStreams(streams, lines, polygon);
    if (polygon) for (const stream of visible) stream.polygonStart();
    for (const line of lines) {
      for (const stream of visible) stream.lineStart();
      for (const [x, y] of line) for (const stream of visible) stream.point(x, y);
      for (const stream of visible) stream.lineEnd();
    }
    if (polygon) for (const stream of visible) stream.polygonEnd();
    lines = [];
  }

  return {
    point: point,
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
