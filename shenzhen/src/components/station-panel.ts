import { cityListener, requireElement, type MetroPayload } from './map-dom';

export function createStationPanel(
  workspace: HTMLElement, data: MetroPayload, signal: AbortSignal,
  onChange: (selected: string | null, activeLine: string | null) => void,
  locateStation: (id: string) => void,
  fitLineStations: (stationIds: string[]) => void,
  isSwitching: () => boolean,
) {
  const listen = cityListener(signal);
  const { stations, lines, city, coordinates, stationNotes, lineNames, operatorsByStation,
    transportTransfers = {}, connectedStationNames = {}, externalLinesByStation = {} } = data;
  const stationById = new Map(stations.map(station => [station.id, station]));
  const lineById = new Map(lines.map(line => [line.id, line]));
  const visited = new Set(data.visitedStations);
  const expressStops = new Set(data.express?.stops);
  const expressPasses = new Set(data.express?.passes);
  const search = requireElement<HTMLInputElement>(workspace, '#station-search');
  const searchClear = requireElement<HTMLButtonElement>(workspace, '#search-clear');
  const searchShortcut = requireElement<HTMLElement>(workspace, '#search-shortcut');
  const results = requireElement<HTMLElement>(workspace, '#search-results');
  const linePanel = requireElement<HTMLDetailsElement>(workspace, '.line-panel');
  const card = requireElement<HTMLElement>(workspace, '#station-card');
  const name = requireElement(card, '#station-name');
  const english = requireElement<HTMLElement>(card, '#station-english');
  const note = requireElement<HTMLElement>(card, '#station-note');
  const tags = requireElement(card, '#station-lines');
  const transferSection = requireElement<HTMLElement>(card, '#station-transfers');
  const operatorList = requireElement<HTMLElement>(card, '#station-operators');
  const visitStatus = requireElement<HTMLElement>(card, '#station-visit-status');
  const locationStatus = requireElement<HTMLElement>(card, '#station-location-status');
  const lineButtons = [...workspace.querySelectorAll<HTMLButtonElement>('.line-choice')];

  const searchIndex = stations.map(station => {
    const lowerName = station.name.toLowerCase();
    const lowerEn = station.englishName.toLowerCase();
    const compactEn = lowerEn.replace(/[^a-z0-9]+/g, '');
    const initialsEn = lowerEn.split(/[^a-z0-9]+/).filter(Boolean).map(word => word[0]).join('');
    const aliases = (station.aliases ?? []).map(alias => alias.toLowerCase());
    return { station, lowerName, lowerEn, compactEn, initialsEn, aliases };
  });

  let selected: string | null = null;
  let activeLine: string | null = null;

  function syncSearchControls() {
    const hasValue = search.value.length > 0;
    searchClear.hidden = !hasValue;
    searchShortcut.hidden = hasValue;
  }

  function lineTitle(id: string) {
    const title = /^\d+$/.test(id) ? `${id} 号线` : lineById.get(id)?.name ?? id;
    const traditional = lineNames[id];
    return traditional ? `${title.replace(/^(\d+)号线/, '$1 号线')} / ${traditional}` : title;
  }
  function closeCard() {
    const selection = document.getSelection();
    if (selection?.rangeCount && selection.getRangeAt(0).intersectsNode(card)) {
      selection.removeAllRanges();
    }
    card.hidden = true;
    workspace.classList.remove('card-open');
    selected = null;
    visitStatus.hidden = true;
    locationStatus.hidden = true;
    onChange(selected, activeLine);
  }
  function closePanels() {
    closeCard();
    results.hidden = true;
  }
  function filterLine(id: string | null, fit = false) {
    activeLine = id;
    for (const button of lineButtons) {
      const active = button.dataset.line === id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    if (selected && id && !stationById.get(selected)?.lines.includes(id)) closeCard();
    else onChange(selected, activeLine);
    if (fit && id) {
      const ids = stations.filter(station => station.lines.includes(id)).map(station => station.id);
      fitLineStations(ids);
      if (window.matchMedia('(max-width: 600px)').matches) linePanel.open = false;
    }
  }
  function select(id: string, locate = false) {
    const station = stationById.get(id);
    if (!station) return;
    selected = id;
    name.textContent = station.name;
    english.textContent = station.englishName;
    english.hidden = !station.englishName;
    note.textContent = stationNotes[id]?.trim() ?? '';
    note.hidden = !note.textContent;

    const accentColors = [...new Set([
      ...station.lines.map(lineId => lineById.get(lineId)?.color).filter((color): color is string => !!color),
      ...(externalLinesByStation[id] ?? []).map(line => line.color).filter(Boolean),
    ])];
    const accent = accentColors.length > 1
      ? `linear-gradient(90deg, ${accentColors.join(', ')})`
      : accentColors[0] ?? 'var(--accent)';
    card.style.setProperty('--station-accent', accent);

    tags.replaceChildren(...station.lines.map(lineId => {
      const image = document.createElement('img');
      image.className = 'line-badge';
      image.src = `${city.assetBase}/lines/${lineId}.svg`;
      image.alt = lineTitle(lineId);
      image.title = image.alt;
      const badgeSize = data.lineBadgeSizes[lineId];
      image.width = badgeSize.width;
      image.height = badgeSize.height;
      if (!badgeSize.caption) return image;
      const sign = document.createElement('span');
      sign.className = 'station-line-sign';
      const caption = document.createElement('span');
      caption.className = 'line-sign-caption';
      caption.setAttribute('aria-hidden', 'true');
      caption.textContent = badgeSize.caption;
      sign.append(image, caption);
      return sign;
    }), ...(externalLinesByStation[id] ?? []).map(line => {
      const image = document.createElement('img');
      image.className = 'line-badge';
      image.src = line.badge;
      image.alt = line.name;
      image.title = line.name;
      image.height = 100;
      return image;
    }));

    if (expressStops.has(id) || expressPasses.has(id)) {
      const service = document.createElement('span');
      service.className = 'station-express';
      service.textContent = expressStops.has(id) ? '直快列车停靠' : '直快列车经过，不停靠';
      tags.append(service);
    }

    const destinations = [...new Set([
      ...(transportTransfers[id] ?? []).map(transfer =>
        transfer.mode === 'gdIntercity' ? `${transfer.destination}（城际站）` : transfer.destination),
      ...(connectedStationNames[id] ?? []),
    ])];
    transferSection.hidden = !destinations.length;
    transferSection.textContent = destinations.length ? `可换乘：${destinations.join('、')}` : '';
    const stationCompanies = operatorsByStation[id] ?? [];
    operatorList.hidden = !stationCompanies.length;
    operatorList.replaceChildren(...stationCompanies.map(operator => {
      const link = document.createElement('a');
      link.href = operator.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = operator.company;
      link.setAttribute('aria-label', operator.company);
      link.dataset.operator = operator.id;
      if (operator.logo) {
        const image = document.createElement('img');
        image.src = operator.logo;
        image.alt = operator.name;
        link.append(image);
      } else {
        link.textContent = operator.name;
      }
      return link;
    }));

    visitStatus.hidden = !visited.has(id);
    const messages: string[] = [];
    if (station.status === 'planned') messages.push('未开通');
    if (station.status === 'suspended') messages.push('暂停运营');
    if (!coordinates[id]) messages.push('暂无已核实的经纬度');
    locationStatus.replaceChildren(...messages.map(text => {
      const pill = document.createElement('span');
      pill.className = 'status-pill';
      pill.textContent = text;
      return pill;
    }));
    locationStatus.hidden = !messages.length;
    card.hidden = false;
    workspace.classList.add('card-open');
    results.hidden = true;
    if (locate) {
      filterLine(null);
      locateStation(id);
      search.blur();
    } else onChange(selected, activeLine);
  }

  function matchScore(entry: typeof searchIndex[number], query: string, normalized: string, compactQuery: string) {
    if (entry.station.name === query) return 100;
    if (entry.lowerName.startsWith(normalized)) return 90;
    if (entry.station.name.includes(query)) return 80;
    if (entry.lowerEn && entry.lowerEn.startsWith(normalized)) return 70;
    if (compactQuery && entry.compactEn && entry.compactEn.startsWith(compactQuery)) return 65;
    if (entry.lowerEn && entry.lowerEn.includes(normalized)) return 60;
    if (compactQuery && entry.compactEn && entry.compactEn.includes(compactQuery)) return 55;
    if (compactQuery && entry.initialsEn && entry.initialsEn.includes(compactQuery)) return 50;
    if (entry.aliases.some(alias => alias.includes(normalized))) return 45;
    return 0;
  }

  listen(search, 'input', () => {
    syncSearchControls();
    const query = search.value.trim();
    results.replaceChildren();
    if (!query) {
      results.hidden = true;
      return;
    }
    const normalized = query.toLowerCase();
    const compactQuery = normalized.replace(/[^a-z0-9]+/g, '');
    const matches = searchIndex
      .map(entry => ({ station: entry.station, score: matchScore(entry, query, normalized, compactQuery) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map(item => item.station);

    for (const station of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.dataset.station = station.id;
      const text = document.createElement('span');
      text.className = 'result-text';
      const zh = document.createElement('span');
      zh.className = 'result-name';
      zh.textContent = station.name;
      text.append(zh);
      if (station.englishName) {
        const en = document.createElement('span');
        en.className = 'result-en';
        en.lang = 'en';
        en.textContent = station.englishName;
        text.append(en);
      }
      const dots = document.createElement('span');
      dots.className = 'result-line';
      for (const id of station.lines) {
        const dot = document.createElement('i');
        dot.style.background = lineById.get(id)?.color ?? 'var(--ink-soft)';
        dots.append(dot);
      }
      button.append(text, dots);
      results.append(button);
    }
    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = '没有找到这个站点';
      results.append(empty);
    }
    results.hidden = false;
  });
  listen(searchClear, 'click', () => {
    search.value = '';
    results.replaceChildren();
    results.hidden = true;
    syncSearchControls();
    search.focus();
  });
  listen(results, 'click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-station]') : null;
    const station = stationById.get(button?.dataset.station ?? '');
    if (station) {
      search.value = station.name;
      syncSearchControls();
      select(station.id, true);
    }
  });
  listen(search, 'keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      results.querySelector<HTMLButtonElement>('button')?.focus();
    }
    if (event.key === 'Enter') results.querySelector<HTMLButtonElement>('button')?.click();
  });
  listen(results, 'keydown', event => {
    const buttons = [...results.querySelectorAll<HTMLButtonElement>('button')];
    const current = document.activeElement;
    const index = current instanceof HTMLButtonElement ? buttons.indexOf(current) : -1;
    if (event.key === 'ArrowDown' && buttons.length) {
      event.preventDefault();
      buttons[(index + 1) % buttons.length]?.focus();
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (index <= 0) search.focus();
      else buttons[index - 1]?.focus();
    }
  });
  for (const button of lineButtons) {
    const id = button.dataset.line;
    if (id) listen(button, 'click', () => filterLine(activeLine === id ? null : id, activeLine !== id));
  }
  listen(requireElement(card, '#close-card'), 'click', closeCard);
  listen(document, 'pointerdown', event => {
    if (event.target instanceof Element && !event.target.closest('.search-panel')) results.hidden = true;
  });
  listen(document, 'keydown', event => {
    if (isSwitching()) return;
    if (event.key === 'Escape') closePanels();
    if (event.key === '/' && event.target instanceof Element && !event.target.matches('input, textarea, [contenteditable]')) {
      event.preventDefault();
      search.focus();
    }
  });
  syncSearchControls();
  return { select, closePanels, get selected() { return selected; } };
}
