import { centered } from '../../shared/numbers.js';
import { exponentialCDF, erlangCDF, theoreticalMoments, validateRate, validateShape, MAX_ARRIVALS } from './distributions.js';

export const MODULUS = 2147483647;
export const DEFAULTS = Object.freeze({ rate: 2, count: 5000, length: MAX_ARRIVALS, index: 5, seed: 2026 });
const BLOCK_STREAM_JUMP = 1768507984n; // 16807^10,000,000 modulo MODULUS
const BLOCK_STREAM_LIMIT = 10000000;

export function validateSimulation({ rate, count, length = MAX_ARRIVALS, index, seed }) {
  validateRate(rate);
  if (!Number.isInteger(length) || length < 1 || length > MAX_ARRIVALS) throw new RangeError('Arrivals per path K must be an integer from 1 to 20.');
  validateShape(index);
  if (index > length) throw new RangeError('Arrival index k must be at most K.');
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

function trajectory(uniform, rate, length) {
  let time = 0;
  const waiting = [];
  const arrivals = [];
  for (let j = 0; j < length; j++) {
    const delay = -Math.log1p(-uniform()) / rate;
    time += delay;
    waiting.push(delay);
    arrivals.push(time);
  }
  return { waiting, arrivals };
}

export function simulate(parameters) {
  validateSimulation(parameters);
  return samplePaths(parameters, createStream(parameters.seed), trajectory);
}
// #endregion trajectory

// #region count-blocks
function openUnit(uniform) {
  const u = uniform();
  if (!Number.isFinite(u) || u <= 0 || u >= 1) throw new RangeError('A uniform draw must lie strictly between 0 and 1.');
  return u;
}

const POISSON_ONE_THRESHOLD = Math.exp(-1);

export function samplePoissonOne(uniform) {
  let product = openUnit(uniform);
  let count = 0;
  while (product > POISSON_ONE_THRESHOLD) {
    product *= openUnit(uniform);
    count++;
  }
  return count;
}

export function blockTrajectory(uniform, rate, length) {
  const arrivals = [];
  const waiting = [];
  const positions = [];
  const width = 1 / rate;
  let previous = 0;
  for (let block = 0; arrivals.length < length; block++) {
    positions.length = samplePoissonOne(uniform);
    for (let i = 0; i < positions.length; i++) positions[i] = openUnit(uniform);
    if (positions.length > 1) positions.sort((a, b) => a - b);
    // Sample and sort the whole final block before keeping the chronological prefix.
    for (const position of positions) {
      const time = (block + position) * width;
      if (time <= previous) throw new RangeError('Two block arrivals cannot be distinguished at binary64 precision.');
      arrivals.push(time);
      waiting.push(time - previous);
      previous = time;
      if (arrivals.length === length) break;
    }
  }
  return { waiting, arrivals };
}
// #endregion count-blocks

export function simulateBlocks(parameters) {
  validateSimulation(parameters);
  const seed = Number(BigInt(parameters.seed) * BLOCK_STREAM_JUMP % BigInt(MODULUS));
  const uniform = createStream(seed);
  let remaining = BLOCK_STREAM_LIMIT;
  function draw() {
    if (remaining === 0) throw new RangeError('The count simulation exhausted its reserved random stream.');
    remaining--;
    return uniform();
  }
  return samplePaths(parameters, draw, blockTrajectory);
}

function samplePaths({ rate, count, length = MAX_ARRIVALS, index }, uniform, generatePath) {
  const examples = [];
  const waiting = [];
  const arrivals = [];
  for (let i = 0; i < count; i++) {
    const path = generatePath(uniform, rate, length);
    if (i < 3) examples.push(path);
    waiting.push(path.waiting[index - 1]);
    arrivals.push(path.arrivals[index - 1]);
  }
  return { waiting, arrivals, examples };
}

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
export function compareSample(sample, cdf, theory, maximum) {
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
  const upper = maximum ?? sorted.at(-1) * 1.03;
  return {
    count, mean, variance, theory, meanError: Math.abs(mean - theory.mean),
    varianceError: Math.abs(variance - theory.variance), distance: Math.max(plus, minus),
    maximum: upper, steps, histogram: histogram(sample, 24, upper)
  };
}
// #endregion empirical-comparison

export function runSimulation(parameters) {
  return summarize(parameters, simulate(parameters));
}

function summarize(parameters, { waiting, arrivals, examples }, maxima = {}) {
  const { rate, index } = parameters;
  return {
    parameters, examples,
    waiting: compareSample(waiting, t => exponentialCDF(t, rate), theoreticalMoments(rate), maxima.waiting),
    arrivals: compareSample(arrivals, t => erlangCDF(t, rate, index), theoreticalMoments(rate, index), maxima.arrivals)
  };
}

export function runComparison(parameters) {
  const exponential = simulate(parameters);
  const blocks = simulateBlocks(parameters);
  const maxima = {
    waiting: 1.03 * Math.max(...exponential.waiting, ...blocks.waiting),
    arrivals: 1.03 * Math.max(...exponential.arrivals, ...blocks.arrivals)
  };
  return {
    exponential: summarize(parameters, exponential, maxima),
    blocks: summarize(parameters, blocks, maxima)
  };
}
