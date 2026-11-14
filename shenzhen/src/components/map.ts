import type { Map as MapLibreMap, StyleSpecification, CameraOptions, Subscription } from 'maplibre-gl';
import { registerDiagram } from '../data/map-registration.mjs';
import { networkBounds, neighborEdge } from '../data/neighbor-navigation.mjs';
import { surroundingTileUrls } from '../data/tile-prefetch.mjs';
import type { NeighborCity } from '../data/neighbor-cities';
import type { MetroCityDataset } from '../data/metro-city';
interface Station { id: string; name: string; englishName: string; aliases?: string[]; status?: 'planned' | 'suspended'; x: number; y: number; lines: string[] }
interface Line { id: string; name: string; color: string }
interface Coordinate { lat: number; lon: number }
declare global { interface Window { __metroData: Pick<MetroCityDataset, 'city' | 'stationNotes' | 'basemap' | 'operatorsByStation' | 'lineNames' | 'transportTransfers' | 'throughServices' | 'diagramRegistration' | 'externalLinesByStation'> & { stations: Station[]; lines: Line[]; lineBadgeSizes: Record<string, { width: number; height: number }>; meta: { width: number; height: number }; visitedStations: string[]; coordinates: Record<string, Coordinate>; neighbors: NeighborCity[] } } }

type MetroPayload = Window['__metroData'];

