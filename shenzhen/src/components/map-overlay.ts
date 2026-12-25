import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Coordinate } from '../data/metro-city';
import { cityListener, requireElement, type MetroPayload } from './map-dom';

type Registration = { origin: Coordinate; east: Coordinate };
type Layer = { element: SVGSVGElement; registration: Registration; width: number };

export function createMapOverlay(
  workspace: HTMLElement, container: HTMLElement, data: MetroPayload, registration: Registration,
  selectStation: (id: string) => void,
) {
  const stationById = new Map(data.stations.map(station => [station.id, station]));
  const visited = new Set(data.visitedStations);
  const templates = new Map<string, HTMLTemplateElement>();
  workspace.querySelectorAll<HTMLTemplateElement>('template[data-neighbor-diagram]').forEach(template => {
    const id = template.dataset.neighborDiagram;
    if (id) templates.set(id, template);
  });

  const layers: Layer[] = [];
  const markers = new Map<string, { element: SVGGElement; lines: string[] }>();
  const lineGroups: { element: SVGGElement; lines: string[] }[] = [];
  let selected: string | null = null;
  let activeLine: string | null = null;
  let attachment: AbortController | undefined;

  function updateMarkers() {
    const throughLines = connectingLines();
    for (const { element, lines } of markers.values()) {
      const included = !activeLine || lines.includes(activeLine);
      element.classList.toggle('filtered', !!activeLine && included);
      element.classList.toggle('excluded', !included);
      element.classList.toggle('through-service', !included && lines.some(line => throughLines.has(line)));
      element.tabIndex = included ? 0 : -1;
      element.setAttribute('aria-disabled', String(!included));
    }
  }
  function connectingLines() {
    const line = activeLine;
    return new Set(line ? (data.throughServices ?? []).filter(group => group.includes(line)).flat() : []);
  }
  function updateLines() {
    const throughLines = connectingLines();
    for (const { element, lines } of lineGroups) {
      const dimmed = !!activeLine && !lines.includes(activeLine);
      element.classList.toggle('dimmed', dimmed);
      element.classList.toggle('through-service', dimmed && lines.some(line => throughLines.has(line)));
    }
  }
  function cloneDiagram(template: HTMLTemplateElement, meta: MetroPayload['meta']) {
    // The server renders both the definitions and their references in the same namespace.
    const element = requireElement<SVGSVGElement>(template.content, 'svg').cloneNode(true) as SVGSVGElement;
    element.style.width = `${meta.width}px`;
    element.style.height = `${meta.height}px`;
    return element;
  }
  return {
    attach(map: MapLibreMap) {
      attachment = new AbortController();
      const listen = cityListener(attachment.signal);
      const source = requireElement<HTMLTemplateElement>(workspace, '#metro-diagram-source');
      const main = cloneDiagram(source, data.meta);
      let pointerDown: { x: number; y: number } | null = null;
      listen(workspace, 'pointerdown', event => {
        pointerDown = { x: event.clientX, y: event.clientY };
      }, { passive: true });
      for (const neighbor of data.neighbors) {
        const template = templates.get(neighbor.id);
        if (!template) throw new Error(`Missing neighbor diagram: ${neighbor.id}`);
        layers.push({ element: cloneDiagram(template, neighbor.meta), registration: neighbor.registration, width: neighbor.meta.width });
      }
      layers.push({ element: main, registration, width: data.meta.width });
      main.querySelectorAll<SVGGElement>('.station-hotspot').forEach(element => {
        const id = element.dataset.station;
        const station = id ? stationById.get(id) : undefined;
        if (!station) return;
        element.classList.toggle('visited', visited.has(station.id));
        element.classList.toggle('selected', selected === station.id);
        listen(element, 'click', event => {
          const dragged = pointerDown
            && event.detail > 0
            && Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 6;
          if (!dragged && !map.isMoving() && element.getAttribute('aria-disabled') === 'false') {
            selectStation(station.id);
          }
        });
        listen(element, 'keydown', event => {
          if ((event.key === 'Enter' || event.key === ' ') && element.getAttribute('aria-disabled') === 'false') {
            event.preventDefault();
            selectStation(station.id);
          }
        });
        markers.set(station.id, { element, lines: station.lines });
      });
      main.querySelectorAll<SVGGElement>('[data-route], [data-label], [data-express-route]').forEach(element => {
        const { route, label, expressRoute } = element.dataset;
        lineGroups.push({ element, lines: expressRoute ? expressRoute.split(' ') : route ? [route] : stationById.get(label ?? '')?.lines ?? [] });
      });
      updateMarkers();
      updateLines();
      map.getCanvasContainer().append(...layers.map(layer => layer.element));
    },
    position(map: MapLibreMap) {
      for (const { element, registration: { origin, east }, width } of layers) {
        const start = map.project([origin.lon, origin.lat]);
        const end = map.project([east.lon, east.lat]);
        const scale = (end.x - start.x) / width;
        // The registered origin is diagram (0, 0), even if the viewBox extends north.
        const top = start.y + element.viewBox.baseVal.y * scale;
        element.style.transform = `translate(${start.x}px, ${top}px) scale(${scale})`;
      }
    },
    updateZoom(level: number) {
      container.classList.toggle('stations-compact', level < 12);
    },
    updateSelection(nextSelected: string | null, nextLine: string | null) {
      const lineChanged = nextLine !== activeLine;
      if (selected !== nextSelected) {
        if (selected) markers.get(selected)?.element.classList.remove('selected');
        if (nextSelected) markers.get(nextSelected)?.element.classList.add('selected');
        selected = nextSelected;
      }
      if (lineChanged) {
        activeLine = nextLine;
        updateMarkers();
        updateLines();
      }
    },
    detach() {
      attachment?.abort();
      attachment = undefined;
      for (const { element } of layers) element.remove();
      layers.length = lineGroups.length = 0;
      markers.clear();
    },
  };
}
