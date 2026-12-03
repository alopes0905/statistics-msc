import { PRESETS, parsePairedCSV } from './dataset.js';
import { analyzeRegression, IDENTITY_TOLERANCE } from './regression.js';
import { scatterChart } from './charts.js';

const byId = id => document.getElementById(id);
const form = byId('analysis-form');
const input = byId('csv-data');
const preset = byId('dataset-preset');
const residualMode = byId('residual-mode');
const status = byId('analysis-status');
const results = byId('results');
let current = null;

function format(value) {
  if (value === null) return 'Undefined';
  if (typeof value !== 'number') return value;
  if (value !== 0 && (Math.abs(value) < 1e-4 || Math.abs(value) >= 1e8)) return value.toExponential(6);
  return Number(value.toPrecision(8)).toString();
}

function tableRows(id, rows) {
  const elements = rows.map(([label, ...values]) => {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = format(value);
      row.append(cell);
    }
    return row;
  });
  byId(id).replaceChildren(...elements);
}

function lineEquation(fit, response, predictor, mean) {
  if (fit.coefficients === null) {
    return `${response} fitted at the observed predictor value = ${format(mean)}. Slope and intercept are not separately identifiable.`;
  }
  const { intercept, slope } = fit.coefficients;
  return `${response} = ${format(intercept)} ${slope < 0 ? '−' : '+'} ${format(Math.abs(slope))}${predictor}`;
}

function showChart() {
  if (current === null) return;
  const svg = new DOMParser().parseFromString(scatterChart(current, residualMode.value), 'image/svg+xml').documentElement;
  byId('scatter').replaceChildren(document.importNode(svg, true));
}

function interpretation({ moments, r, identity, yOnX, xOnY }) {
  if (r === null) {
    if (moments.sxx === 0 && moments.syy === 0) {
      return 'Both variables are constant. The centroid describes the fitted values at the observed pair. Neither direction has unique coefficients, and Pearson r is undefined.';
    }
    const predictor = yOnX.coefficients === null ? 'X' : 'Y';
    const direction = xOnY.coefficients === null ? 'Y on X' : 'X on Y';
    return `${predictor} is constant. The regression using it as predictor has non-identifiable coefficients. ${direction} has slope zero and a constant fitted response. Pearson r and the two-slope identity are undefined.`;
  }
  const basedOnData = preset.value === 'nonlinear'
    ? ' The quadratic pattern illustrates how dependence can coexist with zero correlation.'
    : '';
  if (r === 0) return `The sample has zero linear correlation. Both slopes are zero, giving a horizontal and a vertical line through the centroid.${basedOnData}`;
  if (Math.abs(1 - identity.rSquared) <= IDENTITY_TOLERANCE) {
    const qualifier = moments.n === 2 ? ' Two distinct pairs with variation in both coordinates give a perfect sample fit.' : '';
    return `The fits coincide to numerical precision and the linear association is ${r > 0 ? 'positive' : 'negative'}.${qualifier}`;
  }
  return `The sample has a ${r > 0 ? 'positive' : 'negative'} linear association. The fits predict different responses and minimize different squared errors. The slope product gives |r| after taking its square root, and the common slope sign recovers r.`;
}

function render(result) {
  const { moments: m, r, yOnX, xOnY, identity } = result;
  tableRows('moments-rows', [
    ['Pairs n', m.n], ['Mean x̄', m.x.mean], ['Mean ȳ', m.y.mean],
    ['Sxx', m.sxx], ['Syy', m.syy], ['Sxy', m.sxy], ['Sample variance of X', m.varianceX],
    ['Sample variance of Y', m.varianceY], ['Sample covariance', m.covariance], ['Pearson r', r]
  ]);
  tableRows('fit-rows', [
    ['Intercept', yOnX.coefficients?.intercept ?? null, xOnY.coefficients?.intercept ?? null],
    ['Slope', yOnX.coefficients?.slope ?? null, xOnY.coefficients?.slope ?? null],
    ['SSE', yOnX.sse, xOnY.sse], ['R²', yOnX.rSquared, xOnY.rSquared],
    ['Σ residuals', yOnX.residualSum, xOnY.residualSum],
    ['Σ predictor × residual', yOnX.predictorCross, xOnY.predictorCross],
    ['Σ centered predictor × residual', yOnX.centeredCross, xOnY.centeredCross],
    ['Normal equations', ...[yOnX, xOnY].map(fit => fit.satisfiesNormalEquations ? 'Within tolerance' : 'Check roundoff')]
  ]);
  tableRows('identity-rows', [
    ['Slope product', identity?.product ?? null], ['r²', identity?.rSquared ?? null],
    ['Unsigned geometric mean', identity?.magnitude ?? null],
    ['Signed reconstructed r', identity?.signed ?? null],
    ['Reconstructed r − direct r', identity?.difference ?? null]
  ]);
  byId('identity-status').textContent = identity === null ? 'The identity requires variation in both variables.' :
    `The signed reconstruction ${identity.agrees ? 'agrees with' : 'differs from'} Pearson r. Absolute tolerance: ${format(IDENTITY_TOLERANCE)}.`;
  byId('equation-y').textContent = lineEquation(yOnX, 'ŷ', 'x', m.y.mean);
  byId('equation-x').textContent = lineEquation(xOnY, 'x̂', 'y', m.x.mean);
  byId('interpretation').textContent = interpretation(result);
  byId('legend-y').hidden = yOnX.coefficients === null;
  byId('legend-x').hidden = xOnY.coefficients === null;
  showChart();
}

function invalidate(message = 'Dataset changed. Analyze the pairs to update the results.') {
  current = null;
  results.hidden = true;
  status.dataset.state = 'pending';
  status.textContent = message;
  input.removeAttribute('aria-invalid');
}

function analyze() {
  invalidate();
  try {
    current = analyzeRegression(parsePairedCSV(input.value));
    render(current);
    results.hidden = false;
    status.dataset.state = 'success';
    status.textContent = `Analyzed ${current.moments.n} paired observations.`;
  } catch (error) {
    invalidate(error.message);
    input.setAttribute('aria-invalid', 'true');
    status.dataset.state = 'error';
  }
}

preset.addEventListener('change', () => {
  if (Object.hasOwn(PRESETS, preset.value)) input.value = PRESETS[preset.value];
  invalidate();
});
input.addEventListener('input', () => {
  preset.value = 'custom';
  invalidate();
});
residualMode.addEventListener('change', showChart);
form.addEventListener('submit', event => { event.preventDefault(); analyze(); });
byId('analyze').disabled = false;
input.value = PRESETS.positive;
analyze();
