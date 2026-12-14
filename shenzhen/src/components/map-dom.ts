import type { MetroCityDataset, MetroStation } from '../data/metro-city';
import type { NeighborCity } from '../data/neighbor-cities';

export type MetroPayload = Pick<MetroCityDataset,
  'city' | 'stationNotes' | 'basemap' | 'operatorsByStation' | 'lineNames' | 'transportTransfers'
  | 'connectedStationNames' | 'throughServices' | 'diagramRegistration' | 'externalLinesByStation'
  | 'lines' | 'visitedStations' | 'coordinates'> & {
  stations: (MetroStation & { englishName: string })[];
  lineBadgeSizes: Record<string, { width: number; height: number; caption?: string }>;
  meta: MetroCityDataset['mapMeta'];
  neighbors: NeighborCity[];
  express?: { stops: string[]; passes: string[] };
};

declare global {
  interface Window {
    __metroData: MetroPayload;
  }
}

export function requireElement<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing map element: ${selector}`);
  return element;
}

export function cityListener(signal: AbortSignal) {
  return function listen<K extends keyof GlobalEventHandlersEventMap>(
    target: EventTarget, type: K, listener: (event: GlobalEventHandlersEventMap[K]) => void,
    options: AddEventListenerOptions = {},
  ) {
    target.addEventListener(type, listener as EventListener, { ...options, signal });
  };
}
