import { mapMeta, stations, plannedStations, lines } from '../../../guiyang/data/stations';
import symbols from '../../../guiyang/data/station-symbols.json';
import routes from '../../../guiyang/data/route-paths.json';
import labels from '../../../guiyang/data/station-labels.json';
import englishNames from '../../../guiyang/data/station-english.json';
import visitedStations from '../../../guiyang/data/visited-stations.json';
import coordinates from '../../../guiyang/data/station-coordinates.json';
import stationNotes from '../../../guiyang/data/station-notes.json';
import basemap from '../../../guiyang/data/basemap.json';
import transportTransfers from '../../../guiyang/data/transport-transfers.json';
import operators from '../../../guiyang/data/station-operators.json';
import { registerDiagram } from './map-registration.mjs';
import type { MetroCityDataset, Coordinate, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const registration = registerDiagram(stations, coordinates, mapMeta.width);
const points = Object.values(registration.stationCoordinates) as Coordinate[];
// Keep the whole north–south network in view on wide and narrow viewports constrained by maxBounds.
const geographicBounds: [[number, number], [number, number]] = [
  [Math.min(...points.map(point => point.lon)) - .33, Math.min(...points.map(point => point.lat)) - .44],
  [Math.max(...points.map(point => point.lon)) + .33, Math.max(...points.map(point => point.lat)) + .44],
];

export const guiyangDataset: MetroCityDataset = {
  city: { id: 'guiyang', name: '贵阳', assetBase: '/guiyang', center: [106.66, 26.57], geographicBounds },
  mapMeta, stations, plannedStations, lines,
  symbols: symbols as Record<string, StationSymbolGeometry>, routes,
  labels: labels as Record<string, StationLabel>, englishNames,
  visitedStations, coordinates, stationNotes, basemap, lineNames: {},
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  operatorsByStation: Object.fromEntries(stations.map(station => [station.id, [
    ...(station.lines.some(line => line === '1' || line === '2') ? [operators.metro] : []),
    ...(station.lines.includes('3') ? [operators.three] : []),
    ...(station.lines.includes('S1') ? [operators.s1] : []),
  ]])),
};
