import { createWelford, updateWelford, getWelfordStatistics } from '../../../homework-4/shared/welford.js';
import { createNormal, createUniform, MODULUS } from './random.js';
import { finiteRange, gbmTransition, ouTransition, gbmMoments, ouMoments, ouEquilibrium } from './processes.js';

export const MAX_WORK = 1000000;
export const EXAMPLE_PATHS = 5;
export const DEFAULTS = Object.freeze({
  horizon: 5, steps: 250, paths: 2000, seed: 2026,
  initialGBM: 1, drift: 0.1, volatility: 0.3,
  initialOU: 1, level: 1.5, reversion: 1, diffusion: 0.35
});

export function validateSimulation(p) {
  finiteRange(p.horizon, [0.01, 10], 'Time horizon');
  if (!Number.isInteger(p.steps) || p.steps < 1 || p.steps > 250) throw new RangeError('Steps must be an integer from 1 to 250.');
  if (!Number.isInteger(p.paths) || p.paths < 2 || p.paths > 5000) throw new RangeError('Paths must be an integer from 2 to 5,000.');
  if (p.paths * p.steps > MAX_WORK) throw new RangeError('Paths × steps must be at most 1,000,000 per process.');
  if (!Number.isInteger(p.seed) || p.seed < 1 || p.seed >= MODULUS) throw new RangeError('Seed must be an integer from 1 to 2,147,483,646.');
  gbmMoments(p, p.horizon);
  ouMoments(p, p.horizon);
}

// #region ensemble-moments
/** Keep the first plotted paths and one online accumulator per observation time. */
export function sampleEnsemble({ paths, initial, theory, advance, normal, deterministic }) {
  const examples = [];
  if (deterministic) {
    // All paths equal the analytic trajectory. Avoid accumulated step rounding.
    const exact = theory.map(point => point.mean);
    for (let i = 0; i < Math.min(paths, EXAMPLE_PATHS); i++) examples.push(exact.slice());
    return { examples, empirical: theory.map(({ mean }) => ({ count: paths, mean, variance: 0 })) };
  }
  const accumulators = Array.from({ length: theory.length }, createWelford);
  for (let path = 0; path < paths; path++) {
    const example = path < EXAMPLE_PATHS ? [initial] : null;
    let state = initial;
    updateWelford(accumulators[0], state);
    for (let step = 1; step < theory.length; step++) {
      state = advance(state, normal());
      updateWelford(accumulators[step], state);
      example?.push(state);
    }
    if (example) examples.push(example);
  }
  const empirical = accumulators.map(accumulator => {
    const { count, mean, sampleVariance } = getWelfordStatistics(accumulator);
    return { count, mean, variance: sampleVariance };
  });
  return { examples, empirical };
}
// #endregion ensemble-moments

export function runSimulation(parameters) {
  validateSimulation(parameters);
  const { paths, steps, seed, horizon, initialGBM, initialOU, volatility, diffusion } = parameters;
  const dt = horizon / steps;
  const times = Array.from({ length: steps + 1 }, (_, step) => step === steps ? horizon : step * dt);
  const gbmTheory = times.map(t => gbmMoments(parameters, t));
  const ouTheory = times.map(t => ouMoments(parameters, t));
  // Box–Muller consumes at most the next even number of draws, and MAX_WORK is even.
  const gbm = sampleEnsemble({
    paths, initial: initialGBM, theory: gbmTheory, advance: gbmTransition(parameters, dt),
    normal: createNormal(createUniform(seed)), deterministic: volatility === 0
  });
  const ou = sampleEnsemble({
    paths, initial: initialOU, theory: ouTheory, advance: ouTransition(parameters, dt),
    normal: createNormal(createUniform(seed, MAX_WORK)), deterministic: diffusion === 0
  });
  return {
    parameters, times, gbm: { ...gbm, theory: gbmTheory },
    ou: { ...ou, theory: ouTheory, equilibrium: ouEquilibrium(parameters) }
  };
}
