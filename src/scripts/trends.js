import { bindDialogs, openDialog } from './motion.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const pad = { top: 34, right: 12, bottom: 30, left: 34 };

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

function dateFromSeries(signal, index) {
  const [year, month, day = 1] = signal.series.start.split('-').map(Number);
  if (signal.series.interval === 'week') return new Date(Date.UTC(year, month - 1, day + index * 7));
  return new Date(Date.UTC(year, month - 1 + index, 1));
}

function formatPeriod(date, interval) {
  const options = interval === 'week'
    ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
    : { month: 'short', year: 'numeric', timeZone: 'UTC' };
  return new Intl.DateTimeFormat('en', options).format(date);
}

function buildPoints(signal) {
  const points = signal.series.values.map((value, index) => {
    const date = dateFromSeries(signal, index);
    return {
      date,
      label: formatPeriod(date, signal.series.interval),
      value,
      partial: Boolean(signal.partialLast && index === signal.series.values.length - 1),
    };
  });
  if (!signal.displayUntil) return points;
  const cutoff = new Date(`${signal.displayUntil}T23:59:59Z`);
  return points.filter(point => point.date <= cutoff);
}

function markerDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
const firstAtOrAfter = (points, date) => { const index = points.findIndex(point => point.date >= date); return index < 0 ? points.length : index; };
function lastAtOrBefore(points, date) {
  for (let index = points.length - 1; index >= 0; index -= 1) if (points[index].date <= date) return index;
  return -1;
}
function visibleMarker(points, date) {
  if (!date || !points.length || date < points[0].date || date > points[points.length - 1].date) return -1;
  return firstAtOrAfter(points, date);
}

/**
 * The chart is drawn at its real size, so labels stay 11px on a phone and on a wide screen.
 * It follows the kit's chart rules: the whole series is a quiet line, and orange marks one thing,
 * the period the topic mattered to me.
 */
