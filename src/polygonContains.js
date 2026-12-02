import {cartesianCross, cartesianNormalizeInPlace} from "./cartesian.js";
import {abs, asin, atan2, cos, epsilon, epsilon2, halfPi, pi, quarterPi, radians, sign, sin, tau} from "./math.js";

// half: a half turn in the coordinates’ unit (π or 180).
function longitude(point, half) {
  var x = abs(point[0]);
  return x <= half ? point[0] : sign(point[0]) * ((x + half) % (2 * half) - half);
}

function cartesian(point, scale) {
  var lambda = point[0] * scale, phi = point[1] * scale, cosPhi = cos(phi);
  return [cosPhi * cos(lambda), cosPhi * sin(lambda), sin(phi)];
}

// If its longitudes are within [-half, half], its rings are clockwise (by planar
// area), and its edges neither cross the antimeridian nor touch a pole, the
// polygon is small: it does not contain the South pole, and the point is inside
// if the meridian from the point to the South pole crosses an odd number of
// edges. Returns undefined if the polygon is not small. Assumes that the rings
// don’t intersect themselves.
function smallContains(polygon, lambda, phi, normal, half, scale, closed) {
  var i, n = polygon.length, j, m, ring, point0, point1, lambda0, lambda1, area, reach = false, inside = 0;
  for (i = 0; i < n; ++i) {
    if ((m = (ring = polygon[i]).length - closed) < 1) continue;
    for (j = 0, area = 0, point0 = ring[m - 1], lambda0 = point0[0]; j < m; ++j, point0 = point1, lambda0 = lambda1) {
      lambda1 = (point1 = ring[j])[0];
      if (abs(lambda1) > half || abs(lambda1 - lambda0) >= half || abs(point1[1]) >= half / 2) return;
      area += lambda0 * point1[1] - lambda1 * point0[1];
      if (lambda0 >= lambda ^ lambda1 >= lambda) reach = true;
    }
    if (!(area < 0)) return;
  }
  if (reach) for (i = 0; i < n; ++i) {
    for (m = (ring = polygon[i]).length - closed, j = 0, point0 = ring[m - 1]; j < m; ++j, point0 = point1) {
      if (point0[0] >= lambda ^ (lambda1 = (point1 = ring[j])[0]) >= lambda) {
        var arc = cartesianCross(cartesian(point0, scale), cartesian(point1, scale));
        cartesianNormalizeInPlace(arc);
        var intersection = cartesianCross(normal, arc);
        cartesianNormalizeInPlace(intersection);
        var phiArc = (lambda1 >= lambda ? -1 : 1) * asin(intersection[2]);
        if (phi > phiArc || phi === phiArc && (arc[0] || arc[1])) inside ^= 1;
      }
    }
  }
  return inside;
}

// By default, the coordinates are in radians and the rings are open (clipping).
// If degrees is true, the coordinates are in degrees and the rings are closed,
// as in GeoJSON: the last point repeats the first, and is skipped (geoContains).
export default function(polygon, point, degrees = false) {
  var half = degrees ? 180 : pi,
      scale = degrees ? radians : 1,
      closed = degrees ? 1 : 0,
      lambda = longitude(point, half),
      phi = point[1] * scale,
      sinPhi = sin(phi),
      normal = [sin(lambda * scale), -cos(lambda * scale), 0],
      angle = 0,
      winding = 0;

  if (sinPhi === 1) phi = halfPi + epsilon;
  else if (sinPhi === -1) phi = -halfPi - epsilon;

  var small = smallContains(polygon, lambda, phi, normal, half, scale, closed);
  if (small !== undefined) return small;

  var sum = 0, error = 0; // compensated (Neumaier) summation
  lambda *= scale;

  for (var i = 0, n = polygon.length; i < n; ++i) {
    if ((m = (ring = polygon[i]).length - closed) < 1) continue;
    var ring,
        m,
        point0 = ring[m - 1],
        lambda0 = longitude(point0, half) * scale,
        phi0 = point0[1] * scale / 2 + quarterPi,
        sinPhi0 = sin(phi0),
        cosPhi0 = cos(phi0);

    for (var j = 0; j < m; ++j, lambda0 = lambda1, sinPhi0 = sinPhi1, cosPhi0 = cosPhi1, point0 = point1) {
      var point1 = ring[j],
          lambda1 = longitude(point1, half) * scale,
          phi1 = point1[1] * scale / 2 + quarterPi,
          sinPhi1 = sin(phi1),
          cosPhi1 = cos(phi1),
          delta = lambda1 - lambda0,
          sign = delta >= 0 ? 1 : -1,
          absDelta = sign * delta,
          antimeridian = absDelta > pi,
          k = sinPhi0 * sinPhi1;

      var term = atan2(k * sign * sin(absDelta), cosPhi0 * cosPhi1 + k * cos(absDelta)), total = sum + term;
      error += abs(sum) >= abs(term) ? sum - total + term : term - total + sum;
      sum = total;
      angle += antimeridian ? delta + sign * tau : delta;

      // Are the longitudes either side of the point’s meridian (lambda),
      // and are the latitudes smaller than the parallel (phi)?
      if (antimeridian ^ lambda0 >= lambda ^ lambda1 >= lambda) {
        var arc = cartesianCross(cartesian(point0, scale), cartesian(point1, scale));
        cartesianNormalizeInPlace(arc);
        var intersection = cartesianCross(normal, arc);
        cartesianNormalizeInPlace(intersection);
        var phiArc = (antimeridian ^ delta >= 0 ? -1 : 1) * asin(intersection[2]);
        if (phi > phiArc || phi === phiArc && (arc[0] || arc[1])) {
          winding += antimeridian ^ delta >= 0 ? 1 : -1;
        }
      }
    }
  }

  // First, determine whether the South pole is inside or outside:
  //
  // It is inside if:
  // * the polygon winds around it in a clockwise direction.
  // * the polygon does not (cumulatively) wind around it, but has a negative
  //   (counter-clockwise) area.
  //
  // Second, count the (signed) number of times a segment crosses a lambda
  // from the point to the South pole.  If it is zero, then the point is the
  // same side as the South pole.

  return (angle < -epsilon || angle < epsilon && sum + error < -epsilon2) ^ (winding & 1);
}
