import type { CameraOptions, Map as MapLibreMap } from 'maplibre-gl';
import { cities } from '../data/cities.mjs';
import { registerDiagram } from '../data/map-registration.mjs';
import { networkBounds } from '../data/neighbor-navigation.mjs';
import { overviewPadding, setMapHandlers } from './basemap';
import type { OverviewPadding } from '../data/metro-city';
import { cityListener, type MetroPayload } from './map-dom';
import { boundsCenter } from './neighbor-controls';

const citiesById = new Map(cities.map(city => [city.id, city]));
export const cityPaths = new Set(cities.map(city => city.href));

export function readCityPayload(page: Document): MetroPayload {
  const source = page.querySelector('#metro-city-data')?.textContent;
  if (!source) throw new Error('Missing city data');
  const data = JSON.parse(source) as MetroPayload;
  const city = data.city && citiesById.get(data.city.id);
  if (!city || city.href !== `${data.city.assetBase}/` || !Array.isArray(data.stations) || !Array.isArray(data.lines)) {
    throw new Error('Invalid city data');
  }
  return data;
}

type Bounds = MetroPayload['city']['geographicBounds'];

async function destinationCamera(map: MapLibreMap, bounds: Bounds, limits: Bounds, maxZoom: number, fallback: [number, number], padding: OverviewPadding | number = 40): Promise<CameraOptions> {
  const { LngLat, LngLatBounds } = await import('maplibre-gl');
  const camera = map.cameraForBounds(bounds, { padding, maxZoom: Math.min(12, maxZoom) });
  // Constrain a clone to the destination without moving the live map.
  const transform = map.transform.clone();
  transform.setMinZoom(0);
  transform.setMaxZoom(maxZoom);
  transform.setMaxBounds(new LngLatBounds(limits));
  const constrained = transform.applyConstrain(LngLat.convert(camera?.center ?? fallback), camera?.zoom ?? 11);
  const final = transform.applyConstrain(constrained.center, constrained.zoom);
  return { center: final.center.toArray(), zoom: final.zoom, bearing: 0, pitch: 0 };
}

function flightCamera(map: MapLibreMap, target: MetroPayload) {
  const registered = registerDiagram(target.stations, target.coordinates, target.meta.width, target.diagramRegistration);
  const bounds = networkBounds(Object.values(registered.stationCoordinates));
  return destinationCamera(map, bounds, target.city.geographicBounds, target.basemap.maxZoom, target.city.center, overviewPadding(target.city));
}

function flyToCity(map: MapLibreMap, camera: CameraOptions, maxZoom: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    function release() {
      map.off('moveend', finish);
      signal.removeEventListener('abort', cancel);
    }
    function finish() {
      release();
      resolve();
    }
    function cancel() {
      release();
      reject(signal.reason);
    }
    signal.addEventListener('abort', cancel, { once: true });
    try {
      // Only the locked city flight may cross the city's geographic bounds.
      map.setMaxBounds(null);
      map.setMinZoom(0);
      map.setMaxZoom(maxZoom);
      map.once('moveend', finish);
      map.flyTo({ ...camera, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000 });
      if (!map.isMoving()) finish();
    } catch (error) {
      release();
      reject(error);
    }
  });
}

function withAbort<T>(request: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const cancel = () => reject(signal.reason);
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, { once: true });
    function release() { signal.removeEventListener('abort', cancel); }
    request.then(
      value => { release(); resolve(value); },
      error => { release(); reject(error); },
    );
  });
}