function createChart(signal, points, readout) {
  const frame = document.createElement('div');
  frame.className = 'chart-draw';
  const start = markerDate(signal.personalInterestDate), end = markerDate(signal.personalInterestEndDate);
  const startMarker = visibleMarker(points, start), endMarker = visibleMarker(points, end);
  const from = start ? firstAtOrAfter(points, start) : 0;
  const to = end ? lastAtOrBefore(points, end) : points.length - 1;
  const hasWindow = from >= 0 && from < points.length && to >= from;
  let hover = startMarker >= 0 ? startMarker : Math.min(from, points.length - 1);
  let showHover = false;

  function draw() {
    const width = Math.max(260, Math.round(frame.clientWidth));
    const height = Math.round(Math.max(200, Math.min(320, width * 0.3)));
    const x = index => pad.left + (points.length <= 1 ? 0 : index / (points.length - 1) * (width - pad.left - pad.right));
    const y = value => height - pad.bottom - value / 100 * (height - pad.top - pad.bottom);
    const path = (a, b) => points.slice(a, b + 1).map((point, offset) => `${offset ? 'L' : 'M'}${x(a + offset).toFixed(1)} ${y(point.value).toFixed(1)}`).join('');

    const svg = svgElement('svg', { class: 'mcc-chart trend-chart', viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-labelledby': `${signal.id}-chart-title` });
    const title = svgElement('title', { id: `${signal.id}-chart-title` });
    title.textContent = `${signal.label} Google Trends interest over time`;
    svg.append(title);

    for (const value of [0, 50, 100]) {
      svg.append(svgElement('line', { class: value === 0 ? 'mcc-chart-axis' : 'mcc-chart-grid', x1: pad.left, x2: width - pad.right, y1: y(value), y2: y(value) }));
      const label = svgElement('text', { class: 'mcc-chart-label', x: pad.left - 8, y: y(value) + 4, 'text-anchor': 'end' });
      label.textContent = value;
      svg.append(label);
    }
    svg.append(svgElement('path', { class: `mcc-chart-series chart-line${hasWindow ? ' chart-line--all' : ' mcc-chart-series--focus'}`, d: path(0, points.length - 1), pathLength: 1, 'aria-hidden': 'true' }));
    if (hasWindow) svg.append(svgElement('path', { class: 'mcc-chart-series mcc-chart-series--focus chart-line chart-line--window', d: path(from, to), pathLength: 1, 'aria-hidden': 'true' }));

    const marker = (index, text, isEnd) => {
      if (index < 0) return;
      const mx = x(index), flip = mx > width - 150;
      svg.append(svgElement('line', { class: `chart-marker${isEnd ? ' chart-marker--end' : ''}`, x1: mx, x2: mx, y1: pad.top - 8, y2: height - pad.bottom, 'aria-hidden': 'true' }));
      // The orange square is the mark for "this one": here, the month it started.
      svg.append(svgElement('rect', { class: `chart-marker-point${isEnd ? ' chart-marker-point--end' : ''}`, x: mx - 4, y: y(points[index].value) - 4, width: 8, height: 8, 'aria-hidden': 'true' }));
      const label = svgElement('text', { class: 'chart-marker-label', x: flip ? mx - 8 : mx + 8, y: pad.top - 14, 'text-anchor': flip ? 'end' : 'start', 'aria-hidden': 'true' });
      label.textContent = text || (isEnd ? 'stopped' : 'personal');
      svg.append(label);
    };
    marker(startMarker, signal.markerLabel, false);
    marker(endMarker, signal.endMarkerLabel, true);

    [0, Math.floor((points.length - 1) / 2), points.length - 1]
      .filter((index, position, all) => all.indexOf(index) === position)
      .forEach(index => {
        const label = svgElement('text', { class: 'mcc-chart-label', x: x(index), y: height - 8, 'text-anchor': index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle' });
        label.textContent = points[index].label;
        svg.append(label);
      });

    const crosshair = svgElement('line', { class: 'chart-crosshair', y1: pad.top - 8, y2: height - pad.bottom, 'aria-hidden': 'true' });
    const focusPoint = svgElement('circle', { class: 'chart-focus-point', r: 4, 'aria-hidden': 'true' });
    // The tag beside the point: the value first, then its date. It is drawn inverted, like the kit's toast.
    const tag = svgElement('g', { class: 'chart-tag', 'aria-hidden': 'true' });
    const tagBox = svgElement('rect', { class: 'chart-tag-box', height: 24 });
    const tagValue = svgElement('text', { class: 'chart-tag-value', x: 8, y: 16 });
    const tagDate = svgElement('text', { class: 'chart-tag-date', y: 16 });
    tag.append(tagBox, tagValue, tagDate);
    const hitArea = svgElement('rect', {
      class: 'chart-hit-area', x: pad.left, y: pad.top - 8, width: width - pad.left - pad.right, height: height - pad.top - pad.bottom + 8,
      tabindex: 0, role: 'slider', 'aria-label': `Inspect ${signal.label} values over time`, 'aria-valuemin': 0, 'aria-valuemax': 100,
    });
    function render(index, visible = true) {
      hover = Math.max(0, Math.min(points.length - 1, index));
      showHover = visible;
      const point = points[hover];
      crosshair.setAttribute('x1', x(hover)); crosshair.setAttribute('x2', x(hover));
      focusPoint.setAttribute('cx', x(hover)); focusPoint.setAttribute('cy', y(point.value));
      // The type is monospaced at 11px, so the tag's width follows from its character count.
      const value = String(point.value), date = point.label + (point.partial ? ' · partial' : '');
      const tagWidth = Math.ceil(16 + (value.length + 1 + date.length) * 6.7);
      tagValue.textContent = value; tagDate.textContent = date;
      tagDate.setAttribute('x', 8 + (value.length + 1) * 6.7);
      tagBox.setAttribute('width', tagWidth);
      // It stands to the right of the point and above it, and changes side at the right and top edges.
      const px = x(hover), py = y(point.value);
      const tx = px + 10 + tagWidth > width - pad.right ? px - 10 - tagWidth : px + 10;
      const ty = py - 34 < 0 ? py + 10 : py - 34;
      tag.setAttribute('transform', `translate(${Math.round(tx)} ${Math.round(ty)})`);
      for (const element of [crosshair, focusPoint, tag]) element.setAttribute('visibility', visible ? 'visible' : 'hidden');
      hitArea.setAttribute('aria-valuenow', point.value);
      hitArea.setAttribute('aria-valuetext', `${point.label}, ${point.value} out of 100`);
      if (visible) readout.textContent = `${point.label} · ${point.value}/100${point.partial ? ' · partial' : ''}`;
    }
    const hide = () => { if (document.activeElement !== hitArea) render(hover, false); };
    hitArea.addEventListener('pointermove', event => {
      const bounds = svg.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left - pad.left) / (bounds.width - pad.left - pad.right)));
      render(Math.round(ratio * (points.length - 1)));
    });
    hitArea.addEventListener('pointerdown', () => render(hover));
    hitArea.addEventListener('pointerleave', hide);
    hitArea.addEventListener('focus', () => render(hover));
    hitArea.addEventListener('blur', () => render(hover, false));
    hitArea.addEventListener('keydown', event => {
      const next = { ArrowLeft: hover - 1, ArrowRight: hover + 1, Home: 0, End: points.length - 1 }[event.key];
      if (next === undefined || next === hover) return;
      event.preventDefault();
      render(next);
    });
    svg.append(crosshair, focusPoint, hitArea, tag);
    render(hover, showHover);
    const focused = frame.contains(document.activeElement);
    frame.replaceChildren(svg);
    if (focused) hitArea.focus();
  }

  let lastWidth = 0;
  new ResizeObserver(() => {
    const width = Math.round(frame.clientWidth);
    if (width && width !== lastWidth) { const first = !lastWidth; lastWidth = width; draw(); if (first) requestAnimationFrame(watch); }
  }).observe(frame);
  // The first time a chart comes into view its line is drawn from left to right, then its marker is set (trends.css).
  // Watching starts after the first draw: before it the frame has no height, and every chart would count as in view.
  function watch() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { frame.classList.add('is-seen'); return; }
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      // The chart at the right of a row starts a moment after the one at its left.
      const delay = frame.getBoundingClientRect().left > innerWidth / 2 ? 220 : 0;
      setTimeout(() => {
        frame.classList.add('is-seen', 'is-drawing');
        setTimeout(() => frame.classList.remove('is-drawing'), 2600);
      }, delay);
    }, { threshold: 0.5 }).observe(frame);
  }
  return frame;
}

