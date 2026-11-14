const UPSTREAM_ORIGIN = 'https://tiles.versatiles.org';

// Keep every proxied resource under /tiles/ so EdgeOne's existing route handles it.
export function upstreamUrl(pathname, origin = UPSTREAM_ORIGIN) {
  if (pathname === '/tiles/osm/tiles.json') return new URL(pathname, origin).href;
  const tile = pathname.match(/^\/tiles\/(osm(?:-vector)?)\/(\d{1,2})\/(\d{1,5})\/(\d{1,5})$/);
  if (tile) {
    const [z, x, y] = tile.slice(2).map(Number);
    const size = 2 ** z;
    if (z > 14 || x >= size || y >= size) return undefined;
    return new URL(`/tiles/${tile[1]}/${z}/${x}/${y}`, origin).href;
  }
  if (/^\/tiles\/assets\/sprites\/base(?:@2x)?\.(?:json|png)$/.test(pathname)) {
    return new URL(pathname.replace('/tiles/assets/', '/assets/'), origin).href;
  }
  const glyph = pathname.match(/^\/tiles\/assets\/glyphs\/([^/]{1,200})\/(\d{1,5})-(\d{1,5})\.pbf$/);
  if (!glyph) return undefined;
  let font;
  try { font = decodeURIComponent(glyph[1]); }
  catch { return undefined; }
  if (!/^[A-Za-z0-9_, -]+$/.test(font)) return undefined;
  const [start, end] = glyph.slice(2).map(Number);
  if (start % 256 !== 0 || end !== start + 255 || end > 65535) return undefined;
  return new URL(`/assets/glyphs/${encodeURIComponent(font)}/${start}-${end}.pbf`, origin).href;
}