export function isPlainClick(event: MouseEvent) {
  return !event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

export type InstallCity = (page: Document, data: MetroPayload, map: MapLibreMap | undefined,
  camera: CameraOptions | undefined, href: string, push: boolean) => void;

export function createCityNavigation(
  data: MetroPayload, links: HTMLAnchorElement[], status: HTMLElement, signal: AbortSignal,
  getMap: () => MapLibreMap | undefined, setSwitching: (value: boolean) => void, installCity: InstallCity,
) {
  const { city, basemap, neighbors } = data;
  const home = `${city.assetBase}/`;
  const listen = cityListener(signal);
  const pageCache = new Map<string, Promise<Document>>();
  let navigation: AbortController | undefined;
  let departure: (CameraOptions & { minZoom: number }) | undefined;

  function requestCityPage(href: string) {
    const cached = pageCache.get(href);
    if (cached) return cached;
    const request = fetch(href, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }).then(async response => {
      if (!response.ok) throw new Error(`City page returned ${response.status}`);
      return new DOMParser().parseFromString(await response.text(), 'text/html');
    });
    pageCache.set(href, request);
    void request.catch(() => pageCache.delete(href));
    return request;
  }

  async function navigate(href: string, push = true) {
    if (signal.aborted || !cityPaths.has(href) || (!navigation && href === home) || (navigation && push)) return;
    navigation?.abort();
    const map = getMap();
    map?.stop();
    if (map && !departure) departure = { center: map.getCenter().toArray(), zoom: map.getZoom(), minZoom: map.getMinZoom() };
    const operation = new AbortController();
    navigation = operation;
    const timeout = window.setTimeout(() => operation.abort(new DOMException('City request timed out', 'TimeoutError')), 15000);
    if (map) setMapHandlers(map, false);
    setSwitching(true);

    try {
      // Start fetching in parallel with a flight when the preview already supplies the target bounds.
      const pageRequest = withAbort(requestCityPage(href), operation.signal);
      void pageRequest.catch(() => undefined);
      const neighbor = neighbors.find(entry => entry.href === href);
      let camera: CameraOptions | undefined;
      let flight: Promise<void> | undefined;
      if (map && neighbor) {
        camera = await destinationCamera(map, neighbor.networkBounds, neighbor.geographicBounds,
          neighbor.maxZoom, boundsCenter(neighbor.networkBounds));
        flight = flyToCity(map, camera, Math.max(basemap.maxZoom, neighbor.maxZoom), operation.signal);
        void flight.catch(() => undefined);
      }
      const page = await pageRequest;
      const next = readCityPayload(page);
      if (`${next.city.assetBase}/` !== href) throw new Error('Invalid city page');
      if (map && !flight) {
        camera = await flightCamera(map, next);
        flight = flyToCity(map, camera, Math.max(basemap.maxZoom, next.basemap.maxZoom), operation.signal);
      }
      if (flight) await flight;
      operation.signal.throwIfAborted();
      installCity(page, next, map, camera, href, push);
    } catch {
      if (signal.aborted || navigation !== operation) return;
      operation.abort();
      status.textContent = '城市加载失败，请重试';
      status.hidden = false;
      if (map && departure) {
        map.stop();
        map.setMaxBounds(city.geographicBounds);
        map.setMaxZoom(basemap.maxZoom);
        map.setMinZoom(departure.minZoom);
        map.jumpTo(departure);
      }
      if (!push) history.replaceState(null, '', home);
    } finally {
      clearTimeout(timeout);
      if (!signal.aborted && navigation === operation) {
        navigation = undefined;
        departure = undefined;
        const current = getMap();
        if (current) setMapHandlers(current, true);
        setSwitching(false);
      }
    }
  }

  for (const link of links) {
    const { origin, pathname } = new URL(link.href);
    if (origin !== location.origin || !cityPaths.has(pathname)) continue;
    if (link.hasAttribute('data-neighbor-city')) listen(link, 'click', event => {
      if (!isPlainClick(event) || !getMap()) return;
      event.preventDefault();
      void navigate(pathname);
    });
    function preload() {
      if (pathname !== home) void requestCityPage(pathname).catch(() => undefined);
    }
    listen(link, 'pointerenter', preload);
    listen(link, 'focus', preload);
  }
  signal.addEventListener('abort', () => navigation?.abort(), { once: true });
  return navigate;
}
