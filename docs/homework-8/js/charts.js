const WIDTH = 420;
const HEIGHT = 300;
const LEFT = 79;
const RIGHT = 383;
const TOP = 26;
const BOTTOM = 250;

function paddedRange(values, mean) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = high === low ? Math.max(1, Math.abs(mean) * 0.08) : (high - low) * 0.12;
  return [low - pad, high + pad];
}

/** Both fits pass through (0,0) in centered coordinates. Clip the parametric line. */
function clippedLine(direction, ranges) {
  let start = -Infinity;
  let end = Infinity;
  for (const [axis, component] of direction.entries()) {
    if (component === 0) continue;
    const [a, b] = ranges[axis].map(value => value / component);
    start = Math.max(start, Math.min(a, b));
    end = Math.min(end, Math.max(a, b));
  }
  return [direction.map(component => component * start), direction.map(component => component * end)];
}

export function scatterGeometry(result, mode = 'none') {
  if (!['none', 'vertical', 'horizontal'].includes(mode)) throw new RangeError('Choose a supported residual display.');
  const { moments, yOnX, xOnY } = result;
  const points = moments.centered;
  const ranges = [
    paddedRange([...points.map(([x]) => x), ...xOnY.projected], moments.x.mean),
    paddedRange([...points.map(([, y]) => y), ...yOnX.projected], moments.y.mean)
  ];
  const forward = yOnX.coefficients === null ? null : clippedLine([1, yOnX.coefficients.slope], ranges);
  const reverse = xOnY.coefficients === null ? null : clippedLine([xOnY.coefficients.slope, 1], ranges);
  let residuals = [];
  if (mode === 'vertical') residuals = points.map(([x, y], i) => [[x, y], [x, yOnX.projected[i]]]);
  if (mode === 'horizontal') residuals = points.map(([x, y], i) => [[x, y], [xOnY.projected[i], y]]);
  return { points, ranges, forward, reverse, residuals, centroid: [0, 0] };
}

function tick(value) {
  if (value === 0) return '0';
  if (Math.abs(value) < 0.01 || Math.abs(value) >= 1e5) return value.toExponential(2);
  return Number(value.toPrecision(4)).toString();
}

function axis([low, high], center, name, pixelStart, pixelEnd, positions = [0, 1 / 3, 2 / 3, 1]) {
  const span = high - low;
  // Small variation at a large offset needs relative tick labels to remain distinguishable.
  const relative = Math.abs(center.mean) > 100 * span;
  return {
    map: value => pixelStart + (pixelEnd - pixelStart) * ((value - low) / span),
    ticks: positions.map(t => {
      const value = low + span * t;
      return [value, tick(relative ? value + center.meanOffset : value + center.mean)];
    }),
    label: relative ? `${name} − (${center.anchor})` : name
  };
}

export function scatterChart(result, mode) {
  const { points, ranges, forward, reverse, residuals } = scatterGeometry(result, mode);
  const x = axis(ranges[0], result.moments.x, 'X', LEFT, RIGHT);
  const y = axis(ranges[1], result.moments.y, 'Y', BOTTOM, TOP);
  const pair = ([a, b]) => `${x.map(a).toFixed(4)} ${y.map(b).toFixed(4)}`;
  const line = (segment, css) => segment === null ? '' :
    `<path class="${css}" d="M${pair(segment[0])}L${pair(segment[1])}"/>`;
  const xGrid = x.ticks.map(([value, label]) => {
    const p = x.map(value);
    return `<path class="grid-line" d="M${p} ${TOP}V${BOTTOM}"/><text x="${p}" y="${BOTTOM + 24}" text-anchor="middle">${label}</text>`;
  }).join('');
  const yGrid = y.ticks.map(([value, label]) => {
    const p = y.map(value);
    return `<path class="grid-line" d="M${LEFT} ${p}H${RIGHT}"/><text x="${LEFT - 5}" y="${p + 4}" text-anchor="end">${label}</text>`;
  }).join('');
  const marks = points.map(([a, b]) => `<circle class="observation" cx="${x.map(a)}" cy="${y.map(b)}" r="3.3"/>`).join('');
  const [cx, cy] = [x.map(0), y.map(0)];
  const residualText = mode === 'vertical' ? ' Vertical residuals measure Y errors.' :
    mode === 'horizontal' ? ' Horizontal residuals measure X errors.' : '';
  const fitText = forward && reverse ? ' Solid Y on X and dashed X on Y pass through the centroid.' :
    forward ? ' Only Y on X has identifiable coefficients.' :
      reverse ? ' Only X on Y has identifiable coefficients.' : ' Neither directional slope is identifiable.';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="scatter-title scatter-description">
<title id="scatter-title">Observed pairs and directional least-squares fits</title>
<desc id="scatter-description">${points.length} observed pairs and a centroid marker.${fitText}${residualText}</desc>
${xGrid}${yGrid}
${residuals.map(segment => line(segment, 'residual')).join('')}
${line(forward, 'fit-y')}${line(reverse, 'fit-x')}${marks}
<path class="centroid" d="M${cx} ${cy - 6}l6 6 -6 6 -6 -6z"/>
<text x="${(LEFT + RIGHT) / 2}" y="293" text-anchor="middle">${x.label}</text><text x="${LEFT}" y="17">${y.label}</text>
</svg>`;
}

const QUARTET_AXES = Object.freeze([Object.freeze([0, 20]), Object.freeze([0, 14])]);

export function quartetPanel(result, label) {
  const { moments, yOnX, r } = result;
  const ranges = QUARTET_AXES.map((limits, i) => limits.map(edge => edge - moments[i === 0 ? 'x' : 'y'].mean));
  const x = axis(ranges[0], moments.x, 'X', 30, 252, [0, 0.25, 0.5, 0.75, 1]);
  const y = axis(ranges[1], moments.y, 'Y', 133, 16, [0, 0.5, 1]);
  const line = clippedLine([1, yOnX.coefficients.slope], ranges);
  const xy = ([a, b]) => `${x.map(a).toFixed(6)} ${y.map(b).toFixed(6)}`;
  const vertical = x.ticks.map(([v, name]) =>
    `<path class="grid-line" d="M${x.map(v)} 16V133"/><text x="${x.map(v)}" y="149" text-anchor="middle">${name}</text>`).join('');
  const horizontal = y.ticks.map(([v, name]) =>
    `<path class="grid-line" d="M30 ${y.map(v)}H252"/><text x="24" y="${y.map(v) + 4}" text-anchor="end">${name}</text>`).join('');
  const points = moments.centered.map(([a, b]) => `<circle class="observation" cx="${x.map(a)}" cy="${y.map(b)}" r="2.7"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 170" role="img" aria-label="Anscombe ${label}. Eleven observations and Y on X fit. X from 0 to 20, Y from 0 to 14. Pearson r ${r.toFixed(5)}.">
<title>Anscombe ${label}</title><desc>Common axes across the quartet. Points are observed pairs and the solid line is this dataset’s own least-squares fit.</desc>
${vertical}${horizontal}<path class="fit-y" d="M${xy(line[0])}L${xy(line[1])}"/>${points}
<text x="33" y="11">Y</text><text x="141" y="166" text-anchor="middle">X</text>
</svg>`;
}