function mountCity(data: MetroPayload, existingMap?: MapLibreMap, initialCamera?: CameraOptions) {
  const lifecycle = new AbortController();
  const subscriptions: Subscription[] = [];
  function listen<K extends keyof GlobalEventHandlersEventMap>(target: EventTarget, type: K,
    listener: (event: GlobalEventHandlersEventMap[K]) => void, options: AddEventListenerOptions = {}) {
    target.addEventListener(type, listener as EventListener, { ...options, signal: lifecycle.signal });
  }
  const { stations, lines, meta, visitedStations, coordinates, city, stationNotes, basemap, operatorsByStation, lineNames, neighbors, transportTransfers = {}, throughServices = [] } = data;
  // A same-origin or separately deployed proxy can be selected at build time.
  // The proxy keeps the upstream host out of browser requests while preserving
  // TileJSON-relative paths and the style's sprite and glyph resources.
  const configuredProxyBase = typeof import.meta.env.PUBLIC_TILE_PROXY_BASE === 'string'
    ? import.meta.env.PUBLIC_TILE_PROXY_BASE.trim().replace(/\/+$/, '')
    : '';
  const tileBase = configuredProxyBase || basemap.base;
  const tileJsonUrl = configuredProxyBase ? `${configuredProxyBase}/tiles/osm/tiles.json` : basemap.tileset;
  function lineTitle(id: string, fallback = id) {
    const number = id === '6b' ? '6 号线支线' : /^\d+$/.test(id) ? `${id} 号线` : fallback;
    return lineNames[id] ? `${number} / ${lineNames[id]}` : number;
  }
  const svg = document.querySelector<HTMLTemplateElement>('#metro-diagram-source')!.content.querySelector<SVGSVGElement>('svg')!;
  const workspace = document.querySelector<HTMLElement>('.map-workspace')!;
  const search = document.querySelector<HTMLInputElement>('#station-search')!;
  const results = document.querySelector<HTMLElement>('#search-results')!;
  const card = document.querySelector<HTMLElement>('#station-card')!;
  const nodes = [...svg.querySelectorAll<SVGGElement>('.station-hotspot')];
  const routeNodes = [...svg.querySelectorAll<SVGGElement>('[data-route]')];
  const labelNodes = [...svg.querySelectorAll<SVGGElement>('[data-label]')];
  const stationById = new Map(stations.map(s => [String(s.id), s]));
  const lineById = new Map(lines.map(l => [String(l.id), l]));
  const geographicBounds = city.geographicBounds;
  const visited = new Set(visitedStations);
  const geographicContainer = document.querySelector<HTMLElement>('#geographic-map')!;
  geographicContainer.setAttribute('aria-label', `${city.name}地铁地图，可拖动和缩放`);
  const mapStatus = document.querySelector<HTMLElement>('#map-status')!;
  let geographicMap = existingMap;
  let geographicLoad: Promise<void> | undefined;
  let geographicErrorLogged = false;
  let prefetchingTiles = false;
  const prefetchedTiles = new Set<string>();
  const geographicMarkers = new Map<string, SVGGElement>();
  let geographicOverlay: SVGSVGElement | undefined;
  const registration = registerDiagram(stations, coordinates, meta.width, data.diagramRegistration);
  const geographicCoordinates: Record<string, Coordinate> = registration.stationCoordinates;
  const homeNetworkBounds = networkBounds(Object.values(geographicCoordinates));
  const neighborOverlays = new Map<string, SVGSVGElement>();
  const neighborLinks = new Map([...document.querySelectorAll<HTMLAnchorElement>('[data-neighbor-city]')].map(link => [link.dataset.neighborCity!, link]));
  const cityPageCache = new Map<string, Promise<Document>>();
  let navigation: AbortController | undefined;
  let citySwitching = false;
  let exploringNeighbors = false;
  const geographicMode = () => workspace.dataset.mapMode === 'geographic';
  // Keep browser pinch zoom blocked even before MapLibre loads or while its
  // handlers are disabled for a city flight. Single-touch panel scrolling stays native.
  listen(workspace, 'touchmove', event => {
    if (event.touches.length > 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  // Safari also exposes browser pinch gestures separately from Touch Events.
  for (const type of ['gesturestart', 'gesturechange']) workspace.addEventListener(type, event => {
    if (event.cancelable) event.preventDefault();
  }, { passive: false, signal: lifecycle.signal });
  const coordinateFor = (id: string) => {
    const coordinate = geographicCoordinates[id];
    return coordinate && Number.isFinite(coordinate.lat) && Number.isFinite(coordinate.lon)
      && Math.abs(coordinate.lat) <= 90 && Math.abs(coordinate.lon) <= 180 ? coordinate : undefined;
  };
  let selected: string | null = null;
  let activeLine: string | null = null;
  function isThroughService(lineIds: string[]) {
    return !!activeLine && !lineIds.includes(activeLine)
      && throughServices.some(group => group.includes(activeLine!) && lineIds.some(id => group.includes(id)));
  }
  function updateLineEmphasis(element: SVGGElement, lineIds: string[]) {
    element.classList.toggle('dimmed', !!activeLine && !lineIds.includes(activeLine));
    element.classList.toggle('through-service', isThroughService(lineIds));
  }
  function requestCityPage(href: string, signal?: AbortSignal): Promise<Document> {
    const cached = cityPageCache.get(href);
    if (cached) return cached;
    const request = fetch(href, signal ? { signal } : undefined).then(async response => {
      if (!response.ok) throw new Error(`City page returned ${response.status}`);
      return new DOMParser().parseFromString(await response.text(), 'text/html');
    });
    cityPageCache.set(href, request);
    request.catch(() => { if (cityPageCache.get(href) === request) cityPageCache.delete(href); });
    return request;
  }
  function preloadCityPage(href: string) {
    if (href !== `${city.assetBase}/`) void requestCityPage(href).catch(() => undefined);
  }

  function updateVisitState() {
    nodes.forEach(node => node.classList.toggle('visited', visited.has(node.dataset.station!)));
    document.querySelector<HTMLElement>('#station-visit-status')!.hidden = !selected || !visited.has(selected);
    updateGeographicMarkers();
  }
  function updateLocationStatus() {
    const status = document.querySelector<HTMLElement>('#station-location-status')!;
    const station = selected ? stationById.get(selected) : undefined;
    const messages: string[] = [];
    if (station?.status === 'planned') messages.push('未开通');
    if (station?.status === 'suspended') messages.push('暂停运营');
    if (selected && geographicMode() && !coordinates[selected]) messages.push('暂无已核实的经纬度');
    status.textContent = messages.join(' · ');
    status.hidden = !messages.length;
  }
  function updateGeographicMarkers() {
    if (!geographicMap) return;
    const interactive = geographicMap.getZoom() >= 13;
    geographicContainer.classList.toggle('stations-disabled', !interactive);
    geographicContainer.classList.toggle('stations-compact', geographicMap.getZoom() < 12);
    geographicMarkers.forEach((element, id) => {
      const station = stationById.get(id)!;
      const included = !activeLine || station.lines.includes(activeLine);
      element.classList.toggle('filtered', !!activeLine && included);
      element.style.setProperty('--station-color', activeLine ? lineById.get(activeLine)?.color ?? '#245c43' : '#245c43');
      element.classList.toggle('excluded', !included);
      element.classList.toggle('through-service', isThroughService(station.lines));
      element.classList.toggle('visited', visited.has(id));
      element.classList.toggle('selected', selected === id);
      element.tabIndex = interactive && included ? 0 : -1;
      element.setAttribute('aria-disabled', String(!interactive || !included));
    });
  }
  function updateGeographicLines() {
    geographicOverlay?.querySelectorAll<SVGGElement>('[data-route]').forEach(route => {
      updateLineEmphasis(route, [route.dataset.route!]);
    });
    geographicOverlay?.querySelectorAll<SVGGElement>('[data-label]').forEach(label => {
      updateLineEmphasis(label, stationById.get(label.dataset.label!)?.lines ?? []);
    });
  }
  function positionGeographicOverlay() {
    if (!geographicMap || !geographicOverlay) return;
    const origin = geographicMap.project([registration.origin.lon, registration.origin.lat]);
    const east = geographicMap.project([registration.east.lon, registration.east.lat]);
    const scale = (east.x - origin.x) / meta.width;
    geographicOverlay.style.transform = `translate(${origin.x}px, ${origin.y}px) scale(${scale})`;
    for (const neighbor of neighbors) {
      const overlay = neighborOverlays.get(neighbor.id);
      if (!overlay) continue;
      const origin = geographicMap.project([neighbor.registration.origin.lon, neighbor.registration.origin.lat]);
      const east = geographicMap.project([neighbor.registration.east.lon, neighbor.registration.east.lat]);
      overlay.style.transform = `translate(${origin.x}px, ${origin.y}px) scale(${(east.x - origin.x) / neighbor.meta.width})`;
    }
    updateNeighborControls();
  }
  function boundsCenter(bounds: [[number, number], [number, number]]): [number, number] {
    return [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2];
  }
  function updateNeighborControls() {
    const enabled = geographicMode() && !!geographicMap && exploringNeighbors && !citySwitching;
    const viewport = { width: workspace.clientWidth, height: workspace.clientHeight };
    const home = enabled ? geographicMap!.project(boundsCenter(homeNetworkBounds)) : undefined;
    const northwest = enabled ? geographicMap!.project([geographicBounds[0][0], geographicBounds[1][1]]) : undefined;
    const southeast = enabled ? geographicMap!.project([geographicBounds[1][0], geographicBounds[0][1]]) : undefined;
    const boundary = northwest && southeast ? { left: northwest.x, top: northwest.y, right: southeast.x, bottom: southeast.y } : undefined;
    for (const neighbor of neighbors) {
      const link = neighborLinks.get(neighbor.id);
      if (!link) continue;
      const placement = enabled ? neighborEdge(viewport,
        geographicMap!.project(boundsCenter(neighbor.networkBounds)), home!,
        Object.values(neighbor.registration.stationCoordinates).map(point => geographicMap!.project([point.lon, point.lat])),
        link.classList.contains('is-visible'), boundary) : undefined;
      link.classList.toggle('is-visible', !!placement);
      link.tabIndex = placement ? 0 : -1;
      link.setAttribute('aria-hidden', String(!placement));
      if (placement) {
        link.dataset.edge = placement.edge;
        let position = placement.position;
      const tools = document.querySelector<HTMLElement>('.map-tools')!.getBoundingClientRect();
      const zoom = document.querySelector<HTMLElement>('.zoom-controls')!.getBoundingClientRect();
        const frame = workspace.getBoundingClientRect();
        // Leave room for search and view controls on narrow screens.
        if (placement.edge === 'top') {
          const half = link.offsetWidth / 2;
          const minimum = tools.right - frame.left + half + 12;
          const maximum = viewport.width - half - 12;
          if (minimum <= maximum) position = Math.min(maximum, Math.max(minimum, position / 100 * viewport.width)) / viewport.width * 100;
      } else if (placement.edge === 'left') {
        const half = link.offsetHeight / 2;
        position = Math.min(viewport.height - half - 12, Math.max(tools.bottom - frame.top + half + 12, position / 100 * viewport.height)) / viewport.height * 100;
      } else if (placement.edge === 'bottom') {
        const half = link.offsetWidth / 2;
        const minimum = half + 12, maximum = zoom.left - frame.left - half - 12;
        if (minimum <= maximum) position = Math.min(maximum, Math.max(minimum, position / 100 * viewport.width)) / viewport.width * 100;
      } else if (placement.edge === 'right') {
        const half = link.offsetHeight / 2;
        const minimum = half + 12, maximum = zoom.top - frame.top - half - 12;
        if (minimum <= maximum) position = Math.min(maximum, Math.max(minimum, position / 100 * viewport.height)) / viewport.height * 100;
        }
        link.style.setProperty('--edge-position', `${position}%`);
      } else if (document.activeElement === link) geographicMap?.getCanvas().focus({ preventScroll: true });
    }
  }
  function mapHandlers(map: MapLibreMap) {
    return [map.dragPan, map.scrollZoom, map.boxZoom, map.doubleClickZoom, map.keyboard, map.touchZoomRotate];
  }
  async function destinationCamera(map: MapLibreMap, target: MetroPayload): Promise<CameraOptions> {
    const { LngLat, LngLatBounds } = await import('maplibre-gl');
    const registered = registerDiagram(target.stations, target.coordinates, target.meta.width);
    const camera = map.cameraForBounds(networkBounds(Object.values(registered.stationCoordinates)), { padding: 40, maxZoom: Math.min(12, target.basemap.maxZoom) });
    // Constrain a clone, so calculating the destination never moves the live map.
    const transform = map.transform.clone();
    transform.setMinZoom(0);
    transform.setMaxZoom(target.basemap.maxZoom);
    transform.setMaxBounds(new LngLatBounds(target.city.geographicBounds));
    const constrained = transform.applyConstrain(LngLat.convert(camera?.center ?? target.city.center), camera?.zoom ?? 11);
    const final = transform.applyConstrain(constrained.center, constrained.zoom);
    return { center: final.center.toArray(), zoom: final.zoom, bearing: 0, pitch: 0 };
  }
  async function destinationCameraForNeighbor(map: MapLibreMap, target: NeighborCity): Promise<CameraOptions> {
    const { LngLat, LngLatBounds } = await import('maplibre-gl');
    const camera = map.cameraForBounds(target.networkBounds, { padding: 40, maxZoom: Math.min(12, target.maxZoom) });
    const transform = map.transform.clone();
    transform.setMinZoom(0);
    transform.setMaxZoom(target.maxZoom);
    transform.setMaxBounds(new LngLatBounds(target.geographicBounds));
    const fallbackCenter = [(target.networkBounds[0][0] + target.networkBounds[1][0]) / 2, (target.networkBounds[0][1] + target.networkBounds[1][1]) / 2] as [number, number];
    const constrained = transform.applyConstrain(LngLat.convert(camera?.center ?? fallbackCenter), camera?.zoom ?? 11);
    const final = transform.applyConstrain(constrained.center, constrained.zoom);
    return { center: final.center.toArray(), zoom: final.zoom, bearing: 0, pitch: 0 };
  }
  function flyToCity(map: MapLibreMap, camera: CameraOptions, signal: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      const finish = () => { map.off('moveend', finish); signal.removeEventListener('abort', cancel); resolve(); };
      const cancel = () => { map.off('moveend', finish); reject(signal.reason); };
      if (signal.aborted) { cancel(); return; }
      signal.addEventListener('abort', cancel, { once: true });
      map.once('moveend', finish);
      map.flyTo({ ...camera, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000 });
      if (!map.isMoving()) finish();
    });
  }
  async function navigateCity(href: string, push = true) {
    if (href === `${city.assetBase}/` && !citySwitching) return;
    if (citySwitching && push) return;
    navigation?.abort();
    geographicMap?.stop();
    const operation = new AbortController();
    navigation = operation;
    const timeout = window.setTimeout(() => operation.abort(new DOMException('City request timed out', 'TimeoutError')), 15000);
    citySwitching = true;
    workspace.classList.add('city-switching');
    workspace.querySelectorAll<HTMLElement>('.map-tools, .zoom-controls').forEach(control => control.inert = true);
    updateNeighborControls();
    closeCard();
    results.hidden = true;
    const map = geographicMap;
    const previous = map ? { center: map.getCenter().toArray(), zoom: map.getZoom(), minZoom: map.getMinZoom() } : undefined;
    if (map) for (const handler of mapHandlers(map)) handler.disable();
    try {
      const pageRequest = requestCityPage(href, operation.signal);
      // Handle rejection even while the destination camera is being calculated.
      void pageRequest.catch(() => undefined);
      // Start the page request and the cross-city flight together. Neighbor
      // metadata already contains the target bounds, so the animation does not
      // need to wait for the HTML response before moving.
      const targetNeighbor = neighbors.find(neighbor => neighbor.href === href);
      let camera = map && targetNeighbor ? await destinationCameraForNeighbor(map, targetNeighbor) : undefined;
      let flight: Promise<void> | undefined;
      if (map && camera) {
        map.setMaxBounds(null);
        map.setMinZoom(0);
        map.setMaxZoom(Math.max(basemap.maxZoom, targetNeighbor?.maxZoom ?? basemap.maxZoom));
        flight = flyToCity(map, camera, operation.signal);
      }
      const page = await pageRequest;
      const next = readCityPayload(page);
      if (`${next.city.assetBase}/` !== href || !page.querySelector('.map-workspace')) throw new Error('Invalid city page');
      if (map && !camera) camera = await destinationCamera(map, next);
      if (operation.signal.aborted) throw operation.signal.reason;
      if (map && camera && !flight) {
        // Only the locked switching animation may cross the city boundary.
        map.setMaxBounds(null);
        map.setMinZoom(0);
        map.setMaxZoom(Math.max(basemap.maxZoom, next.basemap.maxZoom));
        flight = flyToCity(map, camera, operation.signal);
      }
      if (flight) await flight;
      if (operation.signal.aborted) throw operation.signal.reason;
      installCity(page, next, map, camera, href, push);
    } catch (error) {
      if (lifecycle.signal.aborted || navigation !== operation) return;
      if (!operation.signal.aborted || operation.signal.reason?.name === 'TimeoutError') {
        mapStatus.textContent = '城市加载失败，请重试';
        mapStatus.hidden = false;
      }
      if (map && previous) {
        map.setMaxBounds(geographicBounds);
        map.setMaxZoom(basemap.maxZoom);
        map.setMinZoom(previous.minZoom);
        map.jumpTo(previous);
      }
      if (!push) history.replaceState(null, '', `${city.assetBase}/`);
    } finally {
      clearTimeout(timeout);
      if (!lifecycle.signal.aborted && navigation === operation) {
        citySwitching = false;
        workspace.classList.remove('city-switching');
        workspace.querySelectorAll<HTMLElement>('.map-tools, .zoom-controls').forEach(control => control.inert = false);
        if (map) {
          for (const handler of mapHandlers(map)) handler.enable();
          map.touchZoomRotate.disableRotation();
          map.keyboard.disableRotation();
        }
        updateNeighborControls();
      }
    }
  }
  function createGeographicOverlay() {
    // Copy the exact SVG geometry and typography, retaining every internal ratio.
    const overlay = svg.cloneNode(true) as SVGSVGElement;
    overlay.id = 'geographic-diagram';
    overlay.removeAttribute('hidden');
    overlay.removeAttribute('tabindex');
    overlay.setAttribute('viewBox', `0 0 ${meta.width} ${meta.height}`);
    overlay.style.width = `${meta.width}px`;
    overlay.style.height = `${meta.height}px`;
    overlay.querySelectorAll<SVGElement>('[id]').forEach(element => {
      const original = element.id;
      element.id = `geographic-${original}`;
      overlay.querySelectorAll<SVGElement>('[fill]').forEach(shape => {
        if (shape.getAttribute('fill') === `url(#${original})`) shape.setAttribute('fill', `url(#${element.id})`);
      });
    });
    overlay.querySelectorAll<SVGGElement>('.station-hotspot').forEach(element => {
      const id = element.dataset.station!;
      listen(element, 'click', () => {
        if (!geographicMap!.isMoving() && element.getAttribute('aria-disabled') === 'false') selectStation(id);
      });
      listen(element, 'keydown', event => {
        if ((event.key === 'Enter' || event.key === ' ') && element.getAttribute('aria-disabled') === 'false') {
          event.preventDefault(); selectStation(id);
        }
      });
      geographicMarkers.set(id, element);
    });
    // Interaction gating belongs to the map's zoom, not the copied vector view.
    overlay.classList.remove('stations-disabled');
    for (const neighbor of neighbors) {
      const template = document.querySelector<HTMLTemplateElement>(`template[data-neighbor-diagram="${neighbor.id}"]`)!;
      const preview = template.content.querySelector('svg')!.cloneNode(true) as SVGSVGElement;
      preview.style.width = `${neighbor.meta.width}px`;
      preview.style.height = `${neighbor.meta.height}px`;
      geographicMap!.getCanvasContainer().append(preview);
      neighborOverlays.set(neighbor.id, preview);
    }
    geographicMap!.getCanvasContainer().append(overlay);
    geographicOverlay = overlay;
    positionGeographicOverlay();
    updateGeographicLines();
  }
  function renderGeographicControls() {
    if (!geographicMap || !geographicMode()) return;
    const level = geographicMap.getZoom();
    document.querySelector('#zoom-level')!.textContent = `Z${Math.round(level)}`;
    document.querySelector<HTMLButtonElement>('#zoom-in')!.disabled = level >= geographicMap.getMaxZoom();
    document.querySelector<HTMLButtonElement>('#zoom-out')!.disabled = level <= geographicMap.getMinZoom();
    updateGeographicMarkers();
  }
  function resetGeographicMap(arrival?: CameraOptions) {
    if (!geographicMap) return;
    exploringNeighbors = false;
    // Recompute after a resize; maxBounds constrains the whole viewport.
    geographicMap.setMinZoom(0);
    const points = stations.flatMap(station => {
      const point = coordinateFor(station.id);
      return point ? [[point.lon, point.lat] as [number, number]] : [];
    });
    if (points.length) {
      const west = Math.min(...points.map(point => point[0]));
      const east = Math.max(...points.map(point => point[0]));
      const south = Math.min(...points.map(point => point[1]));
      const north = Math.max(...points.map(point => point[1]));
      const camera = geographicMap.cameraForBounds([[west, south], [east, north]], { padding: 40, maxZoom: 12 });
      if (camera) {
        if (!arrival) geographicMap.jumpTo(camera);
      }
    } else geographicMap.jumpTo({ center: city.center, zoom: 11 });
    geographicMap.setMinZoom(arrival?.zoom ?? geographicMap.getZoom());
    if (arrival) geographicMap.jumpTo(arrival);
    updateNeighborControls();
    renderGeographicControls();
  }
  function updateGeographicExtent() {
    if (!geographicMap) return;
    const atOverview = geographicMap.getZoom() <= geographicMap.getMinZoom() + .4;
    const current = geographicMap.getCenter();
    const zoom = geographicMap.getZoom();
    const exploring = exploringNeighbors;
    resetGeographicMap();
    exploringNeighbors = exploring;
    if (!atOverview) geographicMap.jumpTo({ center: current, zoom });
    else updateNeighborControls();
  }
  function attachMapEvents(map: MapLibreMap) {
    subscriptions.push(map.on('error', event => {
      if (!geographicErrorLogged) console.warn('底图资源请求失败', event.error);
      geographicErrorLogged = true;
    }));
    subscriptions.push(map.on('zoom', renderGeographicControls));
    subscriptions.push(map.on('movestart', event => {
      if (event.originalEvent) exploringNeighbors = true;
    }));
    subscriptions.push(map.on('move', positionGeographicOverlay));
    subscriptions.push(map.on('resize', updateGeographicExtent));
    subscriptions.push(map.on('idle', () => { void prefetchSurroundingTiles(map); }));
    subscriptions.push(map.on('load', () => { mapStatus.hidden = true; }));
  }
  async function prefetchSurroundingTiles(map: MapLibreMap) {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (prefetchingTiles || lifecycle.signal.aborted || !geographicMode() || citySwitching || connection?.saveData) return;
    const limit = window.matchMedia('(max-width: 600px)').matches ? 8 : 16;
    const bounds = map.getBounds().toArray().flat();
    const urls = Object.values(map.getStyle()?.sources ?? {}).flatMap(source => source.type === 'vector'
      ? surroundingTileUrls(source, bounds, map.getZoom(), limit) : []).filter(url => !prefetchedTiles.has(url)).slice(0, limit);
    if (!urls.length) return;
    prefetchingTiles = true;
    // Warm the browser's HTTP cache only after visible tiles finish. No extra
    // map, SVG layer or decoded off-screen tiles are created.
    const worker = async () => {
      while (urls.length && !lifecycle.signal.aborted && geographicMode() && !citySwitching && !map.isMoving()) {
        const url = urls.shift()!;
        prefetchedTiles.add(url);
        if (prefetchedTiles.size > 256) prefetchedTiles.delete(prefetchedTiles.values().next().value!);
        try {
          const response = await fetch(url, { cache: 'force-cache', signal: AbortSignal.any([lifecycle.signal, AbortSignal.timeout(8000)]) });
          if (!response.ok) { prefetchedTiles.delete(url); break; }
          await response.arrayBuffer();
        } catch { prefetchedTiles.delete(url); break; }
      }
    };
    try { await Promise.all([worker(), worker()]); }
    finally { prefetchingTiles = false; }
  }
  async function loadGeographicMap() {
    if (geographicMap) {
      if (!geographicOverlay) {
        geographicMap.setMinZoom(0);
        geographicMap.setMaxZoom(basemap.maxZoom);
        geographicMap.setMaxBounds(geographicBounds);
        attachMapEvents(geographicMap);
        createGeographicOverlay();
        resetGeographicMap(initialCamera);
        for (const handler of mapHandlers(geographicMap)) handler.enable();
        geographicMap.touchZoomRotate.disableRotation();
        geographicMap.keyboard.disableRotation();
      }
      geographicMap.resize();
      mapStatus.hidden = true;
      renderGeographicControls();
      updateNeighborControls();
      return;
    }
    if (!geographicLoad) {
      mapStatus.textContent = '地图加载中…';
      mapStatus.hidden = false;
      geographicLoad = (async () => {
        const [{ default: maplibregl }, { osm, inlineSources }] = await Promise.all([
          import('maplibre-gl'), import('@versatiles/style'),
        ]);
        const style = await inlineSources(osm({
          theme: basemap.theme as 'muted',
          projection: 'mercator',
          sky: false,
          features: { buildings: 'flat', terrain: false, hillshade: false },
          colors: {
            background: '#ffffff', water: '#6da9e5',
            natureWood: '#59e19d', natureGrass: '#59e19d', naturePark: '#59e19d', natureLeisure: '#59e19d',
            areaResidential: '#ffffff', areaCommercial: '#ffffff', areaIndustrial: '#ffffff',
            building: '#e4e6e5', buildingBg: '#f0f1f0',
            roadStreet: '#e3e5e4', roadStreetBg: '#f5f6f5',
            roadMotorway: '#d4d9d7', roadMotorwayBg: '#f3f4f3',
            roadTrunk: '#dce0de', roadTrunkBg: '#f4f5f4',
            label: '#333a36', labelHalo: '#ffffff',
          },
          layers: { roads: { paths: false, footway: false, steps: false }, pois: false, markings: false, transit: false, buildings: true, sites: false, airport: false, boundaries: false, land: { urban: false, agriculture: false }, labels: { streets: false, addresses: false } },
          urls: {
            base: tileBase, osm: tileJsonUrl,
            ...(configuredProxyBase ? {
              sprite: [{ id: 'base', url: `${configuredProxyBase}/tiles/assets/sprites/base` }],
              glyphsPattern: `${configuredProxyBase}/tiles/assets/glyphs/{fontstack}/{range}.pbf`,
            } : {}),
          },
        }));
        for (const layer of style.layers) {
          if (layer.type === 'line' && layer.id.includes('street-')) {
            const major = /motorway|trunk|primary/.test(layer.id);
            layer.minzoom = Math.max(layer.minzoom ?? 0, major ? 10 : 12);
            layer.paint = { ...layer.paint, 'line-opacity': .55 };
          }
        }
        if (lifecycle.signal.aborted || !geographicMode()) return;
        geographicMap = new maplibregl.Map({
          container: geographicContainer,
          style: style as unknown as StyleSpecification,
          center: initialCamera?.center ?? city.center,
          zoom: initialCamera?.zoom ?? 11,
          minZoom: 0,
          maxZoom: basemap.maxZoom,
          maxBounds: geographicBounds,
          dragRotate: false,
          touchPitch: false,
          pitchWithRotate: false,
          attributionControl: false,
          // Retain more recently visited regions, with a bounded cache on
          // narrow screens, and let lower-zoom tiles finish during zooming.
          maxTileCacheZoomLevels: 8,
          maxTileCacheSize: window.matchMedia('(max-width: 600px)').matches ? 128 : 256,
          cancelPendingTileRequestsWhileZooming: false,
        });
        geographicMap.touchZoomRotate.disableRotation();
        geographicMap.keyboard.disableRotation();
        geographicMap.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: basemap.attribution }), 'bottom-right');
        attachMapEvents(geographicMap);
        createGeographicOverlay();
        resetGeographicMap(initialCamera);
        mapStatus.hidden = true;
        const selectedPoint = selected ? coordinateFor(selected) : undefined;
        if (selectedPoint) geographicMap.jumpTo({ center: [selectedPoint.lon, selectedPoint.lat], zoom: basemap.maxZoom });
        renderGeographicControls();
      })().catch(error => {
        if (lifecycle.signal.aborted) return;
        console.error('真实地图初始化失败', error);
        try { geographicMap?.remove(); }
        catch { /* Keep the original initialization error and restore retry state. */ }
        geographicMap = undefined;
        geographicMarkers.clear();
        geographicOverlay = undefined;
        neighborOverlays.clear();
        updateNeighborControls();
        mapStatus.textContent = '地图加载失败，请重试';
        mapStatus.hidden = !geographicMode();
      }).finally(() => { geographicLoad = undefined; });
    }
    await geographicLoad;
  }
  function closeCard() {
    card.hidden = true;
    selected = null;
    nodes.forEach(n => n.classList.remove('selected'));
    updateVisitState();
    updateLocationStatus();
  }
  function selectStation(id: string, locate = false) {
    const station = stationById.get(id);
    if (!station) return;
    selected = id;
    nodes.forEach(n => n.classList.toggle('selected', n.dataset.station === id));
    document.querySelector('#station-name')!.textContent = station.name;
    document.querySelector('#station-english')!.textContent = station.englishName;
    const note = document.querySelector<HTMLElement>('#station-note')!;
    note.textContent = (stationNotes as Record<string, string>)[id]?.trim() ?? '';
    note.hidden = !note.textContent;
    const tags = document.querySelector('#station-lines')!;
    tags.replaceChildren(...station.lines.map(lineId => {
      const line = lineById.get(String(lineId));
      const image = document.createElement('img');
      image.className = 'line-badge';
      image.src = `${city.assetBase}/lines/${lineId}.svg`;
      image.alt = lineTitle(String(lineId), line?.name);
      image.title = image.alt;
      const badgeSize = data.lineBadgeSizes[lineId];
      image.width = badgeSize.width;
      image.height = badgeSize.height;
      return image;
    }), ...(data.externalLinesByStation?.[id] ?? []).map(line => {
      const image = document.createElement('img');
      image.className = 'line-badge';
      image.src = line.badge;
      image.alt = line.name;
      image.title = line.name;
      image.height = 100;
      return image;
    }));
    const transferSection = document.querySelector<HTMLElement>('#station-transfers')!;
    const destinations = [...new Set((transportTransfers[id] ?? []).map(transfer =>
      transfer.mode === 'gdIntercity' ? `${transfer.destination}（城际站）` : transfer.destination))];
    transferSection.hidden = !destinations.length;
    transferSection.textContent = destinations.length ? `可换乘：${destinations.join('、')}` : '';
    const operatorList = document.querySelector<HTMLElement>('#station-operators')!;
    const stationCompanies = operatorsByStation[station.id] ?? [];
    operatorList.hidden = !stationCompanies.length;
    operatorList.replaceChildren(...stationCompanies.map(operator => {
      const link = document.createElement('a');
      link.href = operator.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = operator.company;
      link.setAttribute('aria-label', operator.company);
      link.dataset.operator = operator.id;
      const image = document.createElement('img');
      image.src = operator.logo;
      image.alt = operator.name;
      link.append(image);
      return link;
    }));
    card.hidden = false;
    updateVisitState();
    updateLocationStatus();
    results.hidden = true;
    if (locate) {
      filterLine(null);
      const point = coordinateFor(id);
      if (point) geographicMap?.jumpTo({ center: [point.lon, point.lat], zoom: basemap.maxZoom });
      search.blur();
    }
  }
  function filterLine(id: string | null) {
    activeLine = id;
    const line = id ? lineById.get(id) : undefined;
    nodes.forEach(node => {
      const station = stationById.get(node.dataset.station!);
      const included = !id || !!station?.lines.some(value => String(value) === id);
      node.classList.toggle('filtered', !!id && included);
      node.classList.toggle('excluded', !included);
      node.classList.toggle('through-service', isThroughService(station?.lines ?? []));
      node.style.setProperty('--station-color', line?.color ?? '#245c43');
    });
    document.querySelectorAll<HTMLButtonElement>('.line-choice').forEach(button => {
      const active = (button.dataset.line ?? null) === id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    document.querySelector('#line-count')!.textContent = line?.name ?? '全部';
    routeNodes.forEach(route => updateLineEmphasis(route, [route.dataset.route!]));
    labelNodes.forEach(label => {
      const station = stationById.get(label.dataset.label!);
      updateLineEmphasis(label, station?.lines ?? []);
    });
    if (selected && id && !stationById.get(selected)?.lines.some(value => String(value) === id)) closeCard();
    updateGeographicMarkers();
    updateGeographicLines();
  }

  listen(search, 'input', () => {
    const query = search.value.trim();
    results.replaceChildren();
    if (!query) { results.hidden = true; return; }
    const matches = stations.filter(s => s.name.includes(query) || s.englishName.toLowerCase().includes(query.toLowerCase()) || s.aliases?.some(alias => alias.toLowerCase().includes(query.toLowerCase()))).sort((a, b) => Number(b.name === query) - Number(a.name === query)).slice(0, 12);
    matches.forEach(station => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.textContent = station.name;
      const dots = document.createElement('span');
      dots.className = 'result-line';
      station.lines.forEach(id => { const dot = document.createElement('i'); dot.style.background = lineById.get(String(id))?.color ?? '#67736e'; dots.append(dot); });
      button.append(dots);
      listen(button, 'click', () => { search.value = station.name; selectStation(String(station.id), true); });
      results.append(button);
    });
    if (!matches.length) { const empty = document.createElement('div'); empty.className = 'search-empty'; empty.textContent = '没有找到这个站点'; results.append(empty); }
    results.hidden = false;
  });
  listen(search, 'keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector<HTMLButtonElement>('button')?.focus(); }
    if (event.key === 'Enter') results.querySelector<HTMLButtonElement>('button')?.click();
  });
  listen(results, 'keydown', event => {
    const buttons = [...results.querySelectorAll<HTMLButtonElement>('button')];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); buttons[(index + 1) % buttons.length]?.focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); if (index <= 0) search.focus(); else buttons[index - 1]?.focus(); }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-line]').forEach(button => listen(button, 'click', () => filterLine(activeLine === button.dataset.line ? null : button.dataset.line!)));
  for (const neighbor of neighbors.filter(neighbor => neighbor.href)) listen(neighborLinks.get(neighbor.id)!, 'click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !geographicMode() || !geographicMap) return;
    event.preventDefault();
    void navigateCity(neighbor.href!);
  });
  document.querySelectorAll<HTMLAnchorElement>('.city-choice, [data-neighbor-city]').forEach(link => {
    const href = new URL(link.href, location.href).pathname;
    listen(link, 'pointerenter', () => preloadCityPage(href));
    listen(link, 'focus', () => preloadCityPage(href));
  });

  listen(document.querySelector('#close-card')!, 'click', closeCard);
  listen(document.querySelector('#zoom-in')!, 'click', () => geographicMap?.zoomIn());
  listen(document.querySelector('#zoom-out')!, 'click', () => geographicMap?.zoomOut());
  listen(document.querySelector('#reset-map')!, 'click', () => {
    if (geographicMap) resetGeographicMap();
    else void loadGeographicMap();
  });

  listen(document, 'pointerdown', event => { if (!(event.target as Element).closest('.search-panel')) results.hidden = true; });
  listen(document, 'keydown', event => {
    if (citySwitching) return;
    if (event.key === 'Escape') { closeCard(); results.hidden = true; }
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes((event.target as Element).tagName)) { event.preventDefault(); search.focus(); }
    if (event.target === geographicMap?.getCanvas() && event.key === '0') {
      event.preventDefault(); resetGeographicMap();
    }
  });
  const resizeObserver = new ResizeObserver(() => { geographicMap?.resize(); });
  resizeObserver.observe(workspace);
  updateVisitState();
  void loadGeographicMap();

  return {
    navigate: navigateCity,
    dispose(keepMap?: MapLibreMap) {
      lifecycle.abort();
      navigation?.abort();
      subscriptions.forEach(subscription => subscription.unsubscribe());
      resizeObserver.disconnect();
      geographicOverlay?.remove();
      neighborOverlays.forEach(overlay => overlay.remove());
      if (geographicMap && geographicMap !== keepMap) geographicMap.remove();
    },
  };
}

