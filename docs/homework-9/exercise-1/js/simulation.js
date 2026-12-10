import { centered } from '../../shared/numbers.js';
import { exponentialCDF, erlangCDF, theoreticalMoments, validateRate, validateShape, MAX_ARRIVALS } from './distributions.js';

export const MODULUS = 2147483647;
export const DEFAULTS = Object.freeze({ rate: 2, count: 5000, index: 5, seed: 2026 });

export function validateSimulation({ rate, count, index, seed }) {
  validateRate(rate);
  validateShape(index);
  if (!Number.isInteger(count) || count < 100 || count > 10000) throw new RangeError('Trajectory count must be an integer from 100 to 10,000.');
  if (!Number.isInteger(seed) || seed < 1 || seed >= MODULUS) throw new RangeError('Seed must be an integer from 1 to 2,147,483,646.');
}

// #region trajectory
// Park–Miller 16807, as in Homework 3. Every state is in 1,…,MODULUS−1.
function createStream(seed) {
  let state = seed;
  return () => {
    state = state * 16807 % MODULUS;
    return state / MODULUS;
  };
}

function trajectory(uniform, rate) {
  let time = 0;
  const waiting = [];
  const arrivals = [];
  for (let j = 0; j < MAX_ARRIVALS; j++) {
    const delay = -Math.log1p(-uniform()) / rate;
    time += delay;
    waiting.push(delay);
    arrivals.push(time);
  }
  return { waiting, arrivals };
}

export function simulate(parameters) {
  validateSimulation(parameters);
  const { rate, count, index, seed } = parameters;
  const uniform = createStream(seed);
  const examples = [];
  const waiting = [];
  const arrivals = [];
  for (let i = 0; i < count; i++) {
    const path = trajectory(uniform, rate);
    if (i < 3) examples.push(path);
    waiting.push(path.waiting[index - 1]);
    arrivals.push(path.arrivals[index - 1]);
  }
  return { waiting, arrivals, examples };
}
// #endregion trajectory

export function histogram(sample, bins, maximum) {
  const width = maximum / bins;
  const counts = Array(bins).fill(0);
  let outside = 0;
  for (const value of sample) {
    if (value < 0 || value > maximum) outside++;
    else counts[Math.min(Math.floor(value / width), bins - 1)]++;
  }
  return { width, outside, densities: counts.map(count => count / (sample.length * width)) };
}

export function empiricalCDF(sorted) {
  const steps = [];
  const n = sorted.length;
  for (let i = 0; i < n;) {
    const value = sorted[i];
    const before = i / n;
    do i++; while (i < n && sorted[i] === value);
    steps.push({ value, before, after: i / n });
  }
  return steps;
}

// #region empirical-comparison
export function compareSample(sample, cdf, theory) {
  const count = sample.length;
  const { ss, mean } = centered(sample);
  const variance = ss / (count - 1);
  const sorted = sample.toSorted((a, b) => a - b);
  const steps = empiricalCDF(sorted);
  let plus = 0;
  let minus = 0;
  for (const { value, before, after } of steps) {
    const expected = cdf(value);
    plus = Math.max(plus, after - expected);
    minus = Math.max(minus, expected - before);
  }
  const maximum = sorted.at(-1) * 1.03;
  return {
    count, mean, variance, theory, meanError: Math.abs(mean - theory.mean),
    varianceError: Math.abs(variance - theory.variance), distance: Math.max(plus, minus),
    maximum, steps, histogram: histogram(sample, 24, maximum)
  };
}
// #endregion empirical-comparison

export function runSimulation(parameters) {
  const { waiting, arrivals, examples } = simulate(parameters);
  const { rate, index } = parameters;
  return {
    parameters, examples,
    waiting: compareSample(waiting, t => exponentialCDF(t, rate), theoreticalMoments(rate)),
    arrivals: compareSample(arrivals, t => erlangCDF(t, rate, index), theoreticalMoments(rate, index))
  };
}
