import {cartesianCross, cartesianNormalizeInPlace} from "./cartesian.js";
import {abs, asin, atan2, cos, epsilon, epsilon2, halfPi, pi, quarterPi, radians, sign, sin, tau} from "./math.js";

function longitude(point, scale) {
  var lambda = point[0] * scale;
  return abs(lambda) <= pi ? lambda : sign(lambda) * ((abs(lambda) + pi) % tau - pi);
}

function cartesian(point, scale) {
  var lambda = point[0] * scale, phi = point[1] * scale, cosPhi = cos(phi);
  return [cosPhi * cos(lambda), cosPhi * sin(lambda), sin(phi)];
}

// Half the area of the polygon, measured along the great arcs.
function area(polygon, scale, closed) {
  var sum = 0, error = 0; // compensated (Neumaier) summation

  for (var i = 0, n = polygon.length; i < n; ++i) {
    if ((m = (ring = polygon[i]).length - closed) < 1) continue;
    var ring,
        m,
        point0 = ring[m - 1],
        lambda0 = longitude(point0, scale),
        phi0 = point0[1] * scale / 2 + quarterPi,
        sinPhi0 = sin(phi0),
        cosPhi0 = cos(phi0);

    for (var j = 0; j < m; ++j, lambda0 = lambda1, sinPhi0 = sinPhi1, cosPhi0 = cosPhi1) {
      var point1 = ring[j],
          lambda1 = longitude(point1, scale),
          phi1 = point1[1] * scale / 2 + quarterPi,
          sinPhi1 = sin(phi1),
          cosPhi1 = cos(phi1),
          delta = lambda1 - lambda0,
          sign = delta >= 0 ? 1 : -1,
          absDelta = sign * delta,
          k = sinPhi0 * sinPhi1;

      var term = atan2(k * sign * sin(absDelta), cosPhi0 * cosPhi1 + k * cos(absDelta)), total = sum + term;
      error += abs(sum) >= abs(term) ? sum - total + term : term - total + sum;
      sum = total;
    }
  }

  return sum + error;
}

// Counts the (signed) number of times an edge crosses the meridian (lambda)
// from the point to the South pole.
function crossings(edges, point, lambda, scale) {
  var phi = point[1] * scale,
      sinPhi = sin(phi),
      normal = [sin(lambda), -cos(lambda), 0],
      winding = 0;

  if (sinPhi === 1) phi = halfPi + epsilon;
  else if (sinPhi === -1) phi = -halfPi - epsilon;

  for (var i = 0, n = edges.length; i < n; i += 3) {
    var arc = cartesianCross(cartesian(edges[i], scale), cartesian(edges[i + 1], scale));
    cartesianNormalizeInPlace(arc);
    var intersection = cartesianCross(normal, arc);
    cartesianNormalizeInPlace(intersection);
    var phiArc = -edges[i + 2] * asin(intersection[2]);
    if (phi > phiArc || phi === phiArc && (arc[0] || arc[1])) winding += edges[i + 2];
  }

  return winding;
}

// By default, the coordinates are in radians and the rings are open (clipping).
// If degrees is true, the coordinates are in degrees and the rings are closed,
// as in GeoJSON: the last point repeats the first, and is skipped (geoContains).
export default function(polygon, point, degrees = false) {
  var scale = degrees ? radians : 1,
      closed = degrees ? 1 : 0,
      lambda = longitude(point, scale),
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

    for (var j = 0; j < m; ++j, lambda0 = lambda1, phi0 = phi1, y0 = y1, point0 = point1) {
      var point1 = ring[j],
          lambda1 = longitude(point1, scale),
          phi1 = point1[1] * scale,
          y1 = phi1 * (pi - abs(phi1)),
          delta = lambda1 - lambda0,
          antimeridian = abs(delta) > pi;

      // Are the longitudes either side of the point’s meridian (lambda)?
      if (antimeridian ^ lambda0 >= lambda ^ lambda1 >= lambda) edges.push(point0, point1, antimeridian ^ delta >= 0 ? 1 : -1);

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
  //   (counter-clockwise) area. As dy/dφ = 1 − 2 |φ| / π is between 0 and
  //   cos φ, a region is smaller in the plane (λ, y) than on the sphere, with
  //   the same orientation: if the area in the plane exceeds the bound, the
  //   area is positive; otherwise it is measured along great arcs. This
  //   assumes that the rings do not cross: regions of opposite orientations
  //   can add up to a different sign in the plane and on the sphere.
  //
  // Second, count the (signed) number of times a segment crosses a lambda
  // from the point to the South pole.  If it is zero, then the point is the
  // same side as the South pole.

  return (angle > epsilon || angle > -epsilon && 4 * sum <= pi * bound && area(polygon, scale, closed) < -epsilon2) ^ (edges.length && crossings(edges, point, lambda, scale) & 1);
}
