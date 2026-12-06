import { mapMeta, stations, plannedStations, lines } from '../../../wuhan/data/stations';
import symbols from '../../../wuhan/data/station-symbols.json';
import routes from '../../../wuhan/data/route-paths.json';
import labels from '../../../wuhan/data/station-labels.json';
import englishNames from '../../../wuhan/data/station-english.json';
import coordinates from '../../../wuhan/data/station-coordinates.json';
import sourceVisitedStations from '../../../wuhan/data/visited-stations.json';
import sourceStationNotes from '../../../wuhan/data/station-notes.json';
import basemap from '../../../wuhan/data/basemap.json';
import transportTransfers from '../../../wuhan/data/transport-transfers.json';
import transferLinks from '../../../wuhan/data/transfer-links.json';
import operators from '../../../wuhan/data/station-operators.json';
import { registerDiagram } from './map-registration.mjs';
import { validateVisitedStations } from './validate-visited.mjs';
import { validateStationNotes } from './validate-station-notes.mjs';
import type { MetroCityDataset, MetroOperator, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const ids = new Set(stations.map(station => station.id));
const visitedStations = validateVisitedStations(sourceVisitedStations, ids);
const stationNotes = validateStationNotes(sourceStationNotes, ids);
const metroControls = stations.filter(station => station.lines.some(line => /^\d+$/.test(line)));
const registration = registerDiagram(metroControls, coordinates, mapMeta.width);
const operatorById = new Map(operators.operators.map(operator => [operator.id, operator]));
const lineOperators = operators.lines as Record<string, string>;
function stationOperators(lineIds: string[]): MetroOperator[] {
  const byLogo = new Map<string, MetroOperator>();
  for (const id of new Set(lineIds.map(line => lineOperators[line] ?? 'wuhan-metro'))) {
    const operator = operatorById.get(id);
    if (!operator) continue;
    const existing = byLogo.get(operator.logo);
    byLogo.set(operator.logo, existing ? { ...existing, company: `${existing.company}、${operator.company}` } : operator);
  }
  return [...byLogo.values()];
}
const names = new Map(stations.map(station => [station.id, station.name]));
const connectedStationNames: Record<string, string[]> = {};
for (const [source, destination] of Object.values(transferLinks).flat()) {
  const sourceName = names.get(source);
  const destinationName = names.get(destination);
  if (!sourceName || !destinationName) throw new Error('Unknown Wuhan transfer station');
  (connectedStationNames[source] ??= []).push(destinationName);
  (connectedStationNames[destination] ??= []).push(sourceName);
}

export const wuhanDataset: MetroCityDataset = {
  // Leave enough room east and west to fit the long north–south network on desktop.
  city: { id: 'wuhan', name: '武汉', assetBase: '/wuhan', center: [114.302, 30.565], geographicBounds: [[113.43, 30.15], [115.18, 30.95]] },
  mapMeta, stations, plannedStations, lines, routes,
  symbols: symbols as Record<string, StationSymbolGeometry>,
  labels: labels as Record<string, StationLabel>,
  englishNames, coordinates, visitedStations, stationNotes, basemap, lineNames: {},
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  connectedStationNames,
  diagramRegistration: { origin: registration.origin, east: registration.east },
  operatorsByStation: Object.fromEntries(stations.map(station => [station.id, stationOperators(station.lines)])),
};
