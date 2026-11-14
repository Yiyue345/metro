import assert from 'node:assert/strict';
import { upstreamUrl } from '../../tile-proxy/upstream.mjs';
import onRequest from '../../edge-functions/tiles/[[default]].js';
import worker from '../../tile-proxy/worker.mjs';

const origin = 'https://tiles.versatiles.org';
const paths = [
  ['/tiles/osm/tiles.json', '/tiles/osm/tiles.json'],
  ['/tiles/osm/10/836/445', '/tiles/osm/10/836/445'],
  ['/tiles/osm-vector/10/836/445', '/tiles/osm-vector/10/836/445'],
  ['/tiles/osm-vector/14/16383/16383', '/tiles/osm-vector/14/16383/16383'],
  ['/tiles/assets/sprites/base.json', '/assets/sprites/base.json'],
  ['/tiles/assets/sprites/base.png', '/assets/sprites/base.png'],
  ['/tiles/assets/sprites/base@2x.json', '/assets/sprites/base@2x.json'],
  ['/tiles/assets/sprites/base@2x.png', '/assets/sprites/base@2x.png'],
  ['/tiles/assets/glyphs/noto_sans_regular/0-255.pbf', '/assets/glyphs/noto_sans_regular/0-255.pbf'],
  ['/tiles/assets/glyphs/Noto%20Sans%20Regular/65280-65535.pbf', '/assets/glyphs/Noto%20Sans%20Regular/65280-65535.pbf'],
];
for (const [path, upstream] of paths) assert.equal(upstreamUrl(path), origin + upstream);
for (const path of [
  '/tiles/osm-vector/15/0/0', '/tiles/osm-vector/10/1024/0', '/tiles/osm/0/0/1',
  '/tiles/osm-vector/-1/0/0', '/tiles/osm-vector/10/0/0.pbf',
  '/tiles/other/10/0/0', '/tiles/assets/sprites/other.json',
  '/tiles/assets/glyphs/%2e%2e/0-255.pbf', '/tiles/assets/glyphs/a%2fb/0-255.pbf',
  '/tiles/assets/glyphs/%ZZ/0-255.pbf', '/tiles/assets/glyphs/font/1-256.pbf',
  '/tiles/assets/glyphs/font/0-256.pbf', '/tiles/assets/glyphs/font/65536-65791.pbf',
  '/tiles/assets/glyphs/' + 'a'.repeat(201) + '/0-255.pbf',
  '/tiles/https://example.com', '//example.com/tiles/osm/tiles.json',
]) assert.equal(upstreamUrl(path), undefined, path);

const originalFetch = globalThis.fetch;
try {
  for (const handler of [request => onRequest({ request }), request => worker.fetch(request)]) {
    const calls = [];
    globalThis.fetch = async target => {
      calls.push(String(target));
      return new Response('resource', { headers: { 'Content-Type': 'application/octet-stream', 'Set-Cookie': 'test=1', 'Content-Encoding': 'gzip', 'Content-Length': '999' } });
    };
    for (const [path, upstream] of paths) {
      const response = await handler(new Request('https://proxy.test' + path));
      assert.equal(response.status, 200);
      assert.equal(calls.at(-1), origin + upstream);
      assert.equal(await response.text(), 'resource');
      for (const header of ['set-cookie', 'content-encoding', 'content-length']) assert.equal(response.headers.get(header), null);
    }
    const head = await handler(new Request('https://proxy.test/tiles/osm/tiles.json', { method: 'HEAD' }));
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
    calls.length = 0;
    assert.equal((await handler(new Request('https://proxy.test/tiles/osm-vector/15/0/0'))).status, 404);
    assert.equal((await handler(new Request('https://proxy.test/tiles/osm/tiles.json', { method: 'POST' }))).status, 405);
    assert.equal(calls.length, 0);
    globalThis.fetch = async () => new Response('missing', { status: 404 });
    assert.equal((await handler(new Request('https://proxy.test/tiles/osm/tiles.json'))).headers.get('Cache-Control'), 'no-store');
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.equal((await handler(new Request('https://proxy.test/tiles/osm/tiles.json'))).status, 502);
  }
} finally { globalThis.fetch = originalFetch; }
console.log('Validated proxy tile, sprite and glyph routes, path restrictions, GET/HEAD and upstream failures.');