function textButton(label, attributes) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mcc-text-button';
  button.textContent = label;
  for (const [key, value] of Object.entries(attributes)) button.setAttribute(key, value);
  return button;
}

function createTrendCard(signal) {
  const points = buildPoints(signal);
  const card = document.createElement('article');
  card.className = 'trend-card';
  card.dataset.category = signal.category;

  const top = document.createElement('div');
  top.className = 'trend-card__top';
  const heading = document.createElement('h3');
  heading.textContent = signal.label;
  const personal = document.createElement('p');
  personal.className = 'trend-card__personal';
  personal.textContent = signal.personalInterestLabel;

  const actions = document.createElement('div');
  actions.className = 'trend-card__actions';
  if (signal.aboutMarkdown) actions.append(textButton('About', { 'data-about': signal.id, 'aria-haspopup': 'dialog', 'aria-controls': 'about-dialog', 'aria-label': `Explain what ${signal.label} is` }));
  if (signal.contextMarkdown) actions.append(textButton('Context', { 'data-info': signal.id, 'aria-haspopup': 'dialog', 'aria-controls': 'info-dialog', 'aria-label': `Open context for ${signal.label}` }));
  const source = document.createElement('a');
  source.href = signal.sourceUrl;
  source.target = '_blank';
  source.rel = 'noreferrer';
  source.setAttribute('aria-label', `Open Google Trends source for ${signal.label}`);
  source.textContent = 'Google Trends ↗';
  actions.append(source);
  top.append(heading, personal, actions);

  const chartFrame = document.createElement('div');
  chartFrame.className = 'chart-frame';
  const readout = document.createElement('p');
  readout.className = 'chart-readout visually-hidden';
  readout.setAttribute('aria-live', 'polite');
  chartFrame.append(createChart(signal, points, readout), readout);

  card.append(top, chartFrame);
  return card;
}

