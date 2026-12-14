import { mapMeta, stations, plannedStations, lines } from '../../../shenyang/data/stations';
import symbols from '../../../shenyang/data/station-symbols.json';
import routes from '../../../shenyang/data/route-paths.json';
import labels from '../../../shenyang/data/station-labels.json';
import englishNames from '../../../shenyang/data/station-english.json';
import coordinates from '../../../shenyang/data/station-coordinates.json';
import sourceVisitedStations from '../../../shenyang/data/visited-stations.json';
import sourceStationNotes from '../../../shenyang/data/station-notes.json';
import basemap from '../../../shenyang/data/basemap.json';
import transportTransfers from '../../../shenyang/data/transport-transfers.json';
import operators from '../../../shenyang/data/station-operators.json';
import { registerDiagram } from './map-registration.mjs';
import { validateVisitedStations } from './validate-visited.mjs';
import { validateStationNotes } from './validate-station-notes.mjs';
import type { MetroCityDataset, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const allStations = [...stations, ...plannedStations];
const visitedStations = validateVisitedStations(sourceVisitedStations, new Set(stations.map(station => station.id)));
const stationNotes = validateStationNotes(sourceStationNotes, new Set(allStations.map(station => station.id)));
const registration = registerDiagram(stations, coordinates, mapMeta.width);

export const shenyangDataset: MetroCityDataset = {
  city: { id: 'shenyang', name: '沈阳', assetBase: '/shenyang', center: [123.425, 41.79], geographicBounds: [[123.07, 41.58], [123.72, 42.01]] },
  mapMeta, stations, plannedStations, lines, routes,
  symbols: symbols as Record<string, StationSymbolGeometry>,
  labels: labels as Record<string, StationLabel>,
  englishNames, coordinates, visitedStations, stationNotes, basemap, lineNames: {},
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  diagramRegistration: { origin: registration.origin, east: registration.east },
  operatorsByStation: Object.fromEntries(allStations.map(station => [station.id, operators.operators])),
};
