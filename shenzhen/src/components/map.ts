import type { CameraOptions, Map as MapLibreMap } from 'maplibre-gl';
import { registerDiagram } from '../data/map-registration.mjs';
import { networkBounds } from '../data/neighbor-navigation.mjs';
import { createBasemap } from './basemap';
import { cityPaths, createCityNavigation, isPlainClick, readCityPayload, type InstallCity } from './city-navigation';
import { cityListener, requireElement, type MetroPayload } from './map-dom';
import { createMapOverlay } from './map-overlay';
import { createNeighborControls } from './neighbor-controls';
import { createStationPanel } from './station-panel';
import { createCityPlaces } from './city-places';

const main = requireElement(document, 'main');
const brandCity = requireElement(document, '.brand-city');
const visitSummary = requireElement(document, '.visit-summary');
const menu = requireElement<HTMLDialogElement>(document, '#city-menu');
const menuNav = requireElement<HTMLElement>(menu, 'nav');
const description = requireElement<HTMLMetaElement>(document, 'meta[name="description"]');
const masthead = document.querySelector<HTMLElement>('.masthead');
const mapOnlyEnter = document.querySelector<HTMLButtonElement>('#map-only-enter');
const mapOnlyExit = document.querySelector<HTMLButtonElement>('#map-only-exit');

function syncMapOnlyInert(workspace: HTMLElement, active: boolean) {
  workspace.querySelectorAll<HTMLElement>('.map-tools, .station-card, .zoom-controls, .neighbor-city-controls')
    .forEach(element => { element.inert = active; });
}

function setMapOnly(active: boolean) {
  document.body.classList.toggle('map-only', active);
  if (masthead) masthead.inert = active;
  if (mapOnlyEnter) mapOnlyEnter.setAttribute('aria-pressed', String(active));
  if (mapOnlyExit) {
    mapOnlyExit.setAttribute('aria-hidden', String(!active));
    mapOnlyExit.tabIndex = active ? 0 : -1;
  }
  const currentWorkspace = main.querySelector<HTMLElement>('.map-workspace');
  if (currentWorkspace) syncMapOnlyInert(currentWorkspace, active);
  if (active) {
    if (menu.open) menu.close();
    mapOnlyExit?.focus({ preventScroll: true });
  } else if (document.activeElement === mapOnlyExit) {
    mapOnlyEnter?.focus({ preventScroll: true });
  }
}

mapOnlyEnter?.addEventListener('click', () => setMapOnly(true));
mapOnlyExit?.addEventListener('click', () => setMapOnly(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('map-only')) {
    event.preventDefault();
    setMapOnly(false);
  }
});

