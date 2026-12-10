import { byId, showPlot, tableRows } from '../../shared/render.js';
import { DEFAULTS, validateSimulation } from './simulation.js';
import { distributionChart, trajectoryChart } from './charts.js';

const form = byId('simulation-form');
const results = byId('simulation-results');
const status = byId('simulation-status');
const plotMode = byId('plot-mode');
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
  const { parameters: { rate, index }, waiting, arrivals } = current;
  for (const [kind, summary, title] of [['waiting', waiting, 'Interarrival time W'], ['arrivals', arrivals, 'Arrival time T']]) {
    const mode = plotMode.value;
    showPlot(`${kind}-plot`, distributionChart(kind, mode, summary, rate, index));
    byId(`${kind}-label`).textContent = `${title} at k = ${index}`;
  }
  byId('plot-key').textContent = plotMode.value === 'cdf' ?
    'Solid steps show cumulative sample proportions. The dashed curve shows the theoretical CDF.' :
    'Bars show sample density. The dashed curve shows the theoretical PDF.';
}

function render(result) {
  current = result;
  const { waiting, arrivals, parameters, examples } = result;
  const row = (label, get) => [label, get(waiting), get(arrivals)];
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
  showPlot('trajectory-plot', trajectoryChart(examples));
  distributions();
  results.hidden = false;
  form.removeAttribute('aria-busy');
  status.textContent = `Simulated ${parameters.count.toLocaleString('en-US')} trajectories at λ = ${parameters.rate} with seed ${parameters.seed}. The samples use k = ${parameters.index}.`;
  status.dataset.state = 'success';
}

function simulate() {
  clear('Simulating trajectories…', 'running');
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

form.addEventListener('input', () => clear('Settings changed. Run the simulation to update the results.', 'idle'));
form.addEventListener('submit', event => { event.preventDefault(); simulate(); });
plotMode.addEventListener('change', () => { if (current) distributions(); });
byId('simulate').disabled = false;
simulate();
