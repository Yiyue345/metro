import { mapMeta, stations, plannedStations, lines } from '../../../tianjin/data/stations';
import symbols from '../../../tianjin/data/station-symbols.json';
import routes from '../../../tianjin/data/route-paths.json';
import labels from '../../../tianjin/data/station-labels.json';
import englishNames from '../../../tianjin/data/station-english.json';
import coordinates from '../../../tianjin/data/station-coordinates.json';
import sourceVisitedStations from '../../../tianjin/data/visited-stations.json';
import sourceStationNotes from '../../../tianjin/data/station-notes.json';
import basemap from '../../../tianjin/data/basemap.json';
import transportTransfers from '../../../tianjin/data/transport-transfers.json';
import transferLinks from '../../../tianjin/data/transfer-links.json';
import operators from '../../../tianjin/data/station-operators.json';
import { registerDiagram } from './map-registration.mjs';
import { validateVisitedStations } from './validate-visited.mjs';
import { validateStationNotes } from './validate-station-notes.mjs';
import type { MetroCityDataset, MetroOperator, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const allStations = [...stations, ...plannedStations];
const visitedStations = validateVisitedStations(sourceVisitedStations, new Set(stations.map(station => station.id)));
const stationNotes = validateStationNotes(sourceStationNotes, new Set(allStations.map(station => station.id)));
const registration = registerDiagram(stations, coordinates, mapMeta.width);

const operatorById = new Map(operators.operators.map(operator => [operator.id, operator]));
const lineOperators = operators.lines as Record<string, string>;
const stationOverrides = (operators.stationOverrides ?? {}) as Record<string, Record<string, string>>;
function stationOperators(stationId: string, lineIds: string[]): MetroOperator[] {
  const byKey = new Map<string, MetroOperator>();
  const overrides = stationOverrides[stationId] ?? {};
  for (const id of new Set(lineIds.map(line => overrides[line] ?? lineOperators[line] ?? 'tianjin-metro'))) {
    const operator = operatorById.get(id);
    if (!operator) continue;
    const key = operator.logo || operator.id;
    const existing = byKey.get(key);
    byKey.set(key, existing ? { ...existing, company: `${existing.company}、${operator.company}` } : operator);
  }
  return [...byKey.values()];
}

const names = new Map(allStations.map(station => [station.id, station.name]));
const connectedStationNames: Record<string, string[]> = {};
for (const [source, destination] of transferLinks.virtual) {
  const sourceName = names.get(source);
  const destinationName = names.get(destination);
  if (!sourceName || !destinationName) throw new Error('Unknown Tianjin transfer station');
  (connectedStationNames[source] ??= []).push(destinationName);
  (connectedStationNames[destination] ??= []).push(sourceName);
}

export const tianjinDataset: MetroCityDataset = {
  // Jiaohui Hu is just outside the northwest corner, inside the neighbor viewport margin.
  city: { id: 'tianjin', name: '天津', assetBase: '/tianjin', center: [117.22, 39.13], geographicBounds: [[116.606, 38.78], [118.02, 39.791]] },
  mapMeta, stations, plannedStations, lines, routes,
  symbols: symbols as Record<string, StationSymbolGeometry>,
  labels: labels as Record<string, StationLabel>,
  englishNames, coordinates, visitedStations, stationNotes, basemap, lineNames: {},
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  connectedStationNames,
  throughServices: [['5', 'jinjing']],
  diagramRegistration: { origin: registration.origin, east: registration.east },
  operatorsByStation: Object.fromEntries(allStations.map(station => [station.id, stationOperators(station.id, station.lines)])),
};
