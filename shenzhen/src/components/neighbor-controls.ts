import type { Map as MapLibreMap } from 'maplibre-gl';
import { neighborEdge } from '../data/neighbor-navigation.mjs';
import type { NeighborCity } from '../data/neighbor-cities';

type Bounds = NeighborCity['networkBounds'];
type Size = { width: number; height: number };

export function boundsCenter([[west, south], [east, north]]: Bounds): [number, number] {
  return [(west + east) / 2, (south + north) / 2];
}

function keepClearOfControls(
  edge: string, position: number, viewport: Size, button: Size,
  tools: { right: number; bottom: number }, zoom: { left: number; top: number },
) {
  const horizontal = edge === 'top' || edge === 'bottom';
  const extent = horizontal ? viewport.width : viewport.height;
  const inset = (horizontal ? button.width : button.height) / 2 + 12;
  const minimum = inset + (edge === 'top' ? tools.right : edge === 'left' ? tools.bottom : 0);
  const maximum = (edge === 'bottom' ? zoom.left : edge === 'right' ? zoom.top : extent) - inset;
  if (minimum > maximum) return edge === 'left' ? maximum / extent * 100 : position;
  return Math.min(maximum, Math.max(minimum, position / 100 * extent)) / extent * 100;
}

export function createNeighborControls(
  workspace: HTMLElement, tools: HTMLElement, zoom: HTMLElement, neighbors: NeighborCity[],
  homeBounds: Bounds, cityBounds: Bounds, links: HTMLAnchorElement[],
) {
  const byId = new Map(neighbors.map(neighbor => [neighbor.id, neighbor]));
  const controls = links.flatMap(link => {
    const neighbor = byId.get(link.dataset.neighborCity ?? '');
    return neighbor ? [{
      link,
      center: boundsCenter(neighbor.networkBounds),
      stations: Object.values(neighbor.registration.stationCoordinates),
      size: { width: 0, height: 0 },
      visible: false,
    }] : [];
  });
  const homeCenter = boundsCenter(homeBounds);
  const northwest: [number, number] = [cityBounds[0][0], cityBounds[1][1]];
  const southeast: [number, number] = [cityBounds[1][0], cityBounds[0][1]];
  let viewport: Size;
  let toolsBounds: { right: number; bottom: number };
  let zoomBounds: { left: number; top: number };
  let lastMap: MapLibreMap | undefined;
  let lastEnabled = false;

  function measure() {
    const frame = workspace.getBoundingClientRect();
    const toolsRect = tools.getBoundingClientRect();
    const zoomRect = zoom.getBoundingClientRect();
    viewport = { width: workspace.clientWidth, height: workspace.clientHeight };
    toolsBounds = { right: toolsRect.right - frame.left, bottom: toolsRect.bottom - frame.top };
    zoomBounds = { left: zoomRect.left - frame.left, top: zoomRect.top - frame.top };
    for (const control of controls) {
      control.size = { width: control.link.offsetWidth, height: control.link.offsetHeight };
    }
  }
  function hide(control: typeof controls[number], map?: MapLibreMap) {
    if (!control.visible) return;
    control.visible = false;
    control.link.classList.remove('is-visible');
    control.link.tabIndex = -1;
    control.link.setAttribute('aria-hidden', 'true');
    if (document.activeElement === control.link) map?.getCanvas().focus({ preventScroll: true });
  }
  function update(map: MapLibreMap | undefined, enabled: boolean) {
    if (!controls.length) return;
    lastMap = map;
    lastEnabled = enabled;
    if (!map || !enabled) {
      for (const control of controls) hide(control, map);
      return;
    }
    const home = map.project(homeCenter);
    const start = map.project(northwest);
    const end = map.project(southeast);
    const boundary = { left: start.x, top: start.y, right: end.x, bottom: end.y };
    for (const control of controls) {
      const { link, center, stations, visible, size } = control;
      const placement = neighborEdge(viewport, map.project(center), home,
        stations.map(point => map.project([point.lon, point.lat])), visible, boundary);
      if (!placement) {
        hide(control, map);
        continue;
      }
      const { edge } = placement;
      const position = keepClearOfControls(edge, placement.position, viewport, size, toolsBounds, zoomBounds);
      link.dataset.edge = edge;
      link.style.setProperty('--edge-position', `${position}%`);
      if (!visible) {
        control.visible = true;
        link.classList.add('is-visible');
        link.tabIndex = 0;
        link.setAttribute('aria-hidden', 'false');
      }
    }
  }

  // Read every layout box together. The map's move event uses the cached values.
  measure();
  const observer = new ResizeObserver(() => {
    measure();
    update(lastMap, lastEnabled);
  });
  for (const element of [workspace, tools, zoom, ...links]) observer.observe(element, { box: 'border-box' });
  return { update, dispose: () => observer.disconnect() };
}
