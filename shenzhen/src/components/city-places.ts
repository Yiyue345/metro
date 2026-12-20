import type { Map as MapLibreMap } from 'maplibre-gl';
import { cityListener, requireElement } from './map-dom';

type Point = [number, number];

export function createCityPlaces(
  workspace: HTMLElement,
  signal: AbortSignal,
  closePanels: () => void,
  selectStation: (id: string) => void,
) {
  const root = requireElement<HTMLElement>(workspace, '.city-places');
  const listen = cityListener(signal);
  const path = requireElement<SVGPathElement>(root, '.place-outline path');
  const places = [...root.querySelectorAll<HTMLElement>('[data-place]')].map(row => {
    const pin = requireElement<HTMLButtonElement>(row, '.place-pin');
    const name = pin.getAttribute('aria-label')!;
    const aliases = row.dataset.aliases ? (JSON.parse(row.dataset.aliases) as string[]) : [];
    return {
      point: JSON.parse(row.dataset.point!) as Point,
      id: row.dataset.place!,
      name,
      searchTerms: [name, ...aliases].map(term => term.toLowerCase()),
      boundary: JSON.parse(row.dataset.boundary!) as Point[][],
      pin,
      card: requireElement<HTMLElement>(row, '.place-detail'),
    };
  });
  let current: typeof places[number] | undefined;
  let map: MapLibreMap | undefined;
  let line: string | null = null;
  const initial = new URLSearchParams(location.search).get('place');
  let pending = places.find(place => place.id === initial);

  function close() {
    if (!current) return;
    current.card.hidden = true;
    current.pin.setAttribute('aria-expanded', 'false');
    current = undefined;
    path.removeAttribute('d');
    if (requireElement<HTMLElement>(workspace, '#station-card').hidden) workspace.classList.remove('card-open');
  }
  function position(instance: MapLibreMap) {
    map = instance;
    root.hidden = false;
    if (pending) {
      const place = pending;
      pending = undefined;
      requestAnimationFrame(() => { if (!signal.aborted) open(place); });
    }
    for (const place of places) {
      // Keep lines and station names primary until zoomed past Z13.
      place.pin.hidden = !!line || (instance.getZoom() < 13.2 && current !== place);
      // Pin center and boundary share one geographic projection at every zoom without pixel dodging.
      const { x, y } = instance.project(place.point);
      place.pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    }
    if (current) {
      const rings = current.boundary.map(ring => ring.map(point => {
        const { x, y } = instance.project(point);
        return x + ',' + y;
      }));
      path.setAttribute('d', rings.map(points => 'M' + points.join(' L') + ' Z').join(' '));
    }
  }
  function open(place: typeof places[number]) {
    if (!map) return;
    closePanels();
    close();
    current = place;
    place.card.hidden = false;
    place.pin.setAttribute('aria-expanded', 'true');
    workspace.classList.add('card-open');
    const mobile = workspace.clientWidth <= 600;
    const points = place.boundary.length ? place.boundary.flat() : [place.point];
    const [west, south, east, north] = points.reduce<number[]>(([w, s, e, n], [x, y]) =>
      [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)], [180, 90, -180, -90]);
    const padding = mobile
      ? { top: 175, right: 20, bottom: Math.min(place.card.offsetHeight + 32, workspace.clientHeight * .5), left: 20 }
      : { top: 98, right: 32, bottom: 70, left: 330 };
    position(map);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targetMaxZoom = place.boundary.length ? map.getMaxZoom() : Math.min(14.5, map.getMaxZoom());
    map.fitBounds([west, south, east, north], { padding, maxZoom: targetMaxZoom, duration: reduced ? 0 : 360 });
  }
  for (const place of places) {
    listen(place.pin, 'click', () => open(place));
    listen(requireElement(place.card, '.icon-button'), 'click', () => {
      close();
      if (map) position(map);
    });
    for (const button of place.card.querySelectorAll<HTMLButtonElement>('[data-nearby]')) {
      listen(button, 'click', () => selectStation(button.dataset.nearby!));
    }
  }
  const search = requireElement<HTMLInputElement>(workspace, '#station-search');
  const results = requireElement<HTMLElement>(workspace, '#search-results');
  search.placeholder = '搜索地铁站或景点';
  search.setAttribute('aria-label', search.placeholder);
  listen(search, 'input', () => {
    const query = search.value.trim().toLowerCase();
    if (!query) return;
    for (const place of places) {
      if (!place.searchTerms.some(term => term.includes(query))) continue;
      results.querySelector('.search-empty')?.remove();
      const button = document.createElement('button');
      button.className = 'search-result';
      button.textContent = place.name;
      const kind = document.createElement('small');
      kind.textContent = '景点';
      button.append(kind);
      button.addEventListener('click', () => {
        if (line) workspace.querySelector<HTMLButtonElement>('.line-choice.active')?.click();
        search.value = place.name;
        search.blur();
        open(place);
      });
      results.append(button);
    }
  });
  return {
    position,
    selection(activeLine: string | null) {
      line = activeLine;
      close();
      if (map) position(map);
    },
    detach() { close(); map = undefined; root.hidden = true; },
  };
}
