export type PlacePoint = readonly [number, number];

export interface PlaceCategoryStyle {
  readonly color: string;
  readonly icon: string;
}

export const placeCategories = {
  waterfront: {
    color: '#1575a8',
    icon: 'M2 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  },
  park: {
    color: '#247552',
    icon: 'M12 2 5 12h3l-5 6h18l-5-6h3zM12 18v4',
  },
  wetland: {
    color: '#0f7f78',
    icon: 'M12 21V11M12 11C12 6 7 4 4 4c0 5 2 9 8 7M12 13c0-4 4-6 8-6 0 4-2 7-8 6',
  },
  museum: {
    color: '#5753a0',
    icon: 'M2 9l10-6 10 6zM5 12v7m5-7v7m4-7v7m5-7v7M2 21h20',
  },
  heritage: {
    color: '#9c5625',
    icon: 'M3 10c3 0 6-2 9-5 3 3 6 5 9 5M5 10v10h14V10M9 20v-6h6v6',
  },
  theme: {
    color: '#d16a18',
    icon: 'M12 3l2.5 5.4L21 9.3l-4.6 4.2 1.1 6.5L12 17l-5.5 3 1.1-6.5L3 9.3l6.5-.9z',
  },
  market: {
    color: '#b83e54',
    icon: 'M3 10h18L18 4H6zM5 10v10h14V10M10 20v-6h4v6',
  },
} as const satisfies Record<string, PlaceCategoryStyle>;

export interface PlaceStationDraft {
  readonly id: string;
  readonly hint: string;
}

export interface PlaceDraft {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly icon: string;
  readonly point: PlacePoint;
  readonly stations: readonly PlaceStationDraft[];
  readonly source: string;
  readonly scope: string;
  readonly note: string;
  readonly aliases?: readonly string[];
}

export interface CityPlaceArrival {
  readonly id: string;
  readonly hint: string;
  readonly colors: readonly string[];
}

export interface CityPlace {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly icon: string;
  readonly point: PlacePoint;
  readonly stations: readonly CityPlaceArrival[];
  readonly source: string;
  readonly scope: string;
  readonly note: string;
  readonly aliases?: readonly string[];
  readonly boundary: readonly (readonly PlacePoint[])[];
  readonly visited: boolean;
}

export function buildCityPlaces(
  landmarks: readonly PlaceDraft[],
  boundaries: Record<string, readonly (readonly (readonly number[])[])[]>,
  visited: unknown,
  stations: readonly { readonly id: string; readonly lines: readonly string[] }[],
  lines: readonly { readonly id: string; readonly color: string }[],
): CityPlace[] {
  const ids = new Set<string>();
  for (const place of landmarks) {
    if (ids.has(place.id)) throw new Error(`places.ts 包含重复景点：${place.id}`);
    ids.add(place.id);
  }
  if (!Array.isArray(visited)) throw new Error('visited-places.json 必须是景点名称数组');
  const seenVisited = new Set<string>();
  for (const id of visited) {
    if (typeof id !== 'string' || !ids.has(id)) {
      throw new Error(`visited-places.json 包含未知景点：${String(id)}`);
    }
    if (seenVisited.has(id)) throw new Error(`visited-places.json 包含重复景点：${id}`);
    seenVisited.add(id);
  }
  const byId = new Map(stations.map(station => [station.id, station]));
  const colors = new Map(lines.map(line => [line.id, line.color]));

  return landmarks.map(place => {
    const rawBoundary: readonly (readonly (readonly number[])[])[] = place.source === '' ? [] : (boundaries[place.id] ?? []);
    if (place.source !== '' && rawBoundary.length === 0) {
      throw new Error(`缺少景点边界数据：${place.name}`);
    }
    const stops = place.stations.map(({ id, hint }) => {
      const station = byId.get(id);
      if (!station) throw new Error(`未知邻近站：${id}`);
      const stopColors = station.lines.map(line => {
        const color = colors.get(line);
        if (!color) throw new Error(`未知线路颜色：${line}`);
        return color;
      });
      return { id, hint, colors: stopColors };
    });
    if (
      new Set(stops.map(stop => stop.id)).size !== stops.length
      || rawBoundary.some(
        ring => ring.length < 4
          || ring.some(point => point.length !== 2)
          || ring[0].join() !== ring[ring.length - 1].join(),
      )
    ) {
      throw new Error(`请核对关联车站和边界数据：${place.name}`);
    }
    const boundary: PlacePoint[][] = rawBoundary.map(ring => ring.map(([lon, lat]) => [lon, lat] as const));
    return {
      ...place,
      stations: stops,
      boundary,
      visited: seenVisited.has(place.id),
    };
  });
}
