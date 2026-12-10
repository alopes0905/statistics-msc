import { format } from './numbers.js';

const LEFT = 84;
const RIGHT = 410;
const TOP = 30;
const BOTTOM = 206;
function tick(value) {
  const magnitude = Math.abs(value);
  return magnitude !== 0 && (magnitude < 0.001 || magnitude >= 1e5) ? value.toExponential(2) : format(value, 4);
}

export const position = value => value.toFixed(2);

export function plot({ title, description, xAxis, yAxis, marks }) {
  const scale = ([lo, hi], start, end) => value => start + (end - start) * ((value - lo) / (hi - lo));
  const x = scale(xAxis.range, LEFT, RIGHT);
  const y = scale(yAxis.range, BOTTOM, TOP);
  const ticks = axis => (axis.ticks ?? [0, 1 / 3, 2 / 3, 1]).map(fraction => axis.range[0] + fraction * (axis.range[1] - axis.range[0]));
  const label = (axis, value) => tick(axis.labelValue ? axis.labelValue(value) : value);
  const xGrid = ticks(xAxis).map(value => {
    const p = position(x(value));
    return `<path class="grid-line" d="M${p} ${TOP}V${BOTTOM}"/><text x="${p}" y="230" text-anchor="middle">${label(xAxis, value)}</text>`;
  }).join('');
  const yGrid = ticks(yAxis).map(value => {
    const p = position(y(value));
    return `<path class="grid-line" d="M${LEFT} ${p}H${RIGHT}"/><text x="${LEFT - 6}" y="${Number(p) + 4}" text-anchor="end">${label(yAxis, value)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 260" role="img" aria-label="${title}">
<title>${title}</title><desc>${description}</desc>
${xGrid}${yGrid}${marks(x, y)}
<text x="${(LEFT + RIGHT) / 2}" y="251" text-anchor="middle">${xAxis.title}</text>
<text x="${LEFT}" y="20">${yAxis.title}</text></svg>`;
}

export function linePath(points, x, y) {
  return points.map(([a, b], i) => `${i === 0 ? 'M' : 'L'}${position(x(a))} ${position(y(b))}`).join('');
}
