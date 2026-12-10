import { byId, showPlot, tableRows } from '../../shared/render.js';
import { format } from '../../shared/numbers.js';
import { parsePairedCSV, PRESETS } from './dataset.js';
import { analyzeRegression } from './regression.js';
import { regressionChart } from './charts.js';

const form = byId('regression-form');
const preset = byId('dataset');
const csv = byId('csv');
const results = byId('regression-results');
const status = byId('regression-status');
const direction = byId('direction');
const showResiduals = byId('residuals');
let current = null;

function polynomial([a, b = 0, c = 0], symbol) {
  const terms = [a.toString()];
  if (b) terms.push(`${b < 0 ? '−' : '+'} ${Math.abs(b)}${symbol}`);
  if (c) terms.push(`${c < 0 ? '−' : '+'} ${Math.abs(c)}${symbol}²`);
  return terms.join(' ');
}

function equation(fit, response, predictor) {
  if (!fit) return 'Quadratic equation unresolved at the numerical rank threshold.';
  if (fit.predictor.scale === 0) {
    return `${response} = ${fit.response.anchor} + [${fit.response.meanOffset}] at the observed ${predictor} = ${fit.predictor.anchor}.`;
  }
  if (fit.reliable) return `${response} = ${polynomial(fit.display, predictor)}`;
  const { anchor, meanOffset, scale } = fit.predictor;
  return `${response} = ${fit.response.anchor} + [${fit.response.meanOffset} + (${polynomial(fit.coefficients, 'z')})], where z = ((${predictor} − (${anchor})) − (${meanOffset}))/${scale}.`;
}

const rankText = {
  full: 'Rank 3 · quadratic identified',
  redundant: 'Rank 2 · equivalent linear fit',
  constant: 'Rank 1 · response mean at the observed predictor',
  'ill-conditioned': 'Numerical rank limit · quadratic unresolved'
};

function modelRows(result) {
  const rank = result.status;
  const { linear, quadratic } = result;
  const coefficient = (fit, i) => !fit?.conventional ? 'Not identifiable' :
    (fit.reliable ? String(fit.display[i]) : `${fit.conventional[i]} (limited)`);
  return [
    ['Model status', rankText[rank]],
    ['Linear intercept', coefficient(linear, 0)],
    ['Linear slope', coefficient(linear, 1)],
    ['Quadratic intercept', rank === 'full' ? coefficient(quadratic, 0) : 'Not identifiable'],
    ['Quadratic linear coefficient', rank === 'full' ? coefficient(quadratic, 1) : 'Not identifiable'],
    ['Quadratic coefficient', rank === 'full' ? coefficient(quadratic, 2) : 'Not identifiable']
  ];
}