function readCityPayload(page: Document): MetroPayload {
  const source = page.querySelector('#metro-city-data')?.textContent;
  if (!source) throw new Error('Missing city data');
  const data = JSON.parse(source) as MetroPayload;
  if (!data.city || !Array.isArray(data.stations) || !Array.isArray(data.lines)
    || !['shenzhen', 'dongguan', 'nanning', 'kunming', 'hangzhou', 'shaoxing', 'chengdu'].includes(data.city.id)) throw new Error('Invalid city data');
  return data;
}
function installCity(page: Document, data: MetroPayload, map: MapLibreMap | undefined, camera: CameraOptions | undefined, href: string, push: boolean) {
  const workspace = document.importNode(page.querySelector('.map-workspace')!, true);
  workspace.querySelectorAll('script').forEach(script => script.remove());
  activeCity.dispose(map);
  if (map) {
    map.getContainer().hidden = false;
    workspace.querySelector('#geographic-map')!.replaceWith(map.getContainer());
  }
  document.querySelector('main')!.replaceChildren(workspace);
  document.querySelector('.brand-city')!.textContent = data.city.name;
  document.querySelector('.visit-summary')!.replaceChildren(...[...page.querySelector('.visit-summary')!.childNodes].map(node => document.importNode(node, true)));
  document.querySelector('#city-menu nav')!.replaceChildren(...[...page.querySelector('#city-menu nav')!.childNodes].map(node => document.importNode(node, true)));
  document.title = page.title;
  document.querySelector('meta[name="description"]')!.setAttribute('content', page.querySelector('meta[name="description"]')!.getAttribute('content')!);
  window.__metroData = data;
  if (push && location.pathname !== href) history.pushState(null, '', href);
  activeCity = mountCity(data, map, camera);
}

window.__metroData = readCityPayload(document);
let activeCity = mountCity(window.__metroData);
document.addEventListener('click', event => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('.city-choice');
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  document.querySelector<HTMLDialogElement>('#city-menu')!.close();
  void activeCity.navigate(new URL(link.href).pathname);
});
window.addEventListener('popstate', () => {
  if (['/', '/dongguan/', '/nanning/', '/kunming/', '/hangzhou/', '/shaoxing/', '/chengdu/'].includes(location.pathname)) void activeCity.navigate(location.pathname, false);
});
