import {abs, atan2, cos, radians, sin, sqrt} from "./math.js";

// The same formula as geoLength.
export default function(a, b) {
  var lambda0 = a[0] * radians,
      phi0 = a[1] * radians,
      lambda1 = b[0] * radians,
      phi1 = b[1] * radians,
      sinPhi0 = sin(phi0),
      cosPhi0 = cos(phi0),
      sinPhi1 = sin(phi1),
      cosPhi1 = cos(phi1),
      delta = abs(lambda1 - lambda0),
      cosDelta = cos(delta),
      sinDelta = sin(delta),
      x = cosPhi1 * sinDelta,
      y = cosPhi0 * sinPhi1 - sinPhi0 * cosPhi1 * cosDelta,
      z = sinPhi0 * sinPhi1 + cosPhi0 * cosPhi1 * cosDelta;
  return atan2(sqrt(x * x + y * y), z);
}
