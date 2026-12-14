import { shenzhenDataset, type MetroCityDataset } from './metro-city';
import { beijingDataset } from './beijing-city';
import { chengduDataset } from './chengdu-city';
import { chongqingDataset } from './chongqing-city';
import { dalianDataset } from './dalian-city';
import { dongguanDataset } from './dongguan-city';
import { guiyangDataset } from './guiyang-city';
import { hangzhouDataset } from './hangzhou-city';
import { kunmingDataset } from './kunming-city';
import { nanningDataset } from './nanning-city';
import { shaoxingDataset } from './shaoxing-city';
import { shenyangDataset } from './shenyang-city';
import { tianjinDataset } from './tianjin-city';
import { wuhanDataset } from './wuhan-city';
import { validateVisitedStations } from './validate-visited.mjs';

export interface CityProgress {
  id: string;
  visited: number;
  total: number;
  percent: string;
}

const allDatasets: MetroCityDataset[] = [
  shenzhenDataset,
  beijingDataset,
  chengduDataset,
  chongqingDataset,
  dalianDataset,
  dongguanDataset,
  guiyangDataset,
  hangzhouDataset,
  kunmingDataset,
  nanningDataset,
  shaoxingDataset,
  shenyangDataset,
  tianjinDataset,
  wuhanDataset,
];

function summarize(dataset: MetroCityDataset): CityProgress {
  const stationIds = new Set(dataset.stations.map(station => station.id));
  const visited = validateVisitedStations(dataset.visitedStations, stationIds).length;
  const total = dataset.stations.length;
  const percent = (total ? visited / total * 100 : 0).toFixed(1);
  return { id: dataset.city.id, visited, total, percent };
}

export const cityProgressList: CityProgress[] = allDatasets.map(summarize);

export const cityProgressById: Record<string, CityProgress> = Object.fromEntries(
  cityProgressList.map(item => [item.id, item]),
);

const totalVisited = cityProgressList.reduce((sum, item) => sum + item.visited, 0);
const totalStations = cityProgressList.reduce((sum, item) => sum + item.total, 0);

export const totalProgress = {
  cityCount: cityProgressList.length,
  visited: totalVisited,
  total: totalStations,
  percent: (totalStations ? totalVisited / totalStations * 100 : 0).toFixed(1),
};
