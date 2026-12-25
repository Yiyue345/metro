import type { CameraOptions, Map as MapLibreMap, StyleSpecification, Subscription } from 'maplibre-gl';
import type { Coordinate } from '../data/metro-city';
import { networkBounds } from '../data/neighbor-navigation.mjs';
import { surroundingTileUrls } from '../data/tile-prefetch.mjs';
import { cityListener, requireElement, type MetroPayload } from './map-dom';
import { getTheme, subscribeTheme, type ThemeMode } from './theme';

type StyleModule = typeof import('@versatiles/style');
type OsmTheme = 'muted' | 'muted-dark' | 'colorful' | 'colorful-dark' | 'natural' | 'natural-dark' | 'gray' | 'gray-dark' | 'toner' | 'toner-dark';

const appliedThemes = new WeakMap<MapLibreMap, ThemeMode>();
const styleCache = new Map<string, Promise<StyleSpecification>>();
let styleModulePromise: Promise<StyleModule> | undefined;

function loadStyleModule() {
  return styleModulePromise ??= import('@versatiles/style');
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function scaleOpacityExpression(opacity: unknown, factor: number): unknown {
  if (typeof opacity === 'number') return Number((opacity * factor).toFixed(2));
  if (Array.isArray(opacity) && opacity[0] === 'interpolate' && opacity.length >= 5) {
    const scaled = [...opacity];
    for (let index = 4; index < scaled.length; index += 2) {
      if (typeof scaled[index] === 'number') {
        scaled[index] = Number(((scaled[index] as number) * factor).toFixed(2));
      }
    }
    return scaled;
  }
  return factor;
}

function resolveOsmTheme(themeName: string, mode: ThemeMode): OsmTheme {
  const base = themeName.replace(/-dark$/, '');
  return (mode === 'dark' ? `${base}-dark` : base) as OsmTheme;
}

const LIGHT_COLORS = {
  background: '#f5f7f4',
  water: '#92c0eb',
  natureWood: '#8fd6ac',
  natureGrass: '#9bddb6',
  naturePark: '#8fd6ac',
  natureLeisure: '#9bddb6',
  areaResidential: '#f5f7f4',
  areaCommercial: '#f5f7f4',
  areaIndustrial: '#f5f7f4',
  building: '#d2d8d5',
  buildingBg: '#e3e7e5',
  roadStreet: '#cfd6d3',
  roadStreetBg: '#e8ecea',
  roadMotorway: '#b6c1bc',
  roadMotorwayBg: '#dce2df',
  roadTrunk: '#c2ccc7',
  roadTrunkBg: '#e1e6e4',
  label: '#48544f',
  labelHalo: '#f5f7f4',
};

const DARK_COLORS = {
  background: '#111716',
  water: '#172736',
  natureWood: '#15251f',
  natureGrass: '#15251f',
  naturePark: '#15251f',
  natureLeisure: '#15251f',
  areaResidential: '#111716',
  areaCommercial: '#111716',
  areaIndustrial: '#111716',
  building: '#1a2321',
  buildingBg: '#151d1b',
  roadStreet: '#232e2b',
  roadStreetBg: '#17201e',
  roadMotorway: '#2f3d39',
  roadMotorwayBg: '#1b2421',
  roadTrunk: '#293632',
  roadTrunkBg: '#192220',
  label: '#8fa39b',
  labelHalo: '#111716',
};

function createTilePrefetch(signal: AbortSignal, isSwitching: () => boolean) {
  const prefetchedTiles = new Set<string>();
  let prefetching = false;
  return async (map: MapLibreMap) => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (prefetching || signal.aborted || isSwitching() || connection?.saveData) return;
    const limit = window.matchMedia('(max-width: 600px)').matches ? 8 : 16;
    const bounds = map.getBounds().toArray().flat();
    const urls = Object.values(map.getStyle()?.sources ?? {}).flatMap(source => source.type === 'vector'
      ? surroundingTileUrls(source, bounds, map.getZoom(), limit) : []);
    const queue = [...new Set(urls)].filter(url => !prefetchedTiles.has(url)).slice(0, limit);
    if (!queue.length) return;
    prefetching = true;
    // Warm the HTTP cache after visible tiles finish, without decoding off-screen tiles.
    const worker = async () => {
      while (!signal.aborted && !isSwitching() && !map.isMoving()) {
        const url = queue.shift();
        if (!url) return;
        prefetchedTiles.add(url);
        const oldest = prefetchedTiles.values().next().value;
        if (prefetchedTiles.size > 256 && oldest) prefetchedTiles.delete(oldest);
        try {
          const response = await fetch(url, { cache: 'force-cache', signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
          if (!response.ok) {
            prefetchedTiles.delete(url);
            return;
          }
          await response.arrayBuffer();
        } catch {
          prefetchedTiles.delete(url);
          return;
        }
      }
    };
    try { await Promise.all([worker(), worker()]); }
    finally { prefetching = false; }
  };
}

function createBasemapStyle(basemap: MetroPayload['basemap'], osmStyle: StyleModule, mode: ThemeMode): Promise<StyleSpecification> {
  const configuredProxyBase = typeof import.meta.env.PUBLIC_TILE_PROXY_BASE === 'string'
    ? import.meta.env.PUBLIC_TILE_PROXY_BASE.trim().replace(/\/+$/, '')
    : '';
  const tileBase = configuredProxyBase || basemap.base;
  const tileJsonUrl = configuredProxyBase ? `${configuredProxyBase}/tiles/osm/tiles.json` : basemap.tileset;
  const cacheKey = `${tileBase}|${tileJsonUrl}|${basemap.theme}|${mode}`;
  const cached = styleCache.get(cacheKey);
  if (cached) return cached;

  const build = (async () => {
    const { osm, inlineSources } = osmStyle;
    const style = await inlineSources(osm({
      theme: resolveOsmTheme(basemap.theme, mode),
      projection: 'mercator',
      sky: false,
      features: { buildings: 'flat', terrain: false, hillshade: false },
      colors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS,
      layers: {
        roads: { paths: false, footway: false, steps: false },
        pois: false,
        markings: false,
        transit: false,
        buildings: true,
        sites: false,
        airport: false,
        boundaries: false,
        land: { urban: false, agriculture: false },
        labels: { streets: false, addresses: false },
      },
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
        layer.paint = { ...layer.paint, 'line-opacity': mode === 'dark' ? 0.65 : 0.72 };
        continue;
      }
      if (layer.type === 'symbol') {
        const paint = { ...(layer.paint ?? {}) } as Record<string, unknown>;
        let factor = 0.72;
        if (/(?:neighbourhood|hamlet|water-area-small|water-stream)$/.test(layer.id)) {
          layer.minzoom = Math.max(layer.minzoom ?? 0, 15);
          factor = 0.42;
        } else if (/(?:quarter|village)$/.test(layer.id)) {
          layer.minzoom = Math.max(layer.minzoom ?? 0, 14);
          factor = 0.45;
        } else if (/(?:suburb|town)$/.test(layer.id)) {
          factor = 0.48;
        }
        paint['text-opacity'] = scaleOpacityExpression(paint['text-opacity'], factor);
        if (paint['icon-opacity'] !== undefined) {
          paint['icon-opacity'] = scaleOpacityExpression(paint['icon-opacity'], factor);
        }
        layer.paint = paint as typeof layer.paint;
      }
    }
    return style as unknown as StyleSpecification;
  })();

  styleCache.set(cacheKey, build);
  void build.catch(() => styleCache.delete(cacheKey));
  return build;
}

export function setMapHandlers(map: MapLibreMap, enabled: boolean) {
  const handlers = [map.dragPan, map.scrollZoom, map.boxZoom, map.doubleClickZoom, map.keyboard, map.touchZoomRotate];
  for (const handler of handlers) {
    if (enabled) handler.enable();
    else handler.disable();
  }
  if (enabled) {
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
  }
}

interface MapHooks {
  attach(map: MapLibreMap): void;
  detach(): void;
  move(map: MapLibreMap, exploring: boolean): void;
  zoom(level: number): void;
  selectedStation(): string | null;
  isSwitching(): boolean;
}

export function overviewPadding(city: MetroPayload['city']) {
  const mobile = window.matchMedia('(max-width: 600px)').matches;
  return city.overviewPadding?.[mobile ? 'mobile' : 'desktop'];
}

export function createBasemap(
  workspace: HTMLElement, container: HTMLElement, status: HTMLElement, data: MetroPayload,
  coordinates: Record<string, Coordinate>, signal: AbortSignal, hooks: MapHooks,
  existingMap?: MapLibreMap, initialCamera?: CameraOptions,
) {
  const { city, basemap } = data;
  const { geographicBounds } = city;
  const subscriptions: Subscription[] = [];
  const listen = cityListener(signal);
  const prefetchTiles = createTilePrefetch(signal, hooks.isSwitching);
  const zoomLevel = requireElement(workspace, '#zoom-level');
  const zoomIn = requireElement<HTMLButtonElement>(workspace, '#zoom-in');
  const zoomOut = requireElement<HTMLButtonElement>(workspace, '#zoom-out');
  let map = existingMap;
  let loading: Promise<void> | undefined;
  let exploring = false;
  let errorLogged = false;
  let themeRevision = 0;

  function coordinateFor(id: string) {
    const coordinate = coordinates[id];
    return coordinate && Number.isFinite(coordinate.lat) && Number.isFinite(coordinate.lon)
      && Math.abs(coordinate.lat) <= 90 && Math.abs(coordinate.lon) <= 180 ? coordinate : undefined;
  }
  const points = data.stations.flatMap(station => {
    const point = coordinateFor(station.id);
    return point ? [point] : [];
  });
  const overviewBounds = points.length ? networkBounds(points) : undefined;

  function renderControls() {
    if (!map) return;
    const level = map.getZoom();
    zoomLevel.textContent = `Z${Math.round(level)}`;
    zoomIn.disabled = level >= map.getMaxZoom();
    zoomOut.disabled = level <= map.getMinZoom();
    hooks.zoom(level);
  }
  function renderPosition() {
    if (map) hooks.move(map, exploring);
  }
  async function syncTheme(mode: ThemeMode) {
    const revision = ++themeRevision;
    if (!map || appliedThemes.get(map) === mode) return;
    try {
      const styleModule = await loadStyleModule();
      const style = await createBasemapStyle(basemap, styleModule, mode);
      if (signal.aborted || revision !== themeRevision || !map) return;
      appliedThemes.set(map, mode);
      map.setStyle(style);
      renderPosition();
    } catch (error) {
      if (!signal.aborted) console.warn('底图主题切换失败', error);
    }
  }
  function reset(arrival?: CameraOptions) {
    if (!map) return;
    exploring = false;
    map.setMinZoom(0);
    if (arrival) {
      map.setMinZoom(arrival.zoom ?? map.getZoom());
      map.jumpTo(arrival);
    } else {
      const topPadding = window.matchMedia('(max-width: 600px)').matches ? 80 : 96;
      const camera = overviewBounds && map.cameraForBounds(overviewBounds, {
        padding: overviewPadding(city) ?? { top: topPadding, right: 40, bottom: 44, left: 40 }, maxZoom: 12,
      });
      if (camera) map.jumpTo(camera);
      else if (!overviewBounds) map.jumpTo({ center: city.center, zoom: 11 });
      map.setMinZoom(map.getZoom());
    }
    renderPosition();
    renderControls();
  }
  function updateExtent() {
    if (!map || hooks.isSwitching()) return;
    const atOverview = map.getZoom() <= map.getMinZoom() + .4;
    const current = map.getCenter();
    const zoom = map.getZoom();
    const wasExploring = exploring;
    reset();
    exploring = wasExploring;
    if (!atOverview) map.jumpTo({ center: current, zoom });
    renderPosition();
  }
  function attachEvents(instance: MapLibreMap) {
    subscriptions.push(
      instance.on('error', event => {
        if (!errorLogged) console.warn('底图资源请求失败', event.error);
        errorLogged = true;
      }),
      instance.on('zoom', renderControls),
      instance.on('movestart', event => {
        if (event.originalEvent) exploring = true;
      }),
      instance.on('move', renderPosition),
      instance.on('resize', updateExtent),
      instance.on('idle', () => { void prefetchTiles(instance); }),
      instance.on('load', () => { status.hidden = true; }),
    );
  }
  function clearSubscriptions() {
    for (const subscription of subscriptions.splice(0)) subscription.unsubscribe();
  }
  function locate(id: string, targetZoom?: number) {
    const point = coordinateFor(id);
    if (!point || !map) return;
    const mobileZoom = workspace.clientWidth <= 600 ? data.stations.find(station => station.id === id)?.mobileLocateZoom : undefined;
    const zoom = Math.min(basemap.maxZoom, targetZoom ?? basemap.maxZoom, mobileZoom ?? basemap.maxZoom);
    map.easeTo({
      center: [point.lon, point.lat],
      zoom,
      duration: prefersReducedMotion() ? 0 : 360,
    });
  }
  function fitStations(stationIds: string[]) {
    if (!map) return;
    const stationPoints = stationIds.flatMap(id => {
      const point = coordinateFor(id);
      return point ? [point] : [];
    });
    if (!stationPoints.length) return;
    const duration = prefersReducedMotion() ? 0 : 420;
    const maxZoom = Math.min(13.5, basemap.maxZoom);
    if (stationPoints.length === 1) {
      map.easeTo({ center: [stationPoints[0].lon, stationPoints[0].lat], zoom: maxZoom, duration });
      return;
    }
    const mobile = window.matchMedia('(max-width: 600px)').matches;
    const padding = mobile
      ? { top: 112, right: 24, bottom: 84, left: 24 }
      : { top: 96, right: 52, bottom: 68, left: Math.min(312, Math.max(48, Math.round(workspace.clientWidth * 0.34))) };
    const camera = map.cameraForBounds(networkBounds(stationPoints), { padding, maxZoom });
    if (camera) map.easeTo({ ...camera, duration });
  }
  async function load() {
    if (loading) return loading;
    status.textContent = '地图加载中…';
    status.hidden = false;
    loading = (async () => {
      const theme = getTheme();
      if (existingMap && map === existingMap) {
        map.setMinZoom(0);
        map.setMaxZoom(basemap.maxZoom);
        map.setMaxBounds(geographicBounds);
        attachEvents(map);
        hooks.attach(map);
        reset(initialCamera);
        setMapHandlers(map, true);
        map.resize();
        if (appliedThemes.get(map) !== theme) void syncTheme(theme);
      } else {
        const [{ default: maplibregl }, styleModule] = await Promise.all([
          import('maplibre-gl'), loadStyleModule(),
        ]);
        if (signal.aborted) return;
        const currentTheme = getTheme();
        const style = await createBasemapStyle(basemap, styleModule, currentTheme);
        if (signal.aborted) return;
        const instance = new maplibregl.Map({
          container,
          style,
          center: initialCamera?.center ?? city.center,
          zoom: initialCamera?.zoom ?? 11,
          minZoom: 0,
          maxZoom: basemap.maxZoom,
          maxBounds: geographicBounds,
          dragRotate: false,
          touchPitch: false,
          pitchWithRotate: false,
          attributionControl: false,
          // Bound the cache on narrow screens and let lower-zoom tiles finish.
          maxTileCacheZoomLevels: 8,
          maxTileCacheSize: window.matchMedia('(max-width: 600px)').matches ? 128 : 256,
          cancelPendingTileRequestsWhileZooming: false,
        });
        map = instance;
        appliedThemes.set(map, currentTheme);
        map.touchZoomRotate.disableRotation();
        map.keyboard.disableRotation();
        map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: basemap.attribution }), 'bottom-right');
        attachEvents(map);
        hooks.attach(map);
        reset(initialCamera);
        const selected = hooks.selectedStation();
        if (selected) locate(selected);
        if (hooks.isSwitching()) setMapHandlers(map, false);
        if (getTheme() !== currentTheme) void syncTheme(getTheme());
      }
      status.hidden = true;
      renderPosition();
      renderControls();
    })().catch(error => {
      if (signal.aborted) return;
      console.error('真实地图初始化失败', error);
      clearSubscriptions();
      hooks.detach();
      try { map?.remove(); }
      catch { /* Restore retry state even if MapLibre cleanup fails. */ }
      map = undefined;
      status.textContent = '地图加载失败，请重试';
      status.hidden = false;
    }).finally(() => { loading = undefined; });
    return loading;
  }

  subscribeTheme(nextTheme => { void syncTheme(nextTheme); }, signal);

  container.setAttribute('aria-label', `${city.name}地铁地图，可拖动和缩放`);
  listen(zoomIn, 'click', () => map?.zoomIn());
  listen(zoomOut, 'click', () => map?.zoomOut());
  listen(requireElement(workspace, '#reset-map'), 'click', () => {
    if (map) reset();
    else void load();
  });
  listen(document, 'keydown', event => {
    if (!hooks.isSwitching() && event.key === '0' && event.target === map?.getCanvas()) {
      event.preventDefault();
      reset();
    }
  });
  const observer = new ResizeObserver(() => map?.resize());
  observer.observe(workspace);

  return {
    load, locate, fitStations, renderPosition,
    get map() { return map; },
    dispose(keepMap?: MapLibreMap) {
      observer.disconnect();
      clearSubscriptions();
      hooks.detach();
      if (map && map !== keepMap) map.remove();
    },
  };
}
