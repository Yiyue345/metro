import { mapMeta, stations, plannedStations, lines } from '../../../chongqing/data/stations';
import symbols from '../../../chongqing/data/station-symbols.json';
import routes from '../../../chongqing/data/route-paths.json';
import labels from '../../../chongqing/data/station-labels.json';
import englishNames from '../../../chongqing/data/station-english.json';
import visitedStations from '../../../chongqing/data/visited-stations.json';
import coordinates from '../../../chongqing/data/station-coordinates.json';
import stationNotes from '../../../chongqing/data/station-notes.json';
import basemap from '../../../chongqing/data/basemap.json';
import transportTransfers from '../../../chongqing/data/transport-transfers.json';
import operators from '../../../chongqing/data/station-operators.json';
import { expressStrokes } from '../../../chongqing/scripts/express-strokes.mjs';
import express from '../../../chongqing/data/express.json';
import { registerDiagram } from './map-registration.mjs';
import type { MetroCityDataset, Coordinate, StationLabel, StationSymbolGeometry, TransportTransfer } from './metro-city';

const registration = registerDiagram([...stations, ...plannedStations], coordinates, mapMeta.width);
const points = Object.values(registration.stationCoordinates) as Coordinate[];
const longitude = points.map(point => point.lon);
const latitude = points.map(point => point.lat);
const west = Math.min(...longitude), east = Math.max(...longitude);
const south = Math.min(...latitude), north = Math.max(...latitude);
const center: [number, number] = [(west + east) / 2, (south + north) / 2];
// Allow wide/portrait canvases to show the whole network on reset.
const geographicBounds: [[number, number], [number, number]] = [
  [west - .65, south - .95], [east + .65, north + .95],
];
const operatorForLine = { '4': operators.four, '18': operators.eighteen, JT: operators.jt, BT: operators.bt, YG: operators.yg } as Record<string, typeof operators.metro>;

export const chongqingDataset: MetroCityDataset = {
  city: {
    id: 'chongqing', name: '重庆', assetBase: '/chongqing', center, geographicBounds,
    overviewPadding: {
      desktop: { top: 68, right: 28, bottom: 30, left: 28 },
      mobile: { top: 64, right: 22, bottom: 34, left: 22 },
    },
  },
  mapMeta, stations, plannedStations, lines,
  symbols: symbols as Record<string, StationSymbolGeometry>, routes,
  labels: labels as Record<string, StationLabel>, englishNames,
  visitedStations, coordinates, stationNotes, basemap, lineNames: {},
  express: expressStrokes(express, routes),
  transportTransfers: transportTransfers as Record<string, TransportTransfer[]>,
  throughServices: [['5', 'JT']],
  connectedStationNames: { 璧山: ['1号地铁站（云巴）'], '1号地铁站': ['璧山（轨道交通）'] },
  operatorsByStation: Object.fromEntries([...stations, ...plannedStations].map(station => [
    station.id, [...new Set(station.lines.map(line => operatorForLine[line] ?? operators.metro))],
  ])),
};
