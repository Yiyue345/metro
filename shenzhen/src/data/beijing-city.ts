import { mapMeta, stations, plannedStations, lines } from '../../../beijing/data/stations';
import symbols from '../../../beijing/data/station-symbols.json';
import routes from '../../../beijing/data/route-paths.json';
import labels from '../../../beijing/data/station-labels.json';
import englishNames from '../../../beijing/data/station-english.json';
import coordinates from '../../../beijing/data/station-coordinates.json';
import sourceVisitedStations from '../../../beijing/data/visited-stations.json';
import sourceStationNotes from '../../../beijing/data/station-notes.json';
import basemap from '../../../beijing/data/basemap.json';
import transportTransfers from '../../../beijing/data/transport-transfers.json';
import transferLinks from '../../../beijing/data/transfer-links.json';
import operators from '../../../beijing/data/station-operators.json';
import diagramRegistration from '../../../beijing/data/diagram-registration.json';
import { validateVisitedStations } from './validate-visited.mjs';
import { validateStationNotes } from './validate-station-notes.mjs';
import type { MetroCityDataset, MetroOperator, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const allStations = [...stations, ...plannedStations];
const visitedStations = validateVisitedStations(sourceVisitedStations, new Set(stations.map(station => station.id)));
const stationNotes = validateStationNotes(sourceStationNotes, new Set(allStations.map(station => station.id)));

const operatorById = new Map(operators.operators.map(operator => [operator.id, operator]));
const lineOperators = operators.lines as Record<string, string>;
function stationOperators(lineIds: string[]): MetroOperator[] {
  const byKey = new Map<string, MetroOperator>();
  for (const id of new Set(lineIds.map(line => lineOperators[line] ?? 'beijing-subway'))) {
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
for (const [source, destination] of transferLinks.virtual ?? []) {
  const sourceName = names.get(source);
  const destinationName = names.get(destination);
  if (!sourceName || !destinationName) throw new Error('Unknown Beijing transfer station');
  (connectedStationNames[source] ??= []).push(destinationName);
  (connectedStationNames[destination] ??= []).push(sourceName);
}

export const beijingDataset: MetroCityDataset = {
  // Leave room for Pinggu and its label while keeping Xiaojie accessible in the southeast.
  city: { id: 'beijing', name: '北京', assetBase: '/beijing', center: [116.40, 39.91], geographicBounds: [[115.72, 39.30], [117.13, 40.42]] },
  mapMeta, stations, plannedStations, lines, routes,
  symbols: symbols as Record<string, StationSymbolGeometry>,
  labels: labels as Record<string, StationLabel>,
  englishNames, coordinates, visitedStations, stationNotes, basemap, lineNames: {},
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  connectedStationNames,
  throughServices: [['9', 'fangshan']],
  diagramRegistration,
  operatorsByStation: Object.fromEntries(allStations.map(station => [station.id, stationOperators(station.lines)])),
};
