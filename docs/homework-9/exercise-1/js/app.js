import { byId, showPlot, tableRows } from '../../shared/render.js';
import { DEFAULTS, validateSimulation } from './simulation.js';
import { distributionChart, trajectoryChart } from './charts.js';

const form = byId('simulation-form');
const results = byId('simulation-results');
const status = byId('simulation-status');
const plotMode = byId('plot-mode');
const methodSelect = byId('simulation-method');
const methods = { exponential: 'Method A', blocks: 'Method B' };
const fields = Object.keys(DEFAULTS).map(key => [key, byId(key)]);
let worker = null;
let current = null;

function clear(message, state) {
  worker?.terminate();
  worker = null;
  current = null;
  results.hidden = true;
  form.removeAttribute('aria-busy');
  status.textContent = message;
  status.dataset.state = state;
}

function distributions() {
  const selected = current[methodSelect.value];
  const { rate, index } = selected.parameters;
  const mode = plotMode.value;
  const method = methods[methodSelect.value];
  for (const [kind, title] of [['waiting', 'Interarrival time W'], ['arrivals', 'Arrival time T']]) {
    const densityPeak = Math.max(...current.exponential[kind].histogram.densities, ...current.blocks[kind].histogram.densities);
    showPlot(`${kind}-plot`, distributionChart(kind, mode, selected[kind], rate, index, { densityPeak, method }));
    byId(`${kind}-label`).textContent = `${title} at k = ${index}`;
  }
  byId('plot-key').textContent = plotMode.value === 'cdf' ?
    `Solid steps show ${method} sample probabilities. The dashed curve shows the theoretical CDF.` :
    `Bars show ${method} sample density. The dashed curve shows the theoretical PDF.`;
}

function renderMethod() {
  const method = methods[methodSelect.value];
  const { waiting, arrivals, examples } = current[methodSelect.value];
  const row = (label, get) => [label, get(waiting), get(arrivals)];
  byId('comparison-caption').textContent = `${method} · Empirical and theoretical comparison`;
  tableRows('comparison-rows', [
    row('Observations', s => s.count),
    row('Empirical mean', s => s.mean),
    row('Theoretical mean', s => s.theory.mean),
    row('Absolute mean error', s => s.meanError),
    row('Sample variance (M−1)', s => s.variance),
    row('Theoretical variance', s => s.theory.variance),
    row('Absolute variance error', s => s.varianceError),
    row('CDF distance Dₘ', s => s.distance)
  ]);
  const maximum = Math.max(...[...current.exponential.examples, ...current.blocks.examples].map(path => path.arrivals.at(-1)));
  byId('trajectory-caption-text').textContent = `${method} · Counting paths for the first three trajectories`;
  showPlot('trajectory-plot', trajectoryChart(examples, { maximum, method }));
  distributions();
}

function render(result) {
  current = result;
  const { parameters } = result.exponential;
  renderMethod();
  results.hidden = false;
  form.removeAttribute('aria-busy');
  status.textContent = `Simulated ${parameters.count.toLocaleString('en-US')} trajectories per method at λ = ${parameters.rate} with seed ${parameters.seed}. Each path keeps K = ${parameters.length} arrivals and the comparison uses k = ${parameters.index}.`;
  status.dataset.state = 'success';
}

function simulate() {
  clear('Simulating trajectories with both methods…', 'running');
  const parameters = Object.fromEntries(fields.map(([key, field]) => [key, field.valueAsNumber]));
  try {
    validateSimulation(parameters);
    form.setAttribute('aria-busy', 'true');
    const job = new Worker(new URL('./simulation-worker.js', import.meta.url), { type: 'module' });
    worker = job;
    job.addEventListener('message', ({ data }) => {
      if (worker !== job) return;
      job.terminate();
      worker = null;
      if (data.error) clear(data.error, 'error');
      else render(data.result);
    });
    job.addEventListener('error', () => {
      if (worker === job) clear('The simulation worker could not run. Try running the simulation again.', 'error');
    });
    job.postMessage(parameters);
  } catch (error) {
    clear(error.message, 'error');
  }
}

form.addEventListener('input', () => {
  byId('index').max = byId('length').value;
  clear('Settings changed. Run the simulation to update the results.', 'idle');
});
form.addEventListener('submit', event => { event.preventDefault(); simulate(); });
plotMode.addEventListener('change', () => { if (current) distributions(); });
methodSelect.addEventListener('change', () => { if (current) renderMethod(); });
byId('simulate').disabled = false;
simulate();
