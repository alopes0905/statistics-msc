import { byId, showPlot, tableRows } from '../../../homework-9/shared/render.js';
import { format } from '../../../homework-9/shared/numbers.js';
import { DEFAULTS, validateSimulation } from './simulation.js';
import { trajectoryChart } from './charts.js';

const form = byId('process-form');
const results = byId('process-results');
const status = byId('process-status');
const observation = byId('observation');
const fields = Object.keys(DEFAULTS).map(key => [key, byId(key)]);
let worker;
let current;

function clear(message, state) {
  worker?.terminate();
  worker = undefined;
  current = undefined;
  results.hidden = true;
  form.removeAttribute('aria-busy');
  status.textContent = message;
  status.dataset.state = state;
}

function renderMoments() {
  const step = Number(observation.value);
  const time = current.times[step];
  tableRows('moment-rows', [['GBM', current.gbm], ['OU', current.ou]].map(([label, process]) => {
    const actual = process.empirical[step];
    const theory = process.theory[step];
    return [label, time, actual.mean, theory.mean, Math.abs(actual.mean - theory.mean),
      actual.variance, theory.variance, Math.abs(actual.variance - theory.variance)];
  }));
}

function render(result) {
  current = result;
  const { parameters, times, gbm, ou } = result;
  showPlot('gbm-plot', trajectoryChart(times, gbm, 'Geometric Brownian motion'));
  showPlot('ou-plot', trajectoryChart(times, ou, 'Ornstein–Uhlenbeck'));
  const indices = [...new Set([0, ...[0.25, 0.5, 0.75, 1].map(fraction => Math.round(parameters.steps * fraction))])];
  observation.replaceChildren(...indices.map(i => new Option(`t = ${format(times[i])}${i === parameters.steps ? ' (terminal)' : ''}`, i)));
  observation.value = parameters.steps;
  renderMoments();
  byId('ou-summary').textContent = `OU long-run mean ${format(ou.equilibrium.mean)}, variance ${format(ou.equilibrium.variance)}, and expected-deviation half-life ${format(ou.equilibrium.halfLife)}.`;
  results.hidden = false;
  form.removeAttribute('aria-busy');
  status.textContent = `Simulated ${parameters.paths.toLocaleString('en-US')} paths per process over ${parameters.steps} steps (seed ${parameters.seed}).`;
  status.dataset.state = 'success';
}

function simulate() {
  clear('Simulating both processes…', 'running');
  const parameters = Object.fromEntries(fields.map(([key, field]) => [key, field.valueAsNumber]));
  try {
    validateSimulation(parameters);
    form.setAttribute('aria-busy', 'true');
    const job = new Worker(new URL('./simulation-worker.js', import.meta.url), { type: 'module' });
    worker = job;
    job.addEventListener('message', ({ data }) => {
      if (worker !== job) return;
      job.terminate();
      worker = undefined;
      try {
        if (data.error) clear(data.error, 'error');
        else render(data.result);
      } catch (error) {
        clear(error.message, 'error');
      }
    });
    job.addEventListener('error', () => {
      if (worker === job) clear('The simulation worker could not run.', 'error');
    });
    job.postMessage(parameters);
  } catch (error) {
    clear(error.message, 'error');
  }
}

form.addEventListener('input', () => clear('Settings changed. Run the simulation to update the results.', 'idle'));
form.addEventListener('submit', event => { event.preventDefault(); simulate(); });
observation.addEventListener('change', () => { if (current) renderMoments(); });
byId('simulate').disabled = false;
simulate();
