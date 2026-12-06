import {areaRingSum, areaStream} from "./area.js";
import {cartesian, cartesianCross, cartesianNormalizeInPlace} from "./cartesian.js";
import {abs, asin, cos, degrees, epsilon, epsilon2, halfPi, pi, quarterPi, sign, sin, tau} from "./math.js";

function longitude(point, scale) {
  var lambda = point[0] * scale;
  return abs(lambda) <= pi ? lambda : sign(lambda) * ((abs(lambda) + pi) % tau - pi);
}

// Half the area of the polygon, measured along the great arcs by geoArea’s
// stream: here, scale converts the coordinates to degrees.
function area(polygon, scale) {
  areaStream.polygonStart();
  for (var i = 0, n = polygon.length; i < n; ++i) {
    if (!(m = (ring = polygon[i]).length)) continue;
    var ring, m;
    areaStream.lineStart();
    for (var j = 0; j < m; ++j) areaStream.point(ring[j][0] * scale, ring[j][1] * scale);
    areaStream.lineEnd();
  }
  areaStream.polygonEnd();
  return +areaRingSum;
}

// Counts the times an edge crosses the meridian (lambda) from the point to the
// South pole.
function crossings(edges, phi, lambda) {
  var sinPhi = sin(phi),
      normal = [sin(lambda), -cos(lambda), 0],
      winding = 0;

  if (sinPhi === 1) phi = halfPi + epsilon;
  else if (sinPhi === -1) phi = -halfPi - epsilon;

  for (var i = 0, n = edges.length; i < n; i += 5) {
    var arc = cartesianCross(cartesian([edges[i], edges[i + 1]]), cartesian([edges[i + 2], edges[i + 3]]));
    cartesianNormalizeInPlace(arc);
    var intersection = cartesianCross(normal, arc);
    cartesianNormalizeInPlace(intersection);
    var phiArc = -edges[i + 4] * asin(intersection[2]);
    if (phi > phiArc || phi === phiArc && (arc[0] || arc[1])) ++winding;
  }

  return winding;
}

// The coordinates are multiplied by scale to give radians. If closed is 1, the
// last point of each ring repeats the first, and is skipped. By default, the
// coordinates are in radians and the rings are open (clipping); geoContains
// passes π / 180 and 1, for GeoJSON.
export default function(polygon, point, scale = 1, closed = 0) {
  var lambda = longitude(point, scale),
      angle = 0,
      sum = 0,
      bound = 0,
      edges = [];

  for (var i = 0, n = polygon.length; i < n; ++i) {
    if ((m = (ring = polygon[i]).length - closed) < 1) continue;
    var ring,
        m,
        point0 = ring[m - 1],
        lambda0 = longitude(point0, scale),
        phi0 = point0[1] * scale,
        y0 = phi0 * (pi - abs(phi0));

    for (var j = 0; j < m; ++j, lambda0 = lambda1, phi0 = phi1, y0 = y1) {
      var point1 = ring[j],
          lambda1 = longitude(point1, scale),
          phi1 = point1[1] * scale,
          y1 = phi1 * (pi - abs(phi1)),
          delta = lambda1 - lambda0,
          antimeridian = abs(delta) > pi;

      // Are the longitudes either side of the point’s meridian (lambda)?
      if (antimeridian ^ lambda0 >= lambda ^ lambda1 >= lambda) edges.push(lambda0, phi0, lambda1, phi1, antimeridian ^ delta >= 0 ? 1 : -1);

      // Across the antimeridian, the edge goes the short way round.
      if (antimeridian) delta -= delta > 0 ? tau : -tau;
      angle += delta;

      // 2π times the area under the edge, as if it were straight in the plane
      // (λ, y), y = φ (1 − |φ| / π); and |Δλ| (Δλ² + 3 Δφ²), eight times a bound
      // on how far this is from the area under the great arc in that plane.
      sum += delta * (y0 + y1);
      bound += abs(delta) * (delta * delta + 3 * (phi1 - phi0) * (phi1 - phi0));
    }
  }

  // First, determine whether the South pole is inside or outside:
  //
  // It is inside if:
  // * the polygon winds around it in a clockwise direction.
  // * the polygon does not (cumulatively) wind around it, but has a negative
  //   (counter-clockwise) area. Only its sign matters. As dy/dφ = 1 − 2 |φ| / π
  //   is between 0 and cos φ, a region is smaller in the plane (λ, y) than on
  //   the sphere, with the same orientation: if the area in the plane exceeds
  //   the bound, the area on the sphere has the same sign; otherwise it is
  //   measured along great arcs. This assumes that the rings do not cross:
  //   regions of opposite orientations can add up to a different sign in the
  //   plane and on the sphere.
  //
  // Second, count the number of times a segment crosses a lambda from the
  // point to the South pole.  If it is even, then the point is the same side
  // as the South pole.

  // sum and bound are 2π times areas in the plane, and area() returns half an
  // area: below −4π ε² in the plane, area() would be below −ε².
  bound *= quarterPi;
  return (angle > epsilon || angle > -epsilon && (sum + bound < -2 * tau * epsilon2 || sum <= bound && area(polygon, scale * degrees) < -epsilon2)) ^ (edges.length && crossings(edges, point[1] * scale, lambda) & 1);
}
