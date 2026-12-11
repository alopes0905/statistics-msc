import { byId, showPlot, tableRows } from '../../../homework-9/shared/render.js';
import { format } from '../../../homework-9/shared/numbers.js';
import { compare, DEFAULTS } from './convergence.js';
import { marginalChart } from './charts.js';

const form = byId('comparison-form');
const results = byId('comparison-results');
const status = byId('comparison-status');
const category = byId('category');
const fields = Object.keys(DEFAULTS).map(key => [key, byId(key)]);
let current;

function probabilityTail(value) {
  return value === 0 ? '0 at displayed precision' : format(value);
}

function render() {
  const comparison = compare(current, category.value);
  const { trials, rate1, rate2, count1, count2 } = current;
  const categoryLabel = category.selectedOptions[0].textContent;
  showPlot('pmf-plot', marginalChart(comparison));
  byId('pmf-caption').textContent = `${categoryLabel} · n = ${trials}, mean = ${format(comparison.rate)}`;
  byId('chart-tail').textContent = `Shown counts 0–${comparison.maximum}. Probability above this range: finite model ${probabilityTail(comparison.finiteTail.mass)}, Poisson ${probabilityTail(comparison.limitTail.mass)}.`;
  byId('joint-caption').textContent = `Joint probabilities for counts (${count1}, ${count2}) at fixed rates (${rate1}, ${rate2})`;
  tableRows('joint-rows', comparison.rows.map(row => [
    row.n, row.p1, row.p2, row.joint, row.limitingJoint, row.discrepancy, row.covariance
  ]));
  byId('tv-caption').textContent = `Marginal total variation distance · ${categoryLabel}`;
  tableRows('tv-rows', comparison.rows.map(row => [row.n, row.tv.distance, row.tv.tail]));
  const bound = Math.max(...comparison.rows.map(row => row.tv.remainderBound));
  byId('tv-note').textContent = `The largest bound on the unadded Poisson remainder in these distances is ${probabilityTail(bound)}. The limiting covariance is zero.`;
  status.textContent = `Compared n = ${trials} at fixed rates ${rate1} and ${rate2}.`;
  status.dataset.state = 'success';
  results.hidden = false;
}

function clear(message, state) {
  current = undefined;
  results.hidden = true;
  status.textContent = message;
  status.dataset.state = state;
}

function analyze() {
  try {
    current = Object.fromEntries(fields.map(([key, field]) => [key, field.valueAsNumber]));
    render();
  } catch (error) {
    clear(error.message, 'error');
  }
}

form.addEventListener('input', () => clear('Settings changed. Compare the distributions to update the results.', 'idle'));
form.addEventListener('submit', event => { event.preventDefault(); analyze(); });
category.addEventListener('change', () => { if (current) render(); });
byId('compare').disabled = false;
analyze();
