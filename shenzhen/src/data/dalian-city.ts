import { mapMeta, stations, plannedStations, lines } from '../../../dalian/data/stations';
import symbols from '../../../dalian/data/station-symbols.json';
import routes from '../../../dalian/data/route-paths.json';
import labels from '../../../dalian/data/station-labels.json';
import englishNames from '../../../dalian/data/station-english.json';
import coordinates from '../../../dalian/data/station-coordinates.json';
import sourceVisitedStations from '../../../dalian/data/visited-stations.json';
import sourceStationNotes from '../../../dalian/data/station-notes.json';
import basemap from '../../../dalian/data/basemap.json';
import transportTransfers from '../../../dalian/data/transport-transfers.json';
import operators from '../../../dalian/data/station-operators.json';
import { registerDiagram } from './map-registration.mjs';
import { validateVisitedStations } from './validate-visited.mjs';
import { validateStationNotes } from './validate-station-notes.mjs';
import type { MetroCityDataset, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const allStations = [...stations, ...plannedStations];
const visitedStations = validateVisitedStations(sourceVisitedStations, new Set(stations.map(station => station.id)));
const stationNotes = validateStationNotes(sourceStationNotes, new Set(allStations.map(station => station.id)));
const registration = registerDiagram(stations, coordinates, mapMeta.width);

export const dalianDataset: MetroCityDataset = {
  city: { id: 'dalian', name: '大连', assetBase: '/dalian', center: [121.61, 38.95], geographicBounds: [[121.06, 38.72], [122.09, 39.50]] },
  mapMeta, stations, plannedStations, lines, routes,
  symbols: symbols as Record<string, StationSymbolGeometry>,
  labels: labels as Record<string, StationLabel>,
  englishNames, coordinates, visitedStations, stationNotes, basemap, lineNames: {},
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  throughServices: [['3', '13']],
  diagramRegistration: { origin: registration.origin, east: registration.east },
  operatorsByStation: Object.fromEntries(allStations.map(station => [
    station.id, [...new Set(station.lines.map(line => line === '5' ? operators.five : operators.metro))],
  ])),
};