function renderDirection() {
  if (!current) return;
  const reversed = direction.value === 'x-on-y';
  const fit = reversed ? current.xOnY : current.yOnX;
  const { linear, quadratic, projection } = fit;
  const [response, predictor] = reversed ? ['x̂', 'y'] : ['ŷ', 'x'];
  byId('linear-equation').textContent = equation(linear, response, predictor);
  byId('quadratic-equation').textContent = equation(quadratic, response, predictor);
  byId('rank-description').textContent = {
    full: 'The quadratic coefficients are separately identifiable. The solid curve and dashed line use the observed predictor range.',
    redundant: 'Two distinct predictor values give the same fitted-value space for both models. The displayed quadratic fit uses its equivalent line, drawn dashed.',
    constant: 'The observed predictor is constant. The fitted response mean is identifiable at that value.',
    'ill-conditioned': 'The normalized design is too close to losing rank to report reliable quadratic coefficients. The independently identifiable linear fit remains available.'
  }[fit.status];
  showResiduals.disabled = quadratic === null;
  showPlot('regression-plot', regressionChart(current, reversed, showResiduals.checked));
  const r2 = quadratic?.rSquared ?? null;
  const gap = r2 === null || current.rSquared === null ? null : r2 - current.rSquared;
  const fittedR2 = quadratic?.fittedCorrelationSquared ?? null;
  const tolerance = quadratic?.tolerance ?? null;
  const improvement = r2 === null ? null : r2 - linear.rSquared;
  byId('fit-interpretation').textContent = quadratic === null ? '' : r2 === null ?
    'The response is constant, so its explained fraction is undefined.' : improvement > tolerance ?
      `The quadratic model raises in-sample R² by ${format(improvement)} in this direction.` :
      'The quadratic model adds no resolved in-sample explained variation in this direction.';
  const delta = gap === null || projection === null ? null : gap - projection;
  const fittedGap = fittedR2 === null ? null : r2 - fittedR2;
  const exceeds = [delta, fittedGap, quadratic?.decompositionError, ...(quadratic?.scaledErrors ?? [])]
    .some(error => error != null && Math.abs(error) > tolerance);
  byId('identity-note').textContent = !quadratic ? 'Quadratic diagnostics are unavailable at this numerical rank.' :
    exceeds ? 'At least one discrepancy exceeds the displayed tolerance for this dataset.' :
      'The reported discrepancies are within the displayed tolerance wherever the identities are defined.';
  tableRows('identity-rows', [
    ['Quadratic R² − Pearson r²', gap],
    ['Orthogonal quadratic contribution', projection],
    ['Difference between the two', delta],
    ['Corr(response, fitted response)²', fittedR2],
    ['Quadratic R² − fitted correlation²', fittedGap],
    ['(SST − SSR − SSE) / SST', quadratic?.decompositionError ?? null],
    ['Σeᵢ', quadratic?.normalErrors[0] ?? null],
    ['Σzᵢeᵢ', quadratic?.normalErrors[1] ?? null],
    ['Σzᵢ²eᵢ', quadratic?.normalErrors[2] ?? null],
    ['Largest scaled orthogonality error', quadratic ? Math.max(...quadratic.scaledErrors) : null],
    ['Dimensionless tolerance', tolerance]
  ]);
}

function render(result) {
  current = result;
  const { n, xBasis, yBasis, covariance, r, rSquared, yOnX, xOnY } = result;
  tableRows('moment-rows', [
    ['Paired observations', n], ['Mean X', xBasis.mean], ['Mean Y', yBasis.mean],
    ['Sample variance of X', xBasis.ss / (n - 1)], ['Sample variance of Y', yBasis.ss / (n - 1)],
    ['Sample covariance', covariance], ['Pearson r', r], ['Pearson r²', rSquared]
  ]);
  const forward = modelRows(yOnX);
  const reverse = modelRows(xOnY);
  tableRows('coefficient-rows', forward.map(([label, value], i) => [label, value, reverse[i][1]]));
  const entries = [yOnX.linear, yOnX.quadratic, xOnY.linear, xOnY.quadratic];
  tableRows('fit-rows', ['sst', 'sse', 'ssr', 'rSquared'].map((key, i) =>
    [['SST', 'SSE', 'SSR', 'R²'][i], ...entries.map(fit => fit?.[key] ?? null)]));
  const improvement = ({ linear, quadratic }) => quadratic?.rSquared == null ? null : quadratic.rSquared - linear.rSquared;
  tableRows('improvement-rows', [['Additional R²', improvement(yOnX), improvement(xOnY)]]);
  renderDirection();
  results.hidden = false;
}

function clear(message, state) {
  current = null;
  results.hidden = true;
  status.textContent = message;
  status.dataset.state = state;
}

function analyze() {
  clear('', 'idle');
  try {
    const result = analyzeRegression(parsePairedCSV(csv.value));
    render(result);
    status.textContent = `Analyzed ${result.n} paired observations.`;
    status.dataset.state = 'success';
  } catch (error) {
    clear(error.message, 'error');
  }
}

preset.addEventListener('change', () => {
  if (Object.hasOwn(PRESETS, preset.value)) csv.value = PRESETS[preset.value];
  clear('Dataset changed. Analyze the pairs to update the results.', 'idle');
});
csv.addEventListener('input', () => {
  preset.value = 'custom';
  clear('Dataset changed. Analyze the pairs to update the results.', 'idle');
});
form.addEventListener('submit', event => { event.preventDefault(); analyze(); });
direction.addEventListener('change', renderDirection);
showResiduals.addEventListener('change', renderDirection);
byId('analyze').disabled = false;
csv.value = PRESETS.worked;
analyze();
