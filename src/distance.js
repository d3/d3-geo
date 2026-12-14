import {abs, atan2, cos, radians, sin, sqrt} from "./math.js";

// The same formula as geoLength. The difference of longitudes is reduced
// modulo 360°, and the cosine of a latitude is the sine of its complement, in
// degrees: equivalent coordinates (longitudes 360° apart, or any longitude at
// a pole) are then at distance zero.
export default function(a, b) {
  var sinPhi0 = sin(a[1] * radians),
      cosPhi0 = sin((90 - abs(a[1])) * radians),
      sinPhi1 = sin(b[1] * radians),
      cosPhi1 = sin((90 - abs(b[1])) * radians),
      delta = (b[0] - a[0]) % 360 * radians,
      cosDelta = cos(delta),
      sinDelta = sin(delta),
      x = cosPhi1 * sinDelta,
      y = cosPhi0 * sinPhi1 - sinPhi0 * cosPhi1 * cosDelta,
      z = sinPhi0 * sinPhi1 + cosPhi0 * cosPhi1 * cosDelta;
  return atan2(sqrt(x * x + y * y), z);
}
