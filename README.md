# d3-geo

<a href="https://d3js.org"><img src="https://github.com/d3/d3/raw/main/docs/public/logo.svg" width="256" height="256"></a>

This module uses spherical [GeoJSON](https://www.rfc-editor.org/rfc/rfc7946.html) to represent geographic features in JavaScript. D3 treats edges as great-circle arcs. For polygons smaller than a hemisphere, D3 expects clockwise exterior rings, the reverse of the [RFC 7946 winding order](https://www.rfc-editor.org/rfc/rfc7946.html#section-3.1.6). D3 supports a wide variety of common and [unusual](https://github.com/d3/d3-geo-projection) map projections. And because D3 uses spherical geometry to represent data, you can apply any aspect to any projection by rotating geometry.

## Resources

- [Documentation](https://d3js.org/d3-geo)
- [Examples](https://observablehq.com/@d3/-/collection/d3-geo)
- [Releases](https://github.com/d3/d3-geo/releases)
- [Getting help](https://d3js.org/community)
