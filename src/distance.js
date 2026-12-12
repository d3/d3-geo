import length from "./length.js";

var coordinates = [null, null],
    object = {type: "LineString", coordinates: coordinates};

export default function(a, b) {
  // The poles and the two antimeridian endpoints have equivalent coordinates.
  if (a[1] === b[1] && Number.isFinite(a[1])) {
    if (Math.abs(a[0]) === 180 && Math.abs(b[0]) === 180) return 0;
    if (Math.abs(a[1]) === 90 && Number.isFinite(a[0]) && Number.isFinite(b[0])) return 0;
  }
  coordinates[0] = a;
  coordinates[1] = b;
  return length(object);
}