const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const safeUrl = url => /^(https?:\/\/|\/)/i.test(url) ? url : null;

function renderMarkdown(markdown) {
  const output = [];
  let paragraph = [], inList = false;
  const inline = value => escapeHtml(value)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label, url) => safeUrl(url) ? `<a href="${escapeHtml(safeUrl(url))}" target="_blank" rel="noreferrer">${label}</a>` : label)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const flush = () => { if (paragraph.length) output.push(`<p>${inline(paragraph.join(' '))}</p>`); paragraph = []; };
  const closeList = () => { if (inList) output.push('</ul>'); inList = false; };
  for (const line of markdown.trim().split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) { flush(); closeList(); continue; }
    const heading = trimmed.match(/^###\s+(.+)$/);
    if (heading) { flush(); closeList(); output.push(`<h3>${inline(heading[1])}</h3>`); continue; }
    const item = trimmed.match(/^[-*]\s+(.+)$/);
    if (item) {
      flush();
      if (!inList) { output.push('<ul>'); inList = true; }
      output.push(`<li><span>${inline(item[1])}</span></li>`);
      continue;
    }
    closeList();
    paragraph.push(trimmed);
  }
  flush(); closeList();
  return output.join('');
}

function setupFilters(list) {
  const cards = [...list.querySelectorAll('.trend-card')];
  const buttons = [...document.querySelectorAll('[data-filter]')];
  const apply = filter => {
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    cards.forEach(card => card.classList.toggle('is-hidden', card.dataset.category !== filter));
  };
  buttons.forEach(button => button.addEventListener('click', () => apply(button.dataset.filter)));
  apply((buttons.find(button => button.dataset.filter === 'technology') || buttons[0]).dataset.filter);
}

function setupTopicDialog(signals, { dialogId, attribute, suffix, field, fallback }) {
  const dialog = document.getElementById(dialogId);
  const heading = document.getElementById(`${dialogId}-heading`);
  const category = document.getElementById(`${dialogId}-category`);
  const content = document.getElementById(`${dialogId}-content`);
  const byId = new Map(signals.map(signal => [signal.id, signal]));
  document.querySelectorAll(`[data-${attribute}]`).forEach(button => button.addEventListener('click', () => {
    const signal = byId.get(button.dataset[attribute]);
    if (!signal) return;
    heading.textContent = signal.label;
    category.textContent = `${signal.categoryLabel} · ${suffix}`;
    content.innerHTML = renderMarkdown(signal[field] || fallback);
    openDialog(dialog);
  }));
}

async function loadTrends() {
  const list = document.getElementById('trend-list');
  bindDialogs();
  document.getElementById('method-open')?.addEventListener('click', () => openDialog(document.getElementById('method-dialog')));
  try {
    const response = await fetch('trends-data.json');
    if (!response.ok) throw new Error(`Snapshot request failed with ${response.status}`);
    const data = await response.json();
    const signals = data.signals.filter(signal => signal.personalInterestDate && signal.personalInterestLabel);
    if (signals.length !== data.signals.length) console.warn('Some trend signals were hidden because they have no personal marker.');
    list.replaceChildren(...signals.map(createTrendCard));
    list.classList.add('is-live');
    setupFilters(list);
    setupTopicDialog(signals, { dialogId: 'about-dialog', attribute: 'about', suffix: 'ABOUT THIS TOPIC', field: 'aboutMarkdown', fallback: '' });
    setupTopicDialog(signals, { dialogId: 'info-dialog', attribute: 'info', suffix: 'PERSONAL CONTEXT', field: 'contextMarkdown', fallback: 'No personal context has been added for this topic yet.' });
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.className = 'error-state';
    message.textContent = 'Interactive charts could not be loaded. The static snapshot is still available below.';
    list.append(message);
  }
}
loadTrends();