function mountCity(
  workspace: HTMLElement, data: MetroPayload, existingMap?: MapLibreMap, initialCamera?: CameraOptions,
) {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const listen = cityListener(signal);
  const container = requireElement<HTMLElement>(workspace, '#geographic-map');
  const status = requireElement<HTMLElement>(workspace, '#map-status');
  const tools = requireElement<HTMLElement>(workspace, '.map-tools');
  const zoom = requireElement<HTMLElement>(workspace, '.zoom-controls');
  const neighborLinks = [...workspace.querySelectorAll<HTMLAnchorElement>('[data-neighbor-city]')];
  if (document.body.classList.contains('map-only')) syncMapOnlyInert(workspace, true);

  // Block browser pinch zoom while the basemap loads or the city flight locks its handlers.
  listen(workspace, 'touchmove', event => {
    if (event.touches.length > 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  for (const type of ['gesturestart', 'gesturechange']) workspace.addEventListener(type, event => {
    if (event.cancelable) event.preventDefault();
  }, { passive: false, signal });

  const registration = registerDiagram(data.stations, data.coordinates, data.meta.width, data.diagramRegistration);
  const homeBounds = networkBounds(Object.values(registration.stationCoordinates));
  let switching = false;
  const overlay = createMapOverlay(workspace, container, data, registration, id => {
    if (switching || document.body.classList.contains('map-only')) return;
    panel.select(id);
    const liveMap = basemap.map;
    if (liveMap && liveMap.getZoom() < 13) {
      basemap.locate(id, Math.min(13.5, data.basemap.maxZoom));
    }
  });
  const panel = createStationPanel(
    workspace, data, signal, (selected, line) => {
      overlay.updateSelection(selected, line);
      places?.selection(line);
    },
    id => basemap.locate(id),
    stationIds => basemap.fitStations(stationIds),
    () => switching,
  );
  const places = workspace.querySelector('.city-places')
    ? createCityPlaces(workspace, signal, panel.closePanels, id => panel.select(id, true)) : undefined;
  const neighbors = createNeighborControls(workspace, tools, zoom, data.neighbors,
    homeBounds, data.city.geographicBounds, neighborLinks);
  const basemap = createBasemap(workspace, container, status, data, registration.stationCoordinates, signal, {
    attach: overlay.attach,
    detach() {
      overlay.detach();
      places?.detach();
    },
    move(map, exploring) {
      overlay.position(map);
      places?.position(map);
      neighbors.update(map, exploring && !switching);
    },
    zoom: overlay.updateZoom,
    selectedStation: () => panel.selected,
    isSwitching: () => switching,
  }, existingMap, initialCamera);
  const navigate = createCityNavigation(data, [...menuNav.querySelectorAll<HTMLAnchorElement>('.city-choice'), ...neighborLinks],
    status, signal, () => basemap.map, next => {
      switching = next;
      workspace.classList.toggle('city-switching', next);
      tools.inert = zoom.inert = next;
      if (next) panel.closePanels();
      basemap.renderPosition();
    }, installCity);
  void basemap.load();

  return {
    navigate,
    dispose(keepMap?: MapLibreMap) {
      lifecycle.abort();
      neighbors.dispose();
      basemap.dispose(keepMap);
    },
  };
}
function importChildren(source: Element) {
  return [...source.childNodes].map(node => document.importNode(node, true));
}

const installCity: InstallCity = (page, data, map, camera, href, push) => {
  const workspace = document.importNode(requireElement<HTMLElement>(page, '.map-workspace'), true);
  workspace.querySelectorAll('script').forEach(script => script.remove());
  const container = requireElement(workspace, '#geographic-map');
  const nextSummary = requireElement(page, '.visit-summary');
  const summary = importChildren(nextSummary);
  const choices = importChildren(requireElement(page, '#city-menu nav'));
  const nextDescription = requireElement<HTMLMetaElement>(page, 'meta[name="description"]').content;

  activeCity.dispose(map);
  if (map) container.replaceWith(map.getContainer());
  main.replaceChildren(workspace);
  brandCity.textContent = data.city.name;
  visitSummary.replaceChildren(...summary);
  const nextLabel = nextSummary.getAttribute('aria-label');
  if (nextLabel) visitSummary.setAttribute('aria-label', nextLabel);
  menuNav.replaceChildren(...choices);
  document.title = page.title;
  description.content = nextDescription;
  window.__metroData = data;
  if (push && location.pathname !== href) history.pushState(null, '', href);
  activeCity = mountCity(workspace, data, map, camera);
};

window.__metroData = readCityPayload(document);
let activeCity = mountCity(requireElement<HTMLElement>(main, '.map-workspace'), window.__metroData);
menuNav.addEventListener('click', event => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('.city-choice') : null;
  if (!link || !isPlainClick(event) || link.getAttribute('aria-current') === 'page') return;
  const { origin, pathname } = new URL(link.href);
  if (origin !== location.origin || !cityPaths.has(pathname)) return;
  event.preventDefault();
  menu.close();
  void activeCity.navigate(pathname);
});
window.addEventListener('popstate', () => {
  if (cityPaths.has(location.pathname)) void activeCity.navigate(location.pathname, false);
});
